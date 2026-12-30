import test from 'node:test';
import assert from 'node:assert/strict';

import { evaluatePrompt } from '../public/prompt-check.js';
import { getBuiltinTarget } from '../lib/catalog.mjs';

function evaluate(targetId, taskId, overrides = {}) {
  const target = getBuiltinTarget(targetId);
  assert.ok(target, `unknown target ${targetId}`);
  const task = target.tasks.find((item) => item.id === taskId) || target.tasks[0];
  return evaluatePrompt({ target, task, ...overrides });
}

function getCheck(result, id) {
  return result.checks.find((check) => check.id === id);
}

function words(count, word = 'quiet') {
  return Array.from({ length: count }, () => word).join(' ');
}

test('empty prompt is the only blocking error and summarises correctly', () => {
  const result = evaluate('flux-2', 'create', { prompt: '   ' });
  assert.equal(result.status, 'error');
  assert.equal(result.errors, 1);
  assert.equal(result.warnings, 0);
  assert.equal(result.summary, '1 ошибка');
  assert.deepEqual(result.checks.map((check) => check.id), ['prompt-empty']);
});

test('FLUX.2 length ranges are advisory and use word count', () => {
  const good = evaluate('flux-2', 'create', { prompt: words(50) });
  assert.equal(getCheck(good, 'length').level, 'ok');
  assert.match(getCheck(good, 'length').detail, /40–70/);
  assert.equal(good.status, 'ok');

  const short = evaluate('flux-2', 'create', { prompt: words(20) });
  assert.equal(getCheck(short, 'length').level, 'warn');
  assert.match(getCheck(short, 'length').detail, /сейчас 20/);
  assert.equal(short.status, 'warn');

  const long = evaluate('flux-2', 'create', { prompt: words(80) });
  assert.equal(getCheck(long, 'length').level, 'warn');
});

test('Krea 2 has a lower bound only; ERNIE counts Chinese characters', () => {
  const kreaLong = evaluate('krea-2', 'create', { prompt: words(150) });
  assert.equal(getCheck(kreaLong, 'length').level, 'ok');
  assert.match(getCheck(kreaLong, 'length').detail, /от 35 слов/);

  const kreaShort = evaluate('krea-2', 'create', { prompt: words(20) });
  assert.equal(getCheck(kreaShort, 'length').level, 'warn');

  const chinese = '一幅安静的画'.repeat(70);
  const ernie = evaluate('ernie-image-turbo', 'create', { prompt: chinese });
  assert.equal(getCheck(ernie, 'length').level, 'ok');
  assert.match(getCheck(ernie, 'length').detail, /иероглифов/);
  const shortChinese = '一幅安静的画'.repeat(10);
  assert.equal(getCheck(evaluate('ernie-image-turbo', 'create', { prompt: shortChinese }), 'length').level, 'warn');
});

test('Z-Image warns above the 800-character Alibaba Model Studio limit', () => {
  const prompt = words(161, 'word');
  const result = evaluate('z-image', 'create', { prompt });
  assert.equal(getCheck(result, 'char-limit').level, 'warn');
  assert.match(getCheck(result, 'char-limit').detail, /800/);
  assert.equal(result.status, 'warn');
});

test('forced-English targets flag substantial Cyrillic outside quotes', () => {
  const russian = 'Одинокий кот сидит на подоконнике и смотрит на дождь за стеклом, тёплый свет лампы падает на его пушистую спину.';
  const result = evaluate('z-image', 'create', { prompt: russian });
  assert.equal(getCheck(result, 'language').level, 'warn');
  assert.match(getCheck(result, 'language').detail, /английский/);

  const quoted = 'A poster with the Russian phrase "Одинокий кот сидит на подоконнике" in a warm kitchen.';
  const quotedResult = evaluate('z-image', 'create', { prompt: quoted });
  assert.equal(getCheck(quotedResult, 'language').level, 'ok');
});

test('negative prompt is rejected where the profile is positive-only', () => {
  const result = evaluate('flux-2', 'create', { prompt: words(50), negative: 'blurry, watermark' });
  assert.equal(getCheck(result, 'negative-unsupported').level, 'warn');
  assert.equal(getCheck(result, 'negative-section'), undefined);

  const section = evaluate('flux-1-dev', 'create', {
    prompt: `${words(40)}\nNEGATIVE PROMPT: blurry, watermark`,
  });
  assert.equal(getCheck(section, 'negative-section').level, 'warn');
});

test('MOSS-Image checks the official negative baseline and warns when it is empty', () => {
  const empty = evaluate('moss-image', 'create', { prompt: 'A quiet kitchen at dawn.' });
  assert.equal(getCheck(empty, 'negative').level, 'warn');
  assert.match(getCheck(empty, 'negative').detail, /nsfw, worst quality/);

  const missing = evaluate('moss-image', 'create', {
    prompt: 'A quiet kitchen at dawn.',
    negative: 'blurry, watermark',
  });
  assert.equal(getCheck(missing, 'negative-baseline').level, 'warn');
  assert.match(getCheck(missing, 'negative-baseline').detail, /worst quality/);

  const complete = evaluate('moss-image', 'create', {
    prompt: 'A quiet kitchen at dawn.',
    negative: 'nsfw, worst quality, bad anatomy, watermark, jpeg artifact, extra fingers',
  });
  assert.equal(getCheck(complete, 'negative-baseline').level, 'ok');
});

test('reference counts use task minima and maxima with actionable messages', () => {
  const missing = evaluate('flux-2', 'edit', { prompt: 'Change the coat.', referenceCount: 0 });
  assert.equal(getCheck(missing, 'references').level, 'warn');
  assert.match(getCheck(missing, 'references').detail, /минимум 1/);

  const good = evaluate('flux-2', 'edit', { prompt: 'Change the coat.', referenceCount: 1 });
  assert.equal(getCheck(good, 'references').level, 'ok');

  const tooMany = evaluate('flux-2', 'edit', { prompt: 'Change the coat.', referenceCount: 5 });
  assert.equal(getCheck(tooMany, 'references').level, 'error');
  assert.equal(tooMany.status, 'error');

  const noRefs = evaluate('flux-1-dev', 'create', { prompt: words(50), referenceCount: 1 });
  assert.equal(getCheck(noRefs, 'references').level, 'error');
});

test('numbered reference mentions are compared with attached images', () => {
  const result = evaluate('flux-2', 'edit', {
    prompt: 'Put the cat from image 3 on the chair from image 1.',
    referenceCount: 2,
  });
  assert.equal(getCheck(result, 'reference-labels').level, 'warn');
  assert.match(getCheck(result, 'reference-labels').detail, /изображение 3.*прикреплено 2/i);

  const okay = evaluate('flux-2', 'edit', {
    prompt: 'Put the cat from image 2 on the chair from image 1.',
    referenceCount: 2,
  });
  assert.equal(getCheck(okay, 'reference-labels').level, 'ok');

  const rolesMissing = evaluate('minimax-h3-image', 'edit', {
    prompt: 'Make the coat warmer and keep the face exactly as it is.',
    referenceCount: 2,
  });
  assert.equal(getCheck(rolesMissing, 'reference-labels').level, 'warn');
  assert.match(getCheck(rolesMissing, 'reference-labels').detail, /Image 1/);
});

test('runtime flags, resolutions, ratios and seeds are reported for ordinary targets', () => {
  const result = evaluate('flux-1-dev', 'create', {
    prompt: `${words(40)} --ar 16:9, 1024x1024, seed: 42, guidance 3.5`,
  });
  const runtime = getCheck(result, 'runtime-params');
  assert.equal(runtime.level, 'warn');
  assert.match(runtime.detail, /--ar/);
  assert.match(runtime.detail, /16:9/);
  assert.match(runtime.detail, /1024x1024/);
  assert.match(runtime.detail, /seed: 42/);
  assert.match(runtime.detail, /guidance 3\.5/);
  assert.equal(result.status, 'warn');
});

test('Midjourney allows --ar and --no but reports other flags', () => {
  const allowed = evaluate('midjourney', 'create', {
    prompt: `${words(40)} --ar 4:5 --no people, text`,
  });
  assert.equal(getCheck(allowed, 'runtime-params').level, 'ok');
  assert.equal(getCheck(allowed, 'negative').level, 'ok');
  assert.equal(allowed.status, 'ok');

  const disallowed = evaluate('midjourney', 'create', {
    prompt: `${words(40)} --ar 4:5 --v 7 --sref 123`,
  });
  assert.equal(getCheck(disallowed, 'runtime-params').level, 'warn');
  assert.match(getCheck(disallowed, 'runtime-params').detail, /--v/);
  assert.match(getCheck(disallowed, 'runtime-params').detail, /--sref/);
});

const H3_BASE_PROMPT = `integrated_multimodal_description: [Shot 1] A baker opens the wooden shutters at dawn and sets a loaf on the counter. [Shot 2] At 00:03.500, the camera pushes in slowly toward the steam. [Shot 3] At 00:06.000, she smiles and says: "First batch."
overall_soundscape: Rain taps the awning; soft footsteps cross the wooden floor.
non_diegetic_music: N/A`;

test('a valid H3 timeline passes and its timecodes are not mistaken for runtime parameters', () => {
  const result = evaluate('minimax-h3', 'text-to-video', { prompt: H3_BASE_PROMPT });
  assert.equal(getCheck(result, 'h3-structure').level, 'ok');
  assert.equal(getCheck(result, 'h3-shot'), undefined);
  assert.equal(getCheck(result, 'h3-timeline').level, 'ok');
  assert.equal(getCheck(result, 'runtime-params').level, 'ok');
  assert.equal(result.status, 'ok');
});

test('H3 structure errors name the missing fields and non-increasing cut times', () => {
  const result = evaluate('minimax-h3', 'text-to-video', {
    prompt: '[Shot 1] A baker opens the shutters at dawn.\n[Shot 2] At 00:03.500, she smiles.\n[Shot 3] At 00:02.000, the camera pulls back.',
  });
  assert.equal(getCheck(result, 'h3-structure').level, 'error');
  assert.match(getCheck(result, 'h3-structure').detail, /integrated_multimodal_description/);
  assert.match(getCheck(result, 'h3-structure').detail, /overall_soundscape/);
  assert.match(getCheck(result, 'h3-structure').detail, /non_diegetic_music/);
  assert.equal(getCheck(result, 'h3-timeline').level, 'warn');
});

test('H3 reference requires six sections and the detailed description length', () => {
  const description = `[Shot 1] ${words(360, 'motion')}`;
  const prompt = `subject_definitions: <Subject 1> is the woman in <Picture 1>.
summary: The target video follows the woman through a market.
retention_analysis: <Subject 1> is fully preserved.
detailed_description: ${description}
overall_soundscape: Crowd chatter and footsteps.
non_diegetic_music: N/A`;
  const result = evaluate('minimax-h3', 'reference', { prompt, referenceCount: 1 });
  assert.equal(getCheck(result, 'h3-structure').level, 'ok');
  assert.equal(getCheck(result, 'length').level, 'ok');
  assert.equal(getCheck(result, 'reference-labels').level, 'ok');

  const missing = evaluate('minimax-h3', 'reference', {
    prompt: 'subject_definitions: <Subject 1> is the woman in <Picture 1>.\nsummary: A dance.\ndetailed_description: [Shot 1] She turns.',
    referenceCount: 1,
  });
  assert.equal(getCheck(missing, 'h3-structure').level, 'error');
  assert.match(getCheck(missing, 'h3-structure').detail, /retention_analysis/);
  assert.match(getCheck(missing, 'h3-structure').detail, /overall_soundscape/);
});

const IDEOGRAM_CREATE = {
  high_level_description: 'A ceramic teapot on a wooden table in a quiet kitchen.',
  style_description: {
    aesthetics: 'quiet, tactile',
    lighting: 'soft morning window light',
    photo: '50mm, f/2.8',
    medium: 'photograph',
    color_palette: ['#F1E7D0', '#6E4A35'],
  },
  compositional_deconstruction: {
    background: 'A warm plaster wall and a worn oak table.',
    elements: [{ type: 'obj', desc: 'A cream ceramic teapot at the centre of the table.' }],
  },
};

test('Ideogram create and edit JSON pass their structural checks', () => {
  const create = evaluate('ideogram-4-6', 'create', { prompt: JSON.stringify(IDEOGRAM_CREATE) });
  assert.equal(getCheck(create, 'ideogram-json').level, 'ok');
  assert.equal(create.status, 'ok');

  const edit = {
    instruction_caption: {
      high_level_instruction: 'Same kitchen, now at night.',
      content_change_instructions: [{ type: 'background_variation', desc: 'Change daylight to warm lamplight.' }],
      content_that_stay_the_same: [{ type: 'object_reference:object_same', desc: 'The teapot from image 1.' }],
      style_change_instructions: [{ type: 'color_palette', desc: 'From pale morning tones to amber lamplight.' }],
      style_that_stay_the_same: [],
    },
  };
  const editResult = evaluate('ideogram-4-6', 'edit', {
    prompt: JSON.stringify(edit),
    referenceCount: 1,
  });
  assert.equal(getCheck(editResult, 'ideogram-json').level, 'ok');
});

test('Ideogram JSON errors name parse, schema and Markdown problems', () => {
  const invalid = evaluate('ideogram-4-6', 'create', { prompt: 'This is not JSON.' });
  assert.equal(getCheck(invalid, 'ideogram-json').level, 'error');
  assert.match(getCheck(invalid, 'ideogram-json').detail, /JSON\.parse/);

  const extra = evaluate('ideogram-4-6', 'create', {
    prompt: JSON.stringify({ ...IDEOGRAM_CREATE, aspect_ratio: '3:4' }),
  });
  assert.equal(getCheck(extra, 'ideogram-json').level, 'error');
  assert.match(getCheck(extra, 'ideogram-json').detail, /aspect_ratio/);

  const missing = evaluate('ideogram-4-6', 'create', {
    prompt: JSON.stringify({ high_level_description: 'A teapot.' }),
  });
  assert.equal(getCheck(missing, 'ideogram-json').level, 'error');
  assert.match(getCheck(missing, 'ideogram-json').detail, /compositional_deconstruction/);

  const fenced = evaluate('ideogram-4-6', 'create', {
    prompt: `\`\`\`json\n${JSON.stringify(IDEOGRAM_CREATE)}\n\`\`\``,
  });
  assert.equal(getCheck(fenced, 'ideogram-json').level, 'warn');
  assert.match(getCheck(fenced, 'ideogram-json').detail, /Markdown/);
});

test('Ideogram edit requires instruction_caption and all five fields', () => {
  const partial = evaluate('ideogram-4-6', 'edit', {
    prompt: JSON.stringify({ instruction_caption: { high_level_instruction: 'Same kitchen.' } }),
    referenceCount: 1,
  });
  assert.equal(getCheck(partial, 'ideogram-json').level, 'error');
  assert.match(getCheck(partial, 'ideogram-json').detail, /content_change_instructions/);

  const wrongShape = evaluate('ideogram-4-6', 'edit', {
    prompt: JSON.stringify({
      instruction_caption: {
        high_level_instruction: 'Same kitchen.',
        content_change_instructions: 'Change the light.',
        content_that_stay_the_same: [],
        style_change_instructions: [],
        style_that_stay_the_same: [],
      },
    }),
    referenceCount: 1,
  });
  assert.equal(getCheck(wrongShape, 'ideogram-json').level, 'error');
  assert.match(getCheck(wrongShape, 'ideogram-json').detail, /массивом/);
});

test('SDXL negative prompt length is advisory and counted as comma items', () => {
  const short = evaluate('stable-diffusion-xl', 'create', {
    prompt: words(50),
    negative: 'lowres, blurry, watermark',
  });
  assert.equal(getCheck(short, 'negative-length').level, 'warn');
  assert.match(getCheck(short, 'negative-length').detail, /сейчас 3/);

  const negative = Array.from({ length: 12 }, (_, index) => `artifact ${index + 1}`).join(', ');
  const good = evaluate('stable-diffusion-xl', 'create', { prompt: words(50), negative });
  assert.equal(getCheck(good, 'negative-length').level, 'ok');
});

test('Wan 3.0 accepts an inline Negative prompt list and its Shot timecodes', () => {
  const prompt = `Generate single shot. A baker opens the shutters at dawn.
Shot 1 (00:00-00:05): The camera remains static as warm light fills the room.
The baker says: "First batch."
No BGM.
Negative prompt list: No subtitles or watermarks, no extra characters.`;
  const result = evaluate('wan-3', 'text-to-video', { prompt });
  assert.equal(getCheck(result, 'inline-negative').level, 'ok');
  assert.match(getCheck(result, 'inline-negative').detail, /Negative prompt list/);
  assert.equal(getCheck(result, 'negative-section'), undefined);
  assert.equal(getCheck(result, 'runtime-params').level, 'ok');
  assert.equal(result.status, 'ok');

  const misplaced = evaluate('wan-3', 'text-to-video', {
    prompt,
    negative: 'No subtitles.',
  });
  assert.equal(getCheck(misplaced, 'negative-separate').level, 'warn');
});
