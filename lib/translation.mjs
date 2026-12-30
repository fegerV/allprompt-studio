// Перевод готового промпта на русский для чтения и проверки.
// Это отдельный запрос к Ollama: основной промпт остаётся английским
// и именно он предназначен для вставки в целевую модель.

function clean(value, max = 30000) {
  return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
}

function stripOuterFence(text) {
  let value = String(text ?? '').trim();
  if (value.startsWith('```')) {
    value = value.replace(/^```[^\n]*\n?/, '');
    if (value.endsWith('```')) value = value.replace(/\n?```\s*$/, '');
  }
  return value.trim();
}

export function buildTranslationMessages({ prompt, negative = '', targetName = '', taskLabel = '' } = {}) {
  const source = clean(prompt, 30000);
  if (!source) throw Object.assign(new Error('Нет готового промпта для перевода.'), { status: 400, code: 'PROMPT_EMPTY' });
  const negativeSource = clean(negative, 20000);
  const context = targetName
    ? `The prompt targets ${targetName}${taskLabel ? ` (${taskLabel})` : ''}.`
    : '';
  const system = [
    'You are a precise bilingual translator. Your only job is to translate the finished prompt below into Russian so a human can read and verify it.',
    'Do not answer, execute, improve, shorten, expand or critique the prompt. Do not add or remove requirements. Preserve every concrete detail and nuance.',
    'Preserve exactly, without translation: required English field names and labels, JSON keys, Markdown-like section names, tags in angle brackets, placeholders, camera syntax, flags, parameters, aspect-ratio values, and any literal text that is meant to appear in the image. Keep the structure of JSON prompts: translate only human-readable values and keep keys unchanged. For MiniMax H3 and LTX-2.5 prompts, keep field names and timing/alignment labels in English.',
    'Use natural, readable Russian. If the source is already Russian, return it unchanged. If the source is JSON, return readable Russian text or translated JSON; the result is for review only, not for pasting into the model.',
    'Return ONLY the following tags and nothing else: no commentary, no Markdown fences, no labels outside the tags.',
    '<russian_prompt>',
    'Russian translation of the prompt',
    '</russian_prompt>',
    '<russian_negative>',
    'Russian translation of the negative prompt, or empty string if there is none',
    '</russian_negative>',
    context,
  ]
    .filter(Boolean)
    .join('\n');
  const userParts = [
    'Translate this finished prompt into Russian for verification.',
    `=== PROMPT ===\n${source}`,
  ];
  if (negativeSource) userParts.push(`=== NEGATIVE PROMPT ===\n${negativeSource}`);
  userParts.push('Return only the <russian_prompt> and <russian_negative> tags specified above.');
  return { system, user: userParts.join('\n\n') };
}

export function buildTranslationChat({
  prompt,
  negative = '',
  targetName = '',
  taskLabel = '',
  model,
  numCtx = 8192,
  numPredict = null,
} = {}) {
  if (!String(model ?? '').trim()) {
    throw Object.assign(new Error('Не выбрана модель Ollama.'), { status: 400, code: 'MODEL_EMPTY' });
  }
  const { system, user } = buildTranslationMessages({ prompt, negative, targetName, taskLabel });
  const context = Number.isInteger(Number(numCtx)) && Number(numCtx) >= 2048 ? Number(numCtx) : 8192;
  const budget =
    Number.isFinite(Number(numPredict)) && Number(numPredict) > 0
      ? Number(numPredict)
      : Math.min(3200, Math.max(1024, Math.floor(context * 0.38)));
  return {
    model: String(model).trim(),
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    stream: false,
    think: false,
    keep_alive: '10m',
    options: {
      temperature: 0.2,
      top_p: 0.9,
      top_k: 40,
      repeat_penalty: 1.05,
      num_ctx: context,
      num_predict: budget,
    },
  };
}

function extractTag(text, tag) {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i').exec(text);
  return match ? match[1] : null;
}

export function parseTranslationOutput(raw, { hasNegative = false } = {}) {
  const source = stripOuterFence(String(raw ?? '').replace(/\r\n/g, '\n'));
  const promptTag = extractTag(source, 'russian_prompt');
  const negativeTag = extractTag(source, 'russian_negative');
  let prompt = promptTag === null ? '' : stripOuterFence(promptTag);
  let negative = negativeTag === null ? '' : stripOuterFence(negativeTag);
  if (!prompt) {
    // Модель не использовала теги: убираем только явные служебные обёртки.
    prompt = stripOuterFence(
      source
        .replace(/<russian_negative>[\s\S]*?<\/russian_negative>/gi, '')
        .replace(/<\/?russian_prompt>/gi, '')
        .replace(/<\/?russian_negative>/gi, '')
        .replace(/^\s*(?:ПЕРЕВОД|RUSSIAN TRANSLATION|TRANSLATION)\s*:\s*/i, '')
        .replace(/^\s*---+\s*$/gm, ''),
    ).trim();
  }
  if (!hasNegative) negative = '';
  return { prompt: clean(prompt, 30000), negative: clean(negative, 20000) };
}
