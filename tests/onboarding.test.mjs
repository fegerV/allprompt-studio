import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildTourSteps,
  moveTourIndex,
  tourProgressLabel,
  tourProgressPercent,
} from '../public/onboarding.js';

const ids = (steps) => steps.map((step) => step.id);
const step = (steps, id) => steps.find((item) => item.id === id);
const tip = (item, label) => item.tips.find((entry) => entry.label === label);

test('the tour starts with a welcome, ends at navigation and adapts to the current screen', () => {
  const base = buildTourSteps({ hasRuntime: false, hasRefs: false, hasResult: false });
  assert.deepEqual(ids(base), ['welcome', 'target', 'idea', 'frame', 'generate', 'result', 'nav']);
  assert.equal(base[0].id, 'welcome');
  assert.equal(base.at(-1).id, 'nav');
  assert.equal(base[0].targets.length, 0);
  assert.deepEqual(base.at(-1).targets, ['.nav', '#menuBtn']);

  const withRuntime = buildTourSteps({ hasRuntime: true, hasRefs: true, hasResult: true });
  assert.deepEqual(
    ids(withRuntime),
    ['welcome', 'target', 'runtime', 'idea', 'refs', 'frame', 'generate', 'result', 'nav'],
  );
});

test('target, runtime and result steps use the current context', () => {
  const steps = buildTourSteps({
    targetName: 'FLUX.2 klein',
    hasRuntime: true,
    runtimeSummary: '4 шага · guidance 1.0',
    hasRefs: false,
    hasResult: true,
  });
  assert.match(step(steps, 'target').lead, /FLUX\.2 klein/);
  assert.match(tip(step(steps, 'runtime'), 'Что внутри').text, /4 шага · guidance 1\.0/);
  assert.equal(step(steps, 'result').title, 'Проверьте результат перед копированием');
  assert.deepEqual(step(steps, 'result').targets, ['#promptCheck', '#resultArea', '#outputPanel']);

  const empty = buildTourSteps({ hasRuntime: false, hasResult: false });
  assert.match(tip(step(empty, 'target'), 'На что смотреть').text, /памятка запуска.*не показывается/i);
  assert.equal(step(empty, 'result').title, 'Здесь появится готовый промпт');
  assert.deepEqual(step(empty, 'result').targets, ['#outputPanel']);
});

test('reference guidance changes when the mode requires a reference that is not attached', () => {
  const ready = buildTourSteps({ hasRefs: true, needsRefs: true, refsReady: true });
  const refsReady = step(ready, 'refs');
  assert.match(refsReady.lead, /обязателен/i);
  assert.match(tip(refsReady, 'На что смотреть').text, /Порядок и роли/);
  assert.doesNotMatch(tip(step(ready, 'generate'), 'Что произойдёт').text, /Сначала прикрепите/);

  const missing = buildTourSteps({ hasRefs: true, needsRefs: true, refsReady: false });
  assert.match(tip(step(missing, 'refs'), 'На что смотреть').text, /ещё не прикреплён/);
  assert.match(tip(step(missing, 'generate'), 'Что произойдёт').text, /Сначала прикрепите/);
});

test('optional references are explained without claiming they are mandatory', () => {
  const steps = buildTourSteps({ hasRefs: true, needsRefs: false, refsReady: true });
  assert.match(step(steps, 'refs').lead, /необязательны/i);
  assert.match(tip(step(steps, 'refs'), 'Куда нажать').text, /Добавить/);
});

test('every step is complete, readable and free of template leftovers', () => {
  for (const item of buildTourSteps({ hasRuntime: true, hasRefs: true, hasResult: true })) {
    assert.equal(typeof item.id, 'string');
    assert.ok(item.id.length > 0);
    assert.ok(Array.isArray(item.targets));
    assert.ok(item.targets.every((selector) => typeof selector === 'string' && selector.length > 0));
    assert.equal(typeof item.eyebrow, 'string');
    assert.ok(item.eyebrow.length > 0);
    assert.equal(typeof item.title, 'string');
    assert.ok(item.title.length > 0);
    assert.equal(typeof item.lead, 'string');
    assert.ok(item.lead.length > 40, `${item.id}: lead too short`);
    assert.ok(item.tips.length >= 2 && item.tips.length <= 3, `${item.id}: expected 2–3 tips`);
    for (const entry of item.tips) {
      assert.deepEqual(Object.keys(entry).sort(), ['label', 'text'], `${item.id}: bad tip shape`);
      assert.ok(entry.label.length > 0);
      assert.ok(entry.text.length > 20, `${item.id}: tip "${entry.label}" too short`);
    }
    const copy = JSON.stringify(item);
    assert.ok(!/undefined|null/.test(copy), `${item.id}: placeholder leaked`);
  }
});

test('the tour covers the three core questions', () => {
  const steps = buildTourSteps({ hasRuntime: true, hasRefs: true, hasResult: true });
  const labels = new Set(steps.flatMap((item) => item.tips.map((entry) => entry.label)));
  assert.ok(labels.has('Куда нажать'));
  assert.ok(labels.has('Куда писать'));
  assert.ok(labels.has('Что написать'));
  assert.ok(labels.has('На что смотреть'));

  const target = step(steps, 'target');
  assert.match(tip(target, 'Куда нажать').text, /Сменить модель/);
  const idea = step(steps, 'idea');
  assert.match(tip(idea, 'Куда писать').text, /поле «Идея»/);
  const result = step(steps, 'result');
  assert.match(tip(result, 'На что смотреть').text, /Проверка пройдена/);
});

test('progress helpers clamp and format values for the overlay', () => {
  assert.equal(tourProgressLabel(0, 8), 'Шаг 1 из 8');
  assert.equal(tourProgressLabel(7, 8), 'Шаг 8 из 8');
  assert.equal(tourProgressLabel(99, 8), 'Шаг 8 из 8');
  assert.equal(tourProgressLabel(-4, 8), 'Шаг 1 из 8');
  assert.equal(tourProgressLabel(0, 0), 'Шаг 1 из 1');
  assert.equal(tourProgressPercent(0, 8), 13);
  assert.equal(tourProgressPercent(3, 8), 50);
  assert.equal(tourProgressPercent(7, 8), 100);
  assert.equal(tourProgressPercent(99, 8), 100);
});

test('moveTourIndex stays inside the available steps', () => {
  assert.equal(moveTourIndex(0, 1, 8), 1);
  assert.equal(moveTourIndex(7, 1, 8), 7);
  assert.equal(moveTourIndex(0, -1, 8), 0);
  assert.equal(moveTourIndex(2, 99, 8), 7);
  assert.equal(moveTourIndex(2, 0, 8), 2);
  assert.equal(moveTourIndex(8, -1, 8), 6);
});
