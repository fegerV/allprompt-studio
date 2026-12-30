import test from 'node:test';
import assert from 'node:assert/strict';

import {
  generateIdea,
  MAX_SEED_WORDS,
  parseSeedWords,
  pickRandomSeedWords,
  RANDOM_LOCKS,
  RANDOM_SEED_SETS,
  randomLocksForMode,
} from '../public/random-ideas.js';

const first = () => 0;
const last = () => 0.99;
const middle = () => 0.5;

function sequence(values) {
  let index = 0;
  return () => values[index++ % values.length];
}

function lockIds(mode) {
  return randomLocksForMode(mode).map((lock) => lock.id);
}

function previousCreateIdea(rng = first) {
  return generateIdea({ mode: 'create', words: ['кот', 'маяк', 'дождь'], rng });
}

function previousEditIdea(rng = first) {
  return generateIdea({ mode: 'edit', words: ['кот', 'маяк'], rng });
}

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

test('RANDOM_LOCKS exposes the five lock ids with labels and hints', () => {
  assert.equal(RANDOM_LOCKS.length, 5);
  assert.deepEqual(
    RANDOM_LOCKS.map((lock) => lock.id),
    ['subject', 'setting', 'lighting', 'camera', 'style'],
  );
  assert.deepEqual(
    RANDOM_LOCKS.map((lock) => lock.label),
    ['Сюжет', 'Место', 'Свет', 'Камера', 'Стиль'],
  );
  assert.equal(new Set(RANDOM_LOCKS.map((lock) => lock.id)).size, RANDOM_LOCKS.length);
  for (const lock of RANDOM_LOCKS) {
    assert.equal(typeof lock.hint, 'string');
    assert.ok(lock.hint.trim().length > 0, `${lock.id} has a hint`);
  }
});

test('randomLocksForMode keeps all create locks and removes camera from edit', () => {
  assert.deepEqual(lockIds(), ['subject', 'setting', 'lighting', 'camera', 'style']);
  assert.deepEqual(lockIds('create'), ['subject', 'setting', 'lighting', 'camera', 'style']);
  assert.deepEqual(lockIds('edit'), ['subject', 'setting', 'lighting', 'style']);
  assert.ok(!lockIds('edit').includes('camera'));
  assert.deepEqual(lockIds('unknown-mode'), lockIds('create'));
});

test('generateIdea returns create parts that match the brief', () => {
  const idea = generateIdea({ mode: 'create', words: ['кот', 'маяк'], rng: first });
  assert.deepEqual(Object.keys(idea.parts).sort(), ['camera', 'lighting', 'setting', 'style', 'subject']);
  assert.deepEqual(Object.keys(idea.parts.subject).sort(), ['detail', 'intro', 'lead']);
  assert.equal(idea.parts.subject.lead, 'кот');
  assert.ok(idea.brief.includes(idea.parts.subject.intro));
  assert.ok(idea.brief.includes(`Главный мотив — ${idea.parts.subject.lead};`));
  assert.ok(idea.brief.includes(`Дополнительная деталь — ${idea.parts.subject.detail}.`));
  assert.ok(idea.brief.includes(`Место действия — ${idea.parts.setting.world}.`));
  assert.ok(idea.brief.includes(`Композиция — ${idea.parts.camera.composition}.`));
  assert.ok(idea.brief.includes(`Свет — ${idea.parts.lighting.lighting}.`));
  assert.ok(idea.brief.includes(`Палитра — ${idea.parts.style.palette}.`));
  assert.ok(idea.brief.includes(`Камера — ${idea.parts.camera.camera}.`));
  assert.ok(idea.brief.includes(`Стиль — ${idea.parts.style.medium}.`));
  assert.ok(idea.brief.includes(`Настроение — ${idea.parts.style.mood}.`));
});

test('edit parts store the operation index and have no camera', () => {
  const idea = generateIdea({ mode: 'edit', words: ['кот', 'маяк'], rng: first });
  assert.deepEqual(Object.keys(idea.parts).sort(), ['lighting', 'setting', 'style', 'subject']);
  assert.ok(!('camera' in idea.parts));
  assert.equal(idea.parts.subject.operationIndex, 0);
  assert.ok(idea.brief.includes(`Заменить фон на новую локацию — ${idea.parts.setting.world}.`));
  assert.ok(idea.brief.includes(`Свет новой локации — ${idea.parts.lighting.lighting}.`));
  assert.ok(idea.brief.includes(`Палитра новой локации — ${idea.parts.style.palette}.`));
  assert.ok(idea.brief.includes(`Атмосфера новой части — ${idea.parts.style.mood}.`));
});

test('create locks freeze their own part and reroll the others', () => {
  const previous = previousCreateIdea();
  const frozenLines = {
    subject: [
      previous.parts.subject.intro,
      `Главный мотив — ${previous.parts.subject.lead};`,
      `Дополнительная деталь — ${previous.parts.subject.detail}.`,
    ],
    setting: [`Место действия — ${previous.parts.setting.world}.`],
    lighting: [`Свет — ${previous.parts.lighting.lighting}.`],
    camera: [
      `Композиция — ${previous.parts.camera.composition}.`,
      `Камера — ${previous.parts.camera.camera}.`,
    ],
    style: [
      `Стиль — ${previous.parts.style.medium}.`,
      `Палитра — ${previous.parts.style.palette}.`,
      `Настроение — ${previous.parts.style.mood}.`,
    ],
  };
  const cases = [
    { lock: 'subject', frozen: ['subject'], rerolled: ['setting', 'lighting', 'camera', 'style'] },
    { lock: 'setting', frozen: ['setting'], rerolled: ['subject', 'lighting', 'camera', 'style'] },
    { lock: 'lighting', frozen: ['lighting'], rerolled: ['subject', 'setting', 'camera', 'style'] },
    { lock: 'camera', frozen: ['camera'], rerolled: ['subject', 'setting', 'lighting', 'style'] },
    { lock: 'style', frozen: ['style'], rerolled: ['subject', 'setting', 'lighting', 'camera'] },
  ];
  for (const { lock, frozen, rerolled } of cases) {
    const idea = generateIdea({
      mode: 'create',
      words: previous.words,
      rng: last,
      locks: [lock],
      previous,
    });
    for (const part of frozen) {
      assert.deepEqual(idea.parts[part], previous.parts[part], `${lock} keeps ${part}`);
    }
    for (const part of rerolled) {
      assert.notDeepEqual(idea.parts[part], previous.parts[part], `${lock} rerolls ${part}`);
    }
    for (const line of frozenLines[lock]) {
      assert.ok(idea.brief.includes(line), `${lock} brief keeps "${line}"`);
    }
  }
});

test('create locks combine, accept a Set and ignore unknown ids', () => {
  const previous = previousCreateIdea();
  const arrayIdea = generateIdea({
    mode: 'create',
    words: previous.words,
    rng: last,
    locks: ['subject', 'setting', 'unknown-lock', 'lighting'],
    previous,
  });
  const setIdea = generateIdea({
    mode: 'create',
    words: previous.words,
    rng: last,
    locks: new Set(['lighting', 'subject', 'setting']),
    previous,
  });
  assert.deepEqual(setIdea, arrayIdea);
  for (const part of ['subject', 'setting', 'lighting']) {
    assert.deepEqual(arrayIdea.parts[part], previous.parts[part]);
  }
  for (const part of ['camera', 'style']) {
    assert.notDeepEqual(arrayIdea.parts[part], previous.parts[part]);
  }
});

test('all create locks reproduce the previous idea', () => {
  const previous = previousCreateIdea();
  const idea = generateIdea({
    mode: 'create',
    words: previous.words,
    rng: last,
    locks: RANDOM_LOCKS.map((lock) => lock.id),
    previous,
  });
  assert.deepEqual(idea.words, previous.words);
  assert.deepEqual(idea.parts, previous.parts);
  assert.equal(idea.brief, previous.brief);
});

test('empty words with a subject lock keep previous words', () => {
  const previous = previousCreateIdea();
  const idea = generateIdea({ mode: 'create', words: [], rng: last, locks: ['subject'], previous });
  assert.deepEqual(idea.words, previous.words);
  assert.deepEqual(idea.parts.subject, previous.parts.subject);
  assert.ok(idea.brief.includes('Слова-мотивы: кот, маяк и дождь.'));

  const rerolled = generateIdea({ mode: 'create', words: [], rng: last, previous });
  assert.notDeepEqual(rerolled.words, previous.words);
});

test('a subject lock keeps the lead word across word changes when it is still among the motifs', () => {
  const previous = previousCreateIdea();
  const kept = generateIdea({
    mode: 'create',
    words: ['маяк', 'кот', 'лес'],
    rng: last,
    locks: ['subject'],
    previous,
  });
  assert.deepEqual(kept.words, ['маяк', 'кот', 'лес']);
  assert.equal(kept.parts.subject.lead, 'кот');
  assert.equal(kept.parts.subject.intro, previous.parts.subject.intro);
  assert.equal(kept.parts.subject.detail, previous.parts.subject.detail);
  assert.ok(kept.brief.includes('Слова-мотивы: маяк, кот и лес.'));
  assert.ok(kept.brief.includes('Главный мотив — кот; его дополняют маяк и лес.'));

  const replaced = generateIdea({
    mode: 'create',
    words: ['маяк', 'дождь', 'лес'],
    rng: last,
    locks: ['subject'],
    previous,
  });
  assert.equal(replaced.parts.subject.lead, 'лес');
  assert.equal(replaced.parts.subject.intro, previous.parts.subject.intro);
  assert.equal(replaced.parts.subject.detail, previous.parts.subject.detail);
  assert.ok(replaced.brief.includes('Главный мотив — лес; его дополняют маяк и дождь.'));
});

test('edit locks freeze their own part and reroll the others', () => {
  const previous = previousEditIdea();
  assert.equal(previous.parts.subject.operationIndex, 0);
  const cases = [
    { lock: 'subject', frozen: ['subject'], rerolled: ['setting', 'lighting', 'style'] },
    { lock: 'setting', frozen: ['setting'], rerolled: ['subject', 'lighting', 'style'] },
    { lock: 'lighting', frozen: ['lighting'], rerolled: ['subject', 'setting', 'style'] },
    { lock: 'style', frozen: ['style'], rerolled: ['subject', 'setting', 'lighting'] },
  ];
  for (const { lock, frozen, rerolled } of cases) {
    const idea = generateIdea({
      mode: 'edit',
      words: previous.words,
      rng: last,
      locks: [lock],
      previous,
    });
    assert.equal(idea.mode, 'edit');
    for (const part of frozen) {
      assert.deepEqual(idea.parts[part], previous.parts[part], `${lock} keeps ${part}`);
    }
    for (const part of rerolled) {
      assert.notDeepEqual(idea.parts[part], previous.parts[part], `${lock} rerolls ${part}`);
    }
  }

  const subjectKept = generateIdea({
    mode: 'edit',
    words: previous.words,
    rng: last,
    locks: ['subject'],
    previous,
  });
  assert.equal(subjectKept.parts.subject.operationIndex, previous.parts.subject.operationIndex);
  assert.match(subjectKept.brief, /Заменить фон на новую локацию/);
  assert.doesNotMatch(subjectKept.brief, /Изменить освещение и общую палитру/);
});

test('edit can freeze the whole idea and ignores camera locks', () => {
  const previous = previousEditIdea();
  const all = generateIdea({
    mode: 'edit',
    words: previous.words,
    rng: last,
    locks: [...randomLocksForMode('edit'), 'camera'],
    previous,
  });
  assert.deepEqual(all.words, previous.words);
  assert.deepEqual(all.parts, previous.parts);
  assert.equal(all.brief, previous.brief);
  assert.ok(!('camera' in all.parts));

  const cameraOnly = generateIdea({
    mode: 'edit',
    words: previous.words,
    rng: last,
    locks: ['camera'],
    previous,
  });
  const randomEdit = generateIdea({ mode: 'edit', words: previous.words, rng: last });
  assert.deepEqual(cameraOnly, randomEdit);
  assert.ok(!('camera' in cameraOnly.parts));
});

test('locks are ignored without a same-mode previous idea', () => {
  const createRandom = generateIdea({ mode: 'create', words: ['кот', 'маяк'], rng: last });
  const editRandom = generateIdea({ mode: 'edit', words: ['кот', 'маяк'], rng: last });
  const createPrevious = generateIdea({ mode: 'create', words: ['кот', 'маяк'], rng: first });
  const editPrevious = generateIdea({ mode: 'edit', words: ['кот', 'маяк'], rng: first });
  const allCreateLocks = RANDOM_LOCKS.map((lock) => lock.id);
  const allEditLocks = lockIds('edit');

  assert.deepEqual(
    generateIdea({
      mode: 'create',
      words: ['кот', 'маяк'],
      rng: last,
      locks: allCreateLocks,
      previous: editPrevious,
    }),
    createRandom,
  );
  assert.deepEqual(
    generateIdea({
      mode: 'edit',
      words: ['кот', 'маяк'],
      rng: last,
      locks: allEditLocks,
      previous: createPrevious,
    }),
    editRandom,
  );
  assert.deepEqual(
    generateIdea({ mode: 'create', words: ['кот', 'маяк'], rng: last, locks: allCreateLocks }),
    createRandom,
  );
  assert.deepEqual(
    generateIdea({
      mode: 'create',
      words: [],
      rng: last,
      locks: ['subject'],
      previous: editPrevious,
    }),
    generateIdea({ mode: 'create', words: [], rng: last }),
  );
  assert.deepEqual(
    generateIdea({
      mode: 'create',
      words: ['кот', 'маяк'],
      rng: last,
      locks: allCreateLocks,
      previous: { mode: 'create', words: ['кот', 'маяк'] },
    }),
    createRandom,
  );
});

test('generation without locks keeps the legacy draw order and brief text', () => {
  const create = generateIdea({
    mode: 'create',
    words: ['кот', 'маяк', 'дождь'],
    rng: sequence([0.11, 0.23, 0.37, 0.41, 0.53, 0.67, 0.71, 0.83, 0.89, 0.97]),
  });
  assert.deepEqual(create.words, ['кот', 'маяк', 'дождь']);
  assert.deepEqual(create.parts, {
    subject: {
      intro: 'Момент, который выглядит как остановленный кадр из фильма.',
      lead: 'кот',
      detail: 'в отражении мелькает силуэт',
    },
    setting: { world: 'берег моря после дождя' },
    lighting: { lighting: 'рассеянный свет пасмурного дня' },
    camera: {
      camera: 'симметрично, 50 мм, взгляд прямо в центр',
      composition: 'много воздуха и ясный силуэт',
    },
    style: {
      medium: 'графический постер',
      palette: 'приглушённые землистые тона',
      mood: 'собранное и сосредоточенное',
    },
  });
  assert.equal(
    create.brief,
    [
      'Момент, который выглядит как остановленный кадр из фильма.',
      'Слова-мотивы: кот, маяк и дождь. Это визуальные образы; текст добавляй только если он прямо указан в словах.',
      'Главный мотив — кот; его дополняют маяк и дождь.',
      'Место действия — берег моря после дождя.',
      'Композиция — много воздуха и ясный силуэт.',
      'Свет — рассеянный свет пасмурного дня.',
      'Палитра — приглушённые землистые тона.',
      'Камера — симметрично, 50 мм, взгляд прямо в центр.',
      'Стиль — графический постер.',
      'Настроение — собранное и сосредоточенное.',
      'Дополнительная деталь — в отражении мелькает силуэт.',
    ].join('\n'),
  );

  const edit = generateIdea({
    mode: 'edit',
    words: ['кот', 'маяк'],
    rng: sequence([0.41, 0.23, 0.37, 0.53, 0.67, 0.71]),
  });
  assert.deepEqual(edit.words, ['кот', 'маяк']);
  assert.deepEqual(edit.parts, {
    subject: { operationIndex: 2 },
    setting: { world: 'крыша дома над шумным рынком' },
    lighting: { lighting: 'холодный утренний свет, рассеянный туманом' },
    style: {
      medium: 'смешанный коллаж',
      palette: 'холодный синий, серебро и янтарь',
      mood: 'торжественное и прохладное',
    },
  });
  assert.equal(
    edit.brief,
    [
      'Случайная правка изображения.',
      'Слова-мотивы для новой части сцены: кот и маяк. Это визуальные образы; текст добавляй только если он прямо указан в словах.',
      'Что изменить:',
      'Перенести действие в новую локацию — крыша дома над шумным рынком; сохранить героев или главные объекты, их позы и ракурс.',
      'В новой сцене должны присутствовать мотивы: кот и маяк.',
      'Свет новой локации — холодный утренний свет, рассеянный туманом.',
      'Палитра новой локации — холодный синий, серебро и янтарь.',
      'Атмосфера новой части — торжественное и прохладное.',
      'Что сохранить:',
      'героев или главные объекты, их внешность и форму, позы, исходный ракурс, резкость и все детали, не входящие в правку.',
    ].join('\n'),
  );
});

test('empty words without locks pick the same legacy seed motifs', () => {
  assert.deepEqual(generateIdea({ mode: 'create', words: [], rng: first }).words, ['кот', 'маяк']);
  assert.deepEqual(
    generateIdea({ mode: 'create', words: [], rng: middle }).words,
    ['корабль', 'закат', 'библиотека'],
  );
  assert.deepEqual(
    generateIdea({ mode: 'create', words: [], rng: last }).words,
    ['чай', 'мост', 'телефон'],
  );
});
