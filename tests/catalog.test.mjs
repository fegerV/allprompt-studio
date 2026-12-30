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
];

test('catalog has the expected 25 targets with unique ids', () => {
  assert.equal(TARGETS.length, 25);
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
    ['z-image', 'edit'],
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
  for (const targetId of ['ernie-image-turbo', 'flux-1-dev', 'moss-image']) {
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
