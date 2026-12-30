import test from 'node:test';
import assert from 'node:assert/strict';

import { getPublicCatalog, getBuiltinTarget, publicTarget, TARGETS } from '../lib/catalog.mjs';
import { TEMPLATES } from '../lib/templates.mjs';

const NEW_TARGET_IDS = [
  'minimax-h3-image',
  'flux-3-image-klein',
  'flux-1-dev',
  'flux-2',
  'qwen-image-2-1-turbo',
  'z-image',
  'krea-2',
  'boogu-turbo',
  'ernie-image-turbo',
  'ideogram-4-6',
  'moss-image',
  'ltx-2-5',
  'wan-3',
];

test('catalog has the expected 26 targets with unique ids', () => {
  assert.equal(TARGETS.length, 26);
  assert.equal(new Set(TARGETS.map((target) => target.id)).size, TARGETS.length);
});

test('all requested models are present', () => {
  for (const id of NEW_TARGET_IDS) {
    assert.ok(getBuiltinTarget(id), `missing target ${id}`);
  }
});

test('editing modes are exposed for every requested model except text-to-image-only profiles', () => {
  const editing = [
    ['minimax-h3-image', 'edit'],
    ['flux-3-image-klein', 'edit'],
    ['flux-2', 'edit'],
    ['qwen-image-2-1-turbo', 'edit'],
    ['krea-2', 'edit'],
    ['boogu-turbo', 'edit'],
    ['ideogram-4-6', 'edit'],
    ['ltx-2-5', 'first-frame'],
  ];
  for (const [targetId, taskId] of editing) {
    const target = getBuiltinTarget(targetId);
    const task = target.tasks.find((item) => item.id === taskId);
    assert.ok(task, `${targetId} must have task ${taskId}`);
    assert.ok(task.guide.length > 300, `${targetId}/${taskId} needs a real guide`);
  }
  for (const targetId of ['ernie-image-turbo', 'flux-1-dev', 'z-image', 'moss-image']) {
    const target = getBuiltinTarget(targetId);
    assert.deepEqual(target.tasks.map((task) => task.id), ['create'], targetId);
    assert.equal(target.supportsImages, false, targetId);
  }
});

test('FLUX.2 klein edits with up to four references; FLUX.1 dev and MOSS-Image are text-to-image only', () => {
  const klein = getBuiltinTarget('flux-2');
  assert.equal(klein.name, 'FLUX.2 klein');
  assert.deepEqual(klein.tasks.map((task) => task.id), ['create', 'edit']);
  const create = klein.tasks.find((task) => task.id === 'create');
  const edit = klein.tasks.find((task) => task.id === 'edit');
  assert.equal(create.maxImages, 0);
  assert.equal(edit.minImages, 1);
  assert.equal(edit.maxImages, 4);
  assert.ok(edit.guide.includes('image 1'));

  for (const targetId of ['flux-1-dev', 'moss-image']) {
    const target = getBuiltinTarget(targetId);
    assert.equal(target.tasks.length, 1, targetId);
    assert.equal(target.tasks[0].id, 'create', targetId);
    assert.equal(target.tasks[0].maxImages, 0, targetId);
    assert.equal(target.supportsImages, false, targetId);
  }
});

test('reference limits match model capabilities', () => {
  const boogu = getBuiltinTarget('boogu-turbo');
  const booguEdit = boogu.tasks.find((task) => task.id === 'edit');
  assert.equal(booguEdit.minImages, 1);
  assert.equal(booguEdit.maxImages, 1);
  const ltx = getBuiltinTarget('ltx-2-5');
  const firstFrame = ltx.tasks.find((task) => task.id === 'first-frame');
  assert.equal(firstFrame.minImages, 1);
  assert.equal(firstFrame.maxImages, 1);
  assert.deepEqual(ltx.tasks.map((task) => task.id), ['first-frame', 'text-to-video']);
  assert.deepEqual(ltx.durations, [6, 8, 10]);
  const kreaEdit = getBuiltinTarget('krea-2').tasks.find((task) => task.id === 'edit');
  assert.equal(kreaEdit.minImages, 1);
  assert.equal(kreaEdit.maxImages, 2);
  assert.match(kreaEdit.label, /community/i);
  assert.match(getBuiltinTarget('krea-2').description, /community Krea2Edit/);
});

test('Z-Image exposes only Turbo generation and states the API character limit', () => {
  const target = getBuiltinTarget('z-image');
  assert.deepEqual(target.tasks.map((task) => task.id), ['create']);
  assert.equal(target.supportsImages, false);
  assert.equal(target.forceEnglish, true);
  assert.match(target.tasks[0].guide, /800 characters/);
});

test('Wan 3.0 exposes image-only app modes, 2–30 s and an inline negative list', () => {
  const target = getBuiltinTarget('wan-3');
  assert.equal(target.name, 'Wan 3.0');
  assert.deepEqual(target.tasks.map((task) => task.id), ['text-to-video', 'first-frame', 'first-last', 'reference']);
  assert.ok(!target.tasks.some((task) => task.id === 'last-frame'), 'Wan 3.0 has no last-frame-only mode in the app');
  assert.equal(target.forceEnglish, true);
  assert.equal(target.supportsImages, true);
  assert.equal(target.supportsNegative, false);
  assert.equal(target.inlineNegative, true);
  assert.match(target.tasks.find((task) => task.id === 'reference').label, /изображения/i);
  assert.equal(target.tasks.find((task) => task.id === 'reference').maxImages, 4);
  assert.ok(target.durations.includes(2));
  assert.ok(target.durations.includes(30));
  assert.equal(target.defaultDuration, 5);
  assert.match(target.aspects.join(' '), /21:9/);
  assert.ok(!target.aspects.includes('4:5'));
  assert.match(target.tasks.find((task) => task.id === 'text-to-video').guide, /Shot 1 \(00:00-00:03\)/);
  assert.match(target.tasks.find((task) => task.id === 'text-to-video').guide, /Negative prompt list/);
  assert.match(target.tasks.find((task) => task.id === 'reference').guide, /Image 1, Image 2/);
  assert.ok(target.runtime && target.runtime.items.length >= 3);
});

test('legacy video profiles expose only modes supported by their official runtimes', () => {
  const runway = getBuiltinTarget('runway-gen-4');
  assert.deepEqual(runway.tasks.map((task) => task.id), ['first-frame']);
  assert.match(runway.guide, /input image, which is the first frame/i);

  const kling = getBuiltinTarget('kling-2.5');
  assert.deepEqual(kling.tasks.map((task) => task.id), ['text-to-video', 'first-frame']);
  assert.match(kling.description, /мультиреференс.*не поддерживается/i);

  const veoReference = getBuiltinTarget('veo-3.1').tasks.find((task) => task.id === 'reference');
  assert.equal(veoReference.maxImages, 3);

  assert.ok(getBuiltinTarget('sora-2').durations.includes(20));
  const h3 = getBuiltinTarget('minimax-h3');
  assert.ok(h3.durations.includes(7));
  assert.ok(h3.durations.includes(15));
  assert.match(h3.tasks.find((task) => task.id === 'reference').label, /изображения/i);
});

test('new models advertise a negative prompt only where the runtime supports it', () => {
  for (const id of NEW_TARGET_IDS) {
    const target = getBuiltinTarget(id);
    assert.equal(target.supportsNegative, id === 'moss-image', id);
    for (const task of target.tasks) assert.ok(task.guide.length > 0, `${id}/${task.id}`);
  }
});

test('public catalog exposes language notes and Ideogram output format', () => {
  const catalog = getPublicCatalog(TEMPLATES);
  const ideogram = catalog.targets.find((target) => target.id === 'ideogram-4-6');
  assert.equal(ideogram.outputFormat, 'json');
  assert.match(ideogram.languageNote, /JSON/);
  for (const target of catalog.targets) {
    if (target.forceEnglish) assert.ok(target.languageNote, `${target.id} needs a language note`);
  }
  assert.equal(catalog.templates.length, TEMPLATES.length);
});

test('public target trims private guide text', () => {
  const target = publicTarget(getBuiltinTarget('minimax-h3-image'));
  assert.equal(target.guide, undefined);
  assert.ok(target.tasks.every((task) => task.guide === undefined));
});

test('all templates target a real task and valid aspect ratio', () => {
  for (const template of TEMPLATES) {
    const target = getBuiltinTarget(template.targetId);
    assert.ok(target, `${template.id}: unknown target`);
    const task = target.tasks.find((item) => item.id === template.taskId);
    assert.ok(task, `${template.id}: unknown task`);
    assert.ok(target.aspects.includes(template.fields.aspectRatio), `${template.id}: bad aspect`);
    if (target.category === 'video') {
      assert.ok(target.durations.includes(template.fields.duration), `${template.id}: bad duration`);
    }
  }
});

test('new models have at least one template each', () => {
  for (const id of NEW_TARGET_IDS) {
    assert.ok(
      TEMPLATES.some((template) => template.targetId === id),
      `no template for ${id}`,
    );
  }
});
