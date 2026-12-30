import test from 'node:test';
import assert from 'node:assert/strict';

import { getBuiltinTarget } from '../lib/catalog.mjs';
import { normalizeFinalOutput, prepareGeneration } from '../lib/prompt-builder.mjs';

function prepare(targetId, taskId, overrides = {}) {
  const target = getBuiltinTarget(targetId);
  const task = target.tasks.find((item) => item.id === taskId);
  const references = Array.from({ length: task.minImages }, (_, index) => ({
    name: `ref-${index}.png`,
    mime: 'image/png',
    role: 'auto',
    data: 'AAAA',
  }));
  return prepareGeneration({
    targetId,
    taskId,
    model: 'gemma4:12b',
    brief: 'Тестовый бриф',
    aspectRatio: target.defaultAspect,
    duration: target.defaultDuration,
    outputLanguage: 'en',
    references,
    ...overrides,
  });
}

test('every target/task combination builds a request', () => {
  for (const target of ['minimax-h3-image', 'flux-3-image-klein', 'flux-1-dev', 'flux-2', 'qwen-image-2-1-turbo', 'z-image', 'krea-2', 'boogu-turbo', 'ernie-image-turbo', 'ideogram-4-6', 'moss-image', 'ltx-2-5', 'wan-3']) {
    const builtin = getBuiltinTarget(target);
    for (const task of builtin.tasks) {
      const request = prepare(target, task.id);
      const guideTemplate = request.task.guide || builtin.guide;
      const filledGuide = guideTemplate
        .split('{{DURATION}}')
        .join(String(request.meta.duration ?? ''))
        .split('{{DURATION_2DP}}')
        .join(request.meta.duration !== null ? Number(request.meta.duration).toFixed(2) : '')
        .split('{{ASPECT}}')
        .join(request.meta.aspectRatio)
        .split('{{MIDJOURNEY_PARAMS}}')
        .join(`--ar ${request.meta.aspectRatio}`);
      assert.ok(request.system.includes(builtin.name), `${target}/${task.id}: name missing`);
      assert.ok(request.system.includes(filledGuide), `${target}/${task.id}: guide missing`);
      assert.ok(request.meta.taskId === task.id);
      assert.equal(request.meta.outputFormat, builtin.outputFormat === 'json' ? 'json' : 'text');
    }
  }
});

test('English-only models force the output language', () => {
  for (const id of ['minimax-h3', 'minimax-h3-image', 'flux-1-dev', 'flux-2', 'qwen-image-2-1-turbo', 'z-image', 'ideogram-4-6', 'moss-image', 'ltx-2-5', 'wan-3']) {
    const request = prepare(id, getBuiltinTarget(id).tasks[0].id, { outputLanguage: 'ru' });
    assert.equal(request.meta.outputLanguage, 'en', id);
    assert.ok(request.meta.languageNote === undefined);
    assert.match(request.system, /Write the prompt in English/);
  }
});

test('Wan 3.0 gets one prompt with its inline negative list allowed', () => {
  const request = prepare('wan-3', 'text-to-video', { duration: 15 });
  assert.equal(request.meta.taskId, 'text-to-video');
  assert.equal(request.meta.outputFormat, 'text');
  assert.match(request.system, /inline "Negative prompt list:" line/);
  assert.match(request.system, /Negative prompt list:/);
  assert.doesNotMatch(request.system, /MUST output exactly two sections/);
  assert.match(request.system, /15 seconds/);
  assert.doesNotMatch(request.system, /\{\{DURATION\}\}/);
  assert.equal(request.meta.outputLanguage, 'en');
});

test('Ideogram request uses the JSON contract and no aspect fields', () => {
  const request = prepare('ideogram-4-6', 'create');
  assert.equal(request.meta.outputFormat, 'json');
  assert.match(request.system, /return exactly one valid JSON object/i);
  assert.match(request.system, /Do not add top-level aspect_ratio or target_canvas fields/);
  assert.match(request.system, /high_level_description/);
  assert.doesNotMatch(request.system, /NEGATIVE PROMPT:/);
});

test('Ideogram T2I output is canonicalized', () => {
  const target = getBuiltinTarget('ideogram-4-6');
  const raw = [
    'PROMPT:',
    '```json',
    JSON.stringify({
      aspect_ratio: '3:4',
      high_level_description: 'A poster with a teapot.',
      style_description: {
        aesthetics: 'warm',
        lighting: 'soft',
        photo: '85mm',
        medium: 'photograph',
        color_palette: ['#f2e8d5', 'bad', '#3b4a32'],
      },
      compositional_deconstruction: {
        background: 'Cream wall.',
        elements: [
          { type: 'obj', desc: 'A teapot.', bbox: [300, 1000, 100, 600] },
          { type: 'text', text: 'ТИХАЯ ГЛИНА', desc: 'Title.', color_palette: ['#111111'] },
        ],
      },
    }),
    '```',
    'Done.',
  ].join('\n');
  const output = normalizeFinalOutput(target, { id: 'create' }, raw);
  const parsed = JSON.parse(output);
  assert.deepEqual(Object.keys(parsed), ['high_level_description', 'style_description', 'compositional_deconstruction']);
  assert.deepEqual(Object.keys(parsed.style_description), ['aesthetics', 'lighting', 'photo', 'medium', 'color_palette']);
  assert.equal(parsed.style_description.color_palette.length, 2);
  assert.deepEqual(Object.keys(parsed.compositional_deconstruction), ['background', 'elements']);
  assert.deepEqual(parsed.compositional_deconstruction.elements[0].bbox, [100, 600, 300, 1000]);
  assert.deepEqual(Object.keys(parsed.compositional_deconstruction.elements[0]), ['type', 'bbox', 'desc']);
  assert.deepEqual(Object.keys(parsed.compositional_deconstruction.elements[1]), ['type', 'text', 'desc', 'color_palette']);
  assert.match(output, /ТИХАЯ ГЛИНА/);
  assert.doesNotMatch(output, /\\u[0-9a-fA-F]{4}/);
});

test('Ideogram edit output keeps only instruction_caption in schema order', () => {
  const target = getBuiltinTarget('ideogram-4-6');
  const raw = JSON.stringify({
    target_canvas: { aspect_ratio: '3:4' },
    instruction_caption: {
      high_level_instruction: 'Same woman, new jacket.',
      content_change_instructions: [{ desc: 'Replace the jacket with image 2.', type: 'object_reference:object_modify' }],
      content_that_stay_the_same: [{ type: 'character_reference:character_same', desc: 'Keep the face from image 1.' }],
      style_change_instructions: [],
      style_that_stay_the_same: [],
    },
  });
  const parsed = JSON.parse(normalizeFinalOutput(target, { id: 'edit' }, raw));
  assert.deepEqual(Object.keys(parsed), ['instruction_caption']);
  assert.deepEqual(Object.keys(parsed.instruction_caption), [
    'high_level_instruction',
    'content_change_instructions',
    'content_that_stay_the_same',
    'style_change_instructions',
    'style_that_stay_the_same',
  ]);
  assert.deepEqual(Object.keys(parsed.instruction_caption.content_change_instructions[0]), ['type', 'desc']);
});

test('Ideogram T2I does not fabricate an optional style_description', () => {
  const target = getBuiltinTarget('ideogram-4-6');
  const raw = JSON.stringify({
    high_level_description: 'A simple poster with a single red circle.',
    compositional_deconstruction: {
      background: 'A clean cream wall.',
      elements: [{ type: 'obj', desc: 'A red circle centered on the wall.', bbox: [200, 300, 800, 700] }],
    },
  });
  const parsed = JSON.parse(normalizeFinalOutput(target, { id: 'create' }, raw));
  assert.deepEqual(Object.keys(parsed), ['high_level_description', 'compositional_deconstruction']);
  assert.equal(parsed.style_description, undefined);
});

test('Ideogram non-JSON output falls back to cleaned text without crashing', () => {
  const target = getBuiltinTarget('ideogram-4-6');
  const output = normalizeFinalOutput(target, { id: 'create' }, '```\njust plain text\n```');
  assert.equal(output, 'just plain text');
});

test('H3 I2V alignment line is not corrupted by the field repair', () => {
  const target = getBuiltinTarget('minimax-h3');
  const raw = [
    'For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.',
    '',
    '[Shot 1] A baker opens the shutters.',
    '',
    'overall_soundscape: Rain on the glass.',
    '',
    'non_diegetic_music: None.',
  ].join('\n');
  const output = normalizeFinalOutput(target, { id: 'first-frame' }, raw);
  assert.match(output, /\(from \[Shot 1\]\)/);
  assert.match(output, /\nintegrated_multimodal_description: \[Shot 1\]/);
});

test('Midjourney gets the aspect parameter exactly once', () => {
  const target = getBuiltinTarget('midjourney');
  const once = normalizeFinalOutput(target, { id: 'create' }, 'a cat --ar 16:9', { aspectRatio: '4:5' });
  assert.equal(once, 'a cat --ar 16:9');
  const added = normalizeFinalOutput(target, { id: 'create' }, 'a cat', { aspectRatio: '4:5' });
  assert.equal(added, 'a cat --ar 4:5');
});

test('negative prompt section remains available for legacy models', () => {
  const request = prepare('stable-diffusion-xl', 'create');
  assert.equal(request.meta.supportsNegative, true);
  assert.match(request.system, /NEGATIVE PROMPT:/);
  assert.match(request.system, /PROMPT:/);
});

test('MOSS-Image uses the negative-prompt contract; FLUX profiles stay positive-only', () => {
  const moss = prepare('moss-image', 'create');
  assert.equal(moss.meta.supportsNegative, true);
  assert.match(moss.system, /NEGATIVE PROMPT:/);
  assert.match(moss.system, /nsfw, worst quality, bad anatomy, watermark, jpeg artifact/);
  assert.match(moss.system, /extra text, blurry lettering, misspelled text, distorted hands or unwanted logos/);

  for (const id of ['flux-1-dev', 'flux-2']) {
    const request = prepare(id, getBuiltinTarget(id).tasks[0].id);
    assert.equal(request.meta.supportsNegative, false, id);
    assert.doesNotMatch(request.system, /output exactly two sections/, id);
  }
});
