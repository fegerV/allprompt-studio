import test from 'node:test';
import assert from 'node:assert/strict';

import { promptModelLabel } from '../public/model-label.js';

test('Gemma 4 keeps its friendly name regardless of the Gemma 4 tag', () => {
  assert.equal(promptModelLabel('gemma4:12b'), 'Gemma 4');
  assert.equal(promptModelLabel('gemma4:27b'), 'Gemma 4');
  assert.equal(promptModelLabel('Gemma4:latest'), 'Gemma 4');
});

test('another selected model is shown by its real name', () => {
  assert.equal(promptModelLabel('qwen3:8b'), 'qwen3:8b');
  assert.equal(promptModelLabel('gemma3:12b'), 'gemma3:12b');
  assert.equal(promptModelLabel('mistral-nemo:12b'), 'mistral-nemo:12b');
});

test('empty model name falls back to a neutral label', () => {
  assert.equal(promptModelLabel(''), 'Модель');
  assert.equal(promptModelLabel(null), 'Модель');
  assert.equal(promptModelLabel('   '), 'Модель');
});
