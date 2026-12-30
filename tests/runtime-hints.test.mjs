import test from 'node:test';
import assert from 'node:assert/strict';

import { RUNTIME_HINTS, getRuntimeHint } from '../lib/runtime-hints.mjs';

// Список намеренно явный: тест не импортирует catalog.mjs, чтобы не тянуть
// каталог и его зависимости в проверку памяток.
const TARGET_IDS = [
  'minimax-h3',
  'veo-3.1',
  'sora-2',
  'kling-2.5',
  'runway-gen-4',
  'seedance',
  'ltx-2-5',
  'wan-3',
  'universal-video',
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
  'midjourney',
  'gpt-image',
  'nano-banana',
  'stable-diffusion-xl',
  'seedream',
  'universal-image',
];

// NAG подтверждён проектными источниками только у этих целей. Для H3-видео
// NAG упомянут отдельно как «не заявлен в README», поэтому он в другом наборе.
const NAG_CONFIRMED_IDS = [
  'flux-3-image-klein',
  'flux-1-dev',
  'flux-2',
  'qwen-image-2-1-turbo',
  'krea-2',
  'minimax-h3-image',
  'ideogram-4-6',
  'ltx-2-5',
];
const NAG_EXPLICITLY_UNCONFIRMED_IDS = ['minimax-h3'];

function item(id, label) {
  const entry = RUNTIME_HINTS[id]?.items.find((candidate) => candidate.label === label);
  assert.ok(entry, `${id}: missing item "${label}"`);
  return entry;
}

function hintText(id) {
  const hint = RUNTIME_HINTS[id];
  assert.ok(hint, `unknown hint ${id}`);
  return [hint.summary, hint.note ?? '', ...hint.items.flatMap((entry) => [entry.label, entry.value])].join(' ');
}

test('runtime hints cover exactly the 26 built-in target ids', () => {
  assert.equal(TARGET_IDS.length, 26);
  assert.equal(new Set(TARGET_IDS).size, 26);

  // Порядок совпадает с TARGETS в каталоге; множество ключей — ровно 26 id.
  assert.deepEqual(Object.keys(RUNTIME_HINTS), TARGET_IDS);
  assert.deepEqual(Object.keys(RUNTIME_HINTS).sort(), [...TARGET_IDS].sort());

  for (const id of TARGET_IDS) {
    assert.equal(getRuntimeHint(id), RUNTIME_HINTS[id], id);
  }
  assert.equal(getRuntimeHint('custom'), null);
  assert.equal(getRuntimeHint('not-a-target'), null);
  assert.equal(getRuntimeHint(undefined), null);
});

test('every hint is a non-empty summary, 3–6 unique items and an optional short note', () => {
  for (const id of TARGET_IDS) {
    const hint = RUNTIME_HINTS[id];
    assert.ok(hint && typeof hint === 'object' && !Array.isArray(hint), `${id}: hint must be an object`);

    assert.equal(typeof hint.summary, 'string', `${id}: summary must be a string`);
    assert.ok(hint.summary.trim().length > 0, `${id}: summary is empty`);
    assert.ok(hint.summary.length <= 100, `${id}: summary is longer than 100 chars, too long for <summary>`);

    assert.ok(Array.isArray(hint.items), `${id}: items must be an array`);
    assert.ok(hint.items.length >= 3 && hint.items.length <= 6, `${id}: expected 3–6 items`);

    const labels = new Set();
    for (const entry of hint.items) {
      assert.deepEqual(Object.keys(entry).sort(), ['label', 'value'], `${id}: item must be { label, value }`);
      assert.equal(typeof entry.label, 'string', `${id}: label must be a string`);
      assert.equal(typeof entry.value, 'string', `${id}: value must be a string`);
      assert.ok(entry.label.trim().length > 0, `${id}: empty label`);
      assert.ok(entry.value.trim().length > 0, `${id}: empty value`);
      assert.ok(!labels.has(entry.label), `${id}: duplicate label "${entry.label}"`);
      labels.add(entry.label);
      assert.ok(!/undefined|null/.test(entry.value), `${id}: placeholder in "${entry.label}"`);
    }

    for (const value of Object.values(hint)) {
      assert.notEqual(value, undefined, `${id}: undefined field in hint`);
    }
    assert.ok(!JSON.stringify(hint).includes('undefined'), `${id}: undefined leaked into hint`);

    if (hint.note !== undefined) {
      assert.equal(typeof hint.note, 'string', `${id}: note must be a string`);
      assert.ok(hint.note.trim().length > 0, `${id}: empty note`);
      assert.ok(hint.note.length <= 240, `${id}: note is longer than 240 chars`);
      const sentences = hint.note
        .split(/[.!?…]+(?=\s|$)/)
        .map((part) => part.trim())
        .filter(Boolean);
      assert.ok(sentences.length >= 1 && sentences.length <= 2, `${id}: note must be 1–2 sentences`);
    }
  }
});

test('FLUX hints keep the verified steps, guidance and NAG facts', () => {
  const flux1 = hintText('flux-1-dev');
  assert.match(flux1, /≈28 шагов/);
  assert.match(flux1, /guidance ≈3\.5/);
  assert.match(flux1, /NAG/);
  assert.match(item('flux-1-dev', 'Negative').value, /поля нет/);
  assert.match(item('flux-1-dev', 'Референсы').value, /только текст → изображение/);

  const flux2 = hintText('flux-2');
  assert.match(flux2, /4 шага/);
  assert.match(flux2, /guidance 1\.0 \(distilled\)/);
  assert.match(flux2, /NAG/);
  assert.match(item('flux-2', 'Negative').value, /поля нет/);
  assert.match(item('flux-2', 'Референсы').value, /create — 0; edit — 1–4/);

  const flux3 = hintText('flux-3-image-klein');
  assert.match(flux3, /16 шагов/);
  assert.match(flux3, /CFG off/);
  assert.match(flux3, /NAG/);
  assert.match(item('flux-3-image-klein', 'Negative').value, /поля нет/);
  assert.match(item('flux-3-image-klein', 'Референсы').value, /1–4/);
});

test('Qwen 2.1 Turbo keeps 8 steps, CFG 1.0, NAG and the prompt_extend caveat', () => {
  const qwen = hintText('qwen-image-2-1-turbo');
  assert.match(qwen, /8 шагов/);
  assert.match(qwen, /Guidance 1\.0 \(CFG off\)/);
  assert.match(qwen, /NAG/);
  assert.match(qwen, /prompt_extend/);
  assert.match(qwen, /отключайте для точного авторского текста/);
  assert.match(item('qwen-image-2-1-turbo', 'Референсы').value, /1–4/);
  assert.match(item('qwen-image-2-1-turbo', 'Референсы').value, /1–10/);
  assert.match(item('qwen-image-2-1-turbo', 'Референсы').value, /image 1/);
});

test('Z-Image keeps 8 steps, CFG-free and the 800-character API limit', () => {
  const zImage = hintText('z-image');
  assert.match(zImage, /8 шагов/);
  assert.match(zImage, /CFG-free/);
  assert.match(zImage, /800 символов/);
  assert.match(item('z-image', 'Negative').value, /поля нет/);
  assert.match(item('z-image', 'Режимы').value, /Z-Image-Edit не выпущен/);
});

test('Krea 2, Boogu and ERNIE keep their verified sampling facts', () => {
  const krea = hintText('krea-2');
  assert.match(krea, /Turbo ≈8 шагов/);
  assert.match(krea, /CFG off/);
  assert.match(krea, /CFG 1\.0 в ComfyUI/);
  assert.match(krea, /CFG 3–4/);
  assert.match(krea, /community Krea2Edit/);
  assert.match(krea, /NAG/);
  assert.match(item('krea-2', 'Референсы').value, /1–2/);

  const boogu = hintText('boogu-turbo');
  assert.match(boogu, /4 шага/);
  assert.match(boogu, /CFG 1\.0/);
  assert.match(item('boogu-turbo', 'Negative').value, /поля нет/);
  assert.match(item('boogu-turbo', 'Референсы').value, /create — 0; Edit-Turbo — ровно 1 исходное изображение/);

  const ernie = hintText('ernie-image-turbo');
  assert.match(ernie, /8 шагов/);
  assert.match(ernie, /guidance 1\.0/);
  assert.match(item('ernie-image-turbo', 'Negative').value, /поля нет/);
  assert.match(item('ernie-image-turbo', 'Режимы').value, /только текст → изображение/);
});

test('MOSS-Image keeps ≥50 steps, CFG 3.0, shift 5.0 and the official negative base', () => {
  const moss = hintText('moss-image');
  assert.match(moss, /≥50 шагов/);
  assert.match(moss, /CFG 3\.0/);
  assert.match(moss, /3–6/);
  assert.match(moss, /shift 5\.0/);
  assert.match(item('moss-image', 'Negative').value, /поддерживается/);
  assert.match(
    item('moss-image', 'Negative').value,
    /nsfw, worst quality, bad anatomy, watermark, jpeg artifact/,
  );
  assert.match(item('moss-image', 'Сэмплер и размер').value, /Euler/);
  assert.match(item('moss-image', 'Сэмплер и размер').value, /SLG \(слой 22\)/);
});

test('MiniMax H3 Image keeps 6 steps, guidance 1.0, 16 references and the prompt limits', () => {
  const h3Image = hintText('minimax-h3-image');
  assert.match(h3Image, /6 шагов/);
  assert.match(h3Image, /guidance 1\.0/);
  assert.match(h3Image, /до 16/);
  assert.match(h3Image, /1–4/);
  assert.match(h3Image, /32 000 символов/);
  assert.match(h3Image, /4 096 токенов/);
  assert.match(h3Image, /NAG/);
  assert.match(item('minimax-h3-image', 'Negative').value, /не поддерживается/);
  assert.match(item('minimax-h3-image', 'Negative').value, /negative_prompt отклоняется/);
});

test('Ideogram 4.6 keeps the JSON caption, the V4_6_TURBO_12 preset and no negative field', () => {
  const ideogram = hintText('ideogram-4-6');
  assert.match(ideogram, /JSON caption/);
  assert.match(ideogram, /instruction_caption/);
  assert.match(ideogram, /V4_6_TURBO_12/);
  assert.match(ideogram, /num_steps/);
  assert.match(ideogram, /NAG/);
  assert.match(ideogram, /caption_verifier/);
  assert.match(item('ideogram-4-6', 'Negative').value, /поля нет/);
  assert.match(item('ideogram-4-6', 'Настройки').value, /aspect_ratio и target_canvas/);
});

test('LTX-2.5 keeps 6/8/10 seconds, NAG as a runtime setting and no negative field', () => {
  const ltx = hintText('ltx-2-5');
  assert.match(ltx, /6, 8 или 10 с/);
  assert.match(ltx, /NAG/);
  assert.match(item('ltx-2-5', 'Negative').value, /поля нет/);
  assert.match(item('ltx-2-5', 'Референсы').value, /I2V — 1 стартовый кадр; T2V — 0/);
});

test('Wan 3.0 keeps 2–30 seconds, native audio, image-only app refs and the inline negative list', () => {
  const wan = hintText('wan-3');
  assert.match(wan, /2–30 с/);
  assert.match(wan, /30 fps/);
  assert.match(wan, /audio: true/);
  assert.match(wan, /до 10 reference-изображений/);
  assert.match(wan, /приложение — только изображения, до 4/);
  assert.match(wan, /20 000 символов/);
  assert.match(wan, /Negative prompt list/);
  assert.match(wan, /prompt_extend/);
  assert.match(item('wan-3', 'Negative').value, /отдельного negative-поля нет/);
  assert.match(item('wan-3', 'Формат').value, /adaptive/);
});

test('MiniMax H3 video keeps 4–15 s, app image-only refs and the official Ref2VA limits', () => {
  const h3 = hintText('minimax-h3');
  assert.match(h3, /4–15 с/);
  assert.match(h3, /шаг 1 с/);
  assert.match(h3, /до 4/);
  assert.match(h3, /Ref2VA/);
  assert.match(h3, /до 9 изображений, 3 видео и 3 аудио/);
  assert.match(h3, /не более 12 файлов/);
  assert.match(item('minimax-h3', 'Negative').value, /поля нет/);
  assert.match(RUNTIME_HINTS['minimax-h3'].note, /NAG.*не заявлен/);
});

test('Veo 3.1 keeps 4/6/8 s, three references and host-dependent negative', () => {
  const veo = hintText('veo-3.1');
  assert.match(veo, /4, 6 или 8 с/);
  assert.match(veo, /до 3 изображений/);
  assert.match(veo, /reference-режим рассчитан на 8 с/);
  assert.match(veo, /Vertex — поле negativePrompt/);
  assert.match(veo, /Gemini API — без отдельного поля/);
  assert.match(item('veo-3.1', 'Режимы').value, /референсы \(до 3\)/);
});

test('Sora 2 keeps 4/8/12/16/20 s and does not invent negative or character references', () => {
  const sora = hintText('sora-2');
  assert.match(sora, /4, 8, 12, 16 или 20 с/);
  assert.match(sora, /character references \(Characters API\) в профиле не выведены/);
  assert.match(item('sora-2', 'Negative').value, /поля нет/);
});

test('Kling 2.5 keeps 5/10 s and explains where the API negative lives', () => {
  const kling = hintText('kling-2.5');
  assert.match(kling, /5 или 10 с/);
  assert.match(item('kling-2.5', 'Negative').value, /встраиваются в prompt/);
  assert.match(item('kling-2.5', 'Negative').value, /только для хостов/);
  assert.match(item('kling-2.5', 'Референсы').value, /мультиреференс не поддерживается/);
});

test('Runway Gen-4 is image-to-video only, silent and without negative', () => {
  const runway = hintText('runway-gen-4');
  assert.match(runway, /5 или 10 с/);
  assert.match(runway, /только Image→Video/);
  assert.match(item('runway-gen-4', 'Вход').value, /обязательное входное изображение/);
  assert.match(item('runway-gen-4', 'Вход').value, /text-to-video и мультиреференс не поддерживаются/);
  assert.match(item('runway-gen-4', 'Звук').value, /без звука, музыки и диалогов/);
  assert.match(item('runway-gen-4', 'Negative').value, /поля нет/);
});

test('Seedance keeps 5/10 s, four references and an unfixed version', () => {
  const seedance = hintText('seedance');
  assert.match(seedance, /5 или 10 с в приложении/);
  assert.match(seedance, /до 4/);
  assert.match(item('seedance', 'Версия').value, /не зафиксирована/);
  assert.match(seedance, /Seedance 2\.0/);
  assert.match(item('seedance', 'Negative').value, /поля нет/);
});

test('positive-only profiles never claim that negative is supported', () => {
  // Veo, Kling, SDXL и MOSS-Image сюда не входят: у них negative подтверждён.
  const positiveOnly = [
    'minimax-h3',
    'sora-2',
    'runway-gen-4',
    'seedance',
    'ltx-2-5',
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
    'midjourney',
    'gpt-image',
    'nano-banana',
    'seedream',
    'universal-image',
  ];
  for (const id of positiveOnly) {
    const text = hintText(id);
    assert.match(
      text,
      /(negative\s*нет|negative-поля нет|поля нет|не поддерживается|поля не нужно)/i,
      `${id}: must state that there is no negative field or that it is unsupported`,
    );
    assert.doesNotMatch(text, /negative\s+(есть|поддерживается)/i, `${id}: must not claim negative support`);
  }
  // Universal-video зависит от модели — отрицание не утверждается.
  assert.match(item('universal-video', 'Negative').value, /зависит от выбранной модели/);
});

test('NAG is mentioned only for profiles where it is confirmed', () => {
  for (const id of TARGET_IDS) {
    const mentionsNag = /NAG/.test(hintText(id));
    const expected = NAG_CONFIRMED_IDS.includes(id) || NAG_EXPLICITLY_UNCONFIRMED_IDS.includes(id);
    assert.equal(mentionsNag, expected, `${id}: unexpected NAG mention`);
  }
  // Там, где NAG подтверждён, он должен быть описан как отдельная настройка, а не negative-поле.
  for (const id of NAG_CONFIRMED_IDS) {
    assert.match(hintText(id), /NAG/, `${id}: missing NAG note`);
  }
});

test('legacy image profiles stay honest about runtime-dependent steps and CFG', () => {
  const midjourney = hintText('midjourney');
  assert.match(midjourney, /--ar/);
  assert.match(midjourney, /--no/);
  assert.match(midjourney, /не фиксируется/);
  assert.match(item('midjourney', 'Negative').value, /отдельного поля нет/);
  assert.match(item('midjourney', 'Шаги/CFG').value, /зависят от версии и рантайма/);
  assert.match(item('midjourney', 'Референсы').value, /до 4/);

  const sdxl = hintText('stable-diffusion-xl');
  assert.match(item('stable-diffusion-xl', 'Negative').value, /^есть/);
  assert.match(item('stable-diffusion-xl', 'Шаги/CFG').value, /зависят от чекпоинта/);
  assert.match(sdxl, /PROMPT:/);
  assert.match(sdxl, /NEGATIVE PROMPT:/);
  assert.match(sdxl, /forceEnglish/);

  for (const id of ['gpt-image', 'nano-banana', 'seedream']) {
    assert.match(item(id, 'Шаги/CFG').value, /зависят от версии и рантайма/, id);
    assert.match(hintText(id), /Legacy-профиль не обновлён в 1\.4\.0/, id);
  }
  assert.match(item('gpt-image', 'Negative').value, /отдельного поля нет/);
  assert.match(item('nano-banana', 'Negative').value, /отдельного поля нет/);
  assert.match(item('seedream', 'Negative').value, /поля нет/);
  assert.match(item('seedream', 'Версия').value, /4\.0–5\.5/);
});

test('universal profiles defer limits and negative to the chosen model', () => {
  for (const id of ['universal-video', 'universal-image']) {
    const text = hintText(id);
    assert.match(text, /до 4/, `${id}: reference limit`);
    assert.match(item(id, 'Negative').value, /зависит от (выбранной )?модели/, `${id}: negative must be runtime-dependent`);
    assert.match(
      item(id, 'Шаги/CFG').value,
      /завис[а-яё]* от (выбранной )?модели/i,
      `${id}: steps/CFG must be runtime-dependent`,
    );
  }
});
