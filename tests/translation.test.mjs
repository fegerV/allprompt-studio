import test from 'node:test';
import assert from 'node:assert/strict';

import { buildTranslationChat, buildTranslationMessages, parseTranslationOutput } from '../lib/translation.mjs';

test('translation request keeps the source prompt and target field names', () => {
  const chat = buildTranslationChat({
    prompt: 'integrated_multimodal_description: [Shot 1] A baker opens the shutters.',
    negative: 'blurry, text',
    targetName: 'MiniMax H3',
    taskLabel: 'Текст → видео',
    model: 'gemma4:12b',
  });
  assert.equal(chat.model, 'gemma4:12b');
  assert.equal(chat.stream, false);
  assert.equal(chat.think, false);
  assert.equal(chat.messages[0].role, 'system');
  assert.match(chat.messages[0].content, /Preserve exactly/);
  assert.match(chat.messages[0].content, /MiniMax H3/);
  assert.match(chat.messages[1].content, /integrated_multimodal_description/);
  assert.match(chat.messages[1].content, /blurry, text/);
  assert.match(chat.messages[0].content, /<russian_prompt>/);
  assert.ok(chat.options.num_predict >= 1024);
});

test('translation messages handle a prompt without a negative section', () => {
  const messages = buildTranslationMessages({ prompt: 'A cat on a windowsill.', targetName: 'Krea 2' });
  assert.match(messages.user, /A cat on a windowsill\./);
  assert.doesNotMatch(messages.user, /NEGATIVE PROMPT/);
  assert.match(messages.system, /negative prompt, or empty string/);
});

test('translation parser extracts both tagged parts', () => {
  const raw = [
    'Here is the translation:',
    '<russian_prompt>',
    'integrated_multimodal_description: [Shot 1] Пекарь открывает ставни.',
    '</russian_prompt>',
    '<russian_negative>',
    'размыто, текст',
    '</russian_negative>',
  ].join('\n');
  assert.deepEqual(parseTranslationOutput(raw, { hasNegative: true }), {
    prompt: 'integrated_multimodal_description: [Shot 1] Пекарь открывает ставни.',
    negative: 'размыто, текст',
  });
});

test('translation parser clears negative when the source has none', () => {
  const raw = '<russian_prompt>Кот на подоконнике.</russian_prompt><russian_negative>нет</russian_negative>';
  assert.deepEqual(parseTranslationOutput(raw, { hasNegative: false }), {
    prompt: 'Кот на подоконнике.',
    negative: '',
  });
});

test('translation parser falls back to the whole response when tags are missing', () => {
  const raw = '```\nПЕРЕВОД: Кот на подоконнике.\n```';
  assert.deepEqual(parseTranslationOutput(raw, { hasNegative: false }), {
    prompt: 'Кот на подоконнике.',
    negative: '',
  });
});

test('translation request refuses an empty prompt', () => {
  assert.throws(() => buildTranslationChat({ prompt: '   ', model: 'gemma4:12b' }), /Нет готового промпта/);
});
