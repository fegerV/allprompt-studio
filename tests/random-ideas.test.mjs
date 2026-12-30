import test from 'node:test';
import assert from 'node:assert/strict';

import {
  generateIdea,
  MAX_SEED_WORDS,
  parseSeedWords,
  pickRandomSeedWords,
  RANDOM_SEED_SETS,
} from '../public/random-ideas.js';

const first = () => 0;
const last = () => 0.99;
const middle = () => 0.5;

test('seed words keep phrases, dedupe and respect the limit', () => {
  assert.deepEqual(parseSeedWords('кот, маяк, дождь'), ['кот', 'маяк', 'дождь']);
  assert.deepEqual(parseSeedWords('рыжий кот, маяк'), ['рыжий кот', 'маяк']);
  assert.deepEqual(parseSeedWords('кот маяк кот'), ['кот', 'маяк']);
  assert.deepEqual(parseSeedWords('  «кот»;  «кот»  '), ['кот']);
  assert.deepEqual(parseSeedWords(''), []);
  assert.equal(parseSeedWords('1 2 3 4 5 6 7 8 9 10 11').length, MAX_SEED_WORDS);
});

test('random seed words return two or three motifs', () => {
  const two = pickRandomSeedWords(first);
  const three = pickRandomSeedWords(last);
  assert.equal(two.length, 2);
  assert.equal(three.length, 3);
  assert.equal(new Set([...two, ...three]).size, 5);
  for (const set of RANDOM_SEED_SETS) assert.ok(set.length >= 2);
});

test('create idea includes the motif and a full visual direction', () => {
  const idea = generateIdea({ mode: 'create', words: ['кот'], rng: first });
  assert.equal(idea.mode, 'create');
  assert.deepEqual(idea.words, ['кот']);
  assert.match(idea.brief, /Слова-мотивы: кот\./);
  assert.match(idea.brief, /Главный мотив — кот\./);
  assert.match(idea.brief, /Свет — /);
  assert.match(idea.brief, /Палитра — /);
  assert.match(idea.brief, /Камера — /);
  assert.match(idea.brief, /Стиль — /);
  assert.match(idea.brief, /Настроение — /);
  assert.ok(idea.brief.length > 300);
  assert.doesNotMatch(idea.brief, /undefined|\[object Object\]/);
});

test('create idea includes every supplied word and keeps a lead motif', () => {
  const idea = generateIdea({ mode: 'create', words: ['кот', 'маяк', 'дождь'], rng: first });
  assert.match(idea.brief, /Слова-мотивы: кот, маяк и дождь\./);
  assert.match(idea.brief, /Главный мотив — кот; его дополняют маяк и дождь\./);
  assert.match(idea.brief, /текст добавляй только если он прямо указан в словах/);
});

test('edit idea describes a change and what must be preserved', () => {
  const idea = generateIdea({ mode: 'edit', words: ['маяк', 'кот'], rng: first });
  assert.equal(idea.mode, 'edit');
  assert.match(idea.brief, /^Случайная правка изображения\./);
  assert.match(idea.brief, /Слова-мотивы для новой части сцены: маяк и кот\./);
  assert.match(idea.brief, /Что изменить:/);
  assert.match(idea.brief, /Что сохранить:/);
  assert.match(idea.brief, /Заменить фон на новую локацию/);
});

test('edit idea supports all five random edit directions', () => {
  const directions = [
    [first, 'Заменить фон на новую локацию'],
    [() => 0.2, 'Добавить в сцену мотивы'],
    [() => 0.4, 'Перенести действие в новую локацию'],
    [() => 0.6, 'Сменить стиль изображения'],
    [() => 0.8, 'Изменить освещение и общую палитру'],
  ];
  for (const [rng, expected] of directions) {
    const idea = generateIdea({ mode: 'edit', words: ['кот', 'маяк'], rng });
    assert.ok(idea.brief.includes(expected), expected);
    assert.match(idea.brief, /кот/);
    assert.match(idea.brief, /маяк/);
    assert.match(idea.brief, /сохран|Сохранить/);
  }
});

test('empty word list falls back to random motifs', () => {
  const idea = generateIdea({ mode: 'create', words: [], rng: middle });
  assert.ok(idea.words.length >= 2 && idea.words.length <= 3);
  for (const word of idea.words) assert.ok(idea.brief.includes(word));
});

test('a word list longer than the limit is truncated without duplicates', () => {
  const words = ['кот', 'маяк', 'дождь', 'неон', 'чайник', 'ночь', 'лес', 'туман', 'рынок', 'утро', 'кот'];
  const idea = generateIdea({ mode: 'create', words, rng: first });
  assert.equal(idea.words.length, MAX_SEED_WORDS);
  assert.equal(new Set(idea.words.map((word) => word.toLowerCase())).size, MAX_SEED_WORDS);
});
