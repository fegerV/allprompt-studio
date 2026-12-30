import test from 'node:test';
import assert from 'node:assert/strict';

import { getPublicCatalog, getBuiltinTarget, publicTarget, TARGETS } from '../lib/catalog.mjs';
import { TEMPLATES } from '../lib/templates.mjs';

const NEW_TARGET_IDS = [
  'minimax-h3-image',
  'flux-3-image-klein',
  'qwen-image-2-1-turbo',
  'z-image',
  'krea-2',
  'boogu-turbo',
  'ernie-image-turbo',
  'ideogram-4-6',
  'ltx-2-5',
];

test('catalog has the expected 23 targets with unique ids', () => {
  assert.equal(TARGETS.length, 23);
  assert.equal(new Set(TARGETS.map((target) => target.id)).size, TARGETS.length);
});

test('all requested models are present', () => {
  for (const id of NEW_TARGET_IDS) {
    assert.ok(getBuiltinTarget(id), `missing target ${id}`);
  }
});

test('editing modes are exposed for every requested model except ERNIE', () => {
  const editing = [
    ['minimax-h3-image', 'edit'],
    ['flux-3-image-klein', 'edit'],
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
  assert.equal(getBuiltinTarget('ernie-image-turbo').tasks.length, 1);
  assert.equal(getBuiltinTarget('ernie-image-turbo').tasks[0].id, 'create');
  assert.equal(getBuiltinTarget('ernie-image-turbo').supportsImages, false);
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

test('new models do not advertise a negative prompt', () => {
  for (const id of NEW_TARGET_IDS) {
    const target = getBuiltinTarget(id);
    assert.equal(target.supportsNegative, false, id);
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
