// AllPrompt Studio — проверка готового промпта под выбранную модель.
// Модуль браузерный и не обращается к серверу: только переданные target/task
// и текст. Проверки рекомендательные, кроме явных ошибок формата.

const LENGTH_RULES = {
  'minimax-h3-image': { create: { min: 150, max: 350 } },
  'flux-3-image-klein': { create: { min: 70, max: 180 }, edit: { min: 40, max: 140 } },
  'flux-1-dev': { create: { min: 30, max: 80 } },
  'flux-2': { create: { min: 40, max: 70 } },
  'qwen-image-2-1-turbo': { create: { min: 380, max: 500 } },
  'z-image': { create: { min: 80, max: 130 } },
  'krea-2': { create: { min: 35, max: null } },
  'boogu-turbo': { create: { min: 60, max: 180 }, edit: { min: 20, max: 100 } },
  'ltx-2-5': { 'first-frame': { min: 150, max: 220 }, 'text-to-video': { min: 150, max: 220 } },
  midjourney: { create: { min: 35, max: 90 }, edit: { min: 35, max: 90 } },
  seedream: { create: { min: 40, max: 120 } },
  'stable-diffusion-xl': { create: { min: 40, max: 90 }, edit: { min: 40, max: 90 } },
};

const CHAR_LIMITS = {
  'z-image': { limit: 800, label: 'Alibaba Model Studio' },
  'minimax-h3-image': { limit: 32000, label: 'MiniMax API' },
  'wan-3': { limit: 20000, label: 'Wan 3.0 API' },
};

const MOSS_BASELINE = ['nsfw', 'worst quality', 'bad anatomy', 'watermark', 'jpeg artifact'];
const MOSS_BASELINE_TEXT = MOSS_BASELINE.join(', ');

const H3_BASE_FIELDS = ['integrated_multimodal_description', 'overall_soundscape', 'non_diegetic_music'];
const H3_REFERENCE_FIELDS = [
  'subject_definitions',
  'summary',
  'retention_analysis',
  'detailed_description',
  'overall_soundscape',
  'non_diegetic_music',
];

const IDEOGRAM_CREATE_KEYS = ['high_level_description', 'style_description', 'compositional_deconstruction'];
const IDEOGRAM_EDIT_FIELDS = [
  'high_level_instruction',
  'content_change_instructions',
  'content_that_stay_the_same',
  'style_change_instructions',
  'style_that_stay_the_same',
];

const NEGATIVE_SECTION_RE = /(?:^|\n)[ \t]*(?:NEGATIVE(?:[ \t]+PROMPT)?(?:[ \t]+LIST)?|AVOID)[ \t]*:/i;
const INLINE_NEGATIVE_RE = /(?:^|\n)[ \t]*Negative prompt list[ \t]*:/i;

const REFERENCE_LABEL_PATTERNS = [
  /<image\s*(\d{1,2})>/gi,
  /\bimage\s+(\d{1,2})\b/gi,
  /<picture\s*(\d{1,2})>/gi,
  /\bpicture\s+(\d{1,2})\b/gi,
  /\breference\s+image\s+(\d{1,2})\b/gi,
  /\breference\s+(\d{1,2})\b/gi,
];

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value) {
  return String(value ?? '').replace(/\r\n/g, '\n');
}

function countWords(text) {
  const clean = cleanText(text).trim();
  return clean ? clean.split(/\s+/u).filter(Boolean).length : 0;
}

function countCjk(text) {
  return (cleanText(text).match(/[\u3400-\u9fff]/g) || []).length;
}

function formatNumber(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function pluralRu(count, forms) {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last === 1) return forms[0];
  if (last >= 2 && last <= 4) return forms[1];
  return forms[2];
}

function buildSummary(errors, warnings) {
  const parts = [];
  if (errors > 0) parts.push(`${errors} ${pluralRu(errors, ['ошибка', 'ошибки', 'ошибок'])}`);
  if (warnings > 0) parts.push(`${warnings} ${pluralRu(warnings, ['замечание', 'замечания', 'замечаний'])}`);
  return parts.length ? parts.join(' · ') : 'Проверка пройдена';
}

function finish(checks) {
  const errors = checks.filter((check) => check.level === 'error').length;
  const warnings = checks.filter((check) => check.level === 'warn').length;
  return {
    status: errors > 0 ? 'error' : warnings > 0 ? 'warn' : 'ok',
    summary: buildSummary(errors, warnings),
    checks,
    warnings,
    errors,
  };
}

function addCheck(checks, level, id, title, detail) {
  checks.push({ id, level, title, detail });
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripQuotedText(text) {
  return cleanText(text)
    .replace(/<d>[\s\S]*?<\/d>/gi, ' ')
    .replace(/"(?:[^"\\]|\\.)*"/g, ' ')
    .replace(/«[^»]*»/g, ' ')
    .replace(/“[^”]*”/g, ' ');
}

function hasSignificantCyrillic(prompt) {
  const outsideQuotes = stripQuotedText(prompt);
  const cyrillic = (outsideQuotes.match(/[А-Яа-яЁё]/g) || []).length;
  const letters = (outsideQuotes.match(/[A-Za-zА-Яа-яЁё]/g) || []).length;
  return cyrillic >= 20 && cyrillic / Math.max(1, letters) >= 0.2;
}

function sectionText(prompt, field) {
  const pattern = new RegExp(
    `(?:^|\\n)[ \\t]*${escapeRegExp(field)}[ \\t]*:[ \\t]*([\\s\\S]*?)(?=\\n[ \\t]*(?:[a-z][a-z0-9_]*)[ \\t]*:|$)`,
    'i',
  );
  const match = pattern.exec(cleanText(prompt));
  return match ? match[1].trim() : '';
}

function lengthRuleFor(targetId, taskId) {
  return LENGTH_RULES[targetId]?.[taskId] || null;
}

function formatRuleRange(rule) {
  if (rule.min != null && rule.max != null) return `${rule.min}–${rule.max} слов`;
  if (rule.min != null) return `от ${rule.min} слов`;
  return `до ${rule.max} слов`;
}

function addLengthChecks(checks, target, task, prompt) {
  if (target.id === 'ernie-image-turbo' && task.id === 'create') {
    const cjk = countCjk(prompt);
    if (cjk >= 30) {
      const title = 'Длина промпта';
      if (cjk >= 400 && cjk <= 800) {
        addCheck(
          checks,
          'ok',
          'length',
          title,
          `Для ERNIE Image Turbo на китайском ориентир — 400–800 иероглифов; сейчас ${cjk}.`,
        );
      } else {
        addCheck(
          checks,
          'warn',
          'length',
          title,
          `Ориентир для ERNIE Image Turbo на китайском — 400–800 иероглифов, сейчас ${cjk}. Это рекомендация, а не жёсткий лимит.`,
        );
      }
      return;
    }
    const words = countWords(prompt);
    addWordRangeCheck(checks, 'ERNIE Image Turbo', words, { min: 180, max: 320 });
    return;
  }

  if (target.id === 'minimax-h3' && task.id === 'reference') {
    const description = sectionText(prompt, 'detailed_description');
    if (!description) return;
    const words = countWords(description);
    addWordRangeCheck(checks, 'H3 reference (detailed_description)', words, { min: 350, max: 500 });
    return;
  }

  const rule = lengthRuleFor(target.id, task.id);
  if (!rule) return;
  const words = countWords(prompt);
  addWordRangeCheck(checks, target.name || target.id, words, rule);
}

function addWordRangeCheck(checks, label, words, rule) {
  const range = formatRuleRange(rule);
  const inRange = (rule.min == null || words >= rule.min) && (rule.max == null || words <= rule.max);
  const detail =
    rule.max == null
      ? `Ориентир для ${label}: ${range}; сейчас ${words}. Длиннее можно, если сцене нужны детали.`
      : `Ориентир для ${label}: ${range}; сейчас ${words}. Это рекомендация, а не жёсткий лимит.`;
  addCheck(checks, inRange ? 'ok' : 'warn', 'length', 'Длина промпта', detail);
}

function addCharLimitCheck(checks, target, prompt) {
  const limit = CHAR_LIMITS[target.id];
  if (!limit) return;
  const length = prompt.length;
  if (length > limit.limit) {
    addCheck(
      checks,
      'warn',
      'char-limit',
      'Лимит API превышен',
      `${limit.label} принимает до ${formatNumber(limit.limit)} символов; сейчас ${formatNumber(length)}. Локальный запуск может принять длинный текст, но API обрежет или отклонит его.`,
    );
  } else {
    addCheck(
      checks,
      'ok',
      'char-limit',
      'Лимит API соблюдён',
      `${formatNumber(length)} из ${formatNumber(limit.limit)} символов (${limit.label}).`,
    );
  }
}

function addLanguageCheck(checks, target, prompt) {
  if (!target.forceEnglish) return;
  if (hasSignificantCyrillic(prompt)) {
    addCheck(
      checks,
      'warn',
      'language',
      'Язык промпта',
      'Эта цель ожидает английский текст. Вне кавычек и реплик найдено много кириллицы — переведите описание или создайте промпт заново.',
    );
  } else {
    addCheck(
      checks,
      'ok',
      'language',
      'Язык промпта',
      'Текст на английском; кириллица вне кавычек и реплик не найдена.',
    );
  }
}

function addNegativeChecks(checks, target, prompt, negative) {
  const hasNegative = Boolean(negative.trim());
  const supportsNegative = Boolean(target.supportsNegative);
  const inlineNegative = Boolean(target.inlineNegative);
  const hasNegativeSection = NEGATIVE_SECTION_RE.test(prompt) && !inlineNegative;

  if (inlineNegative) {
    if (hasNegative) {
      addCheck(
        checks,
        'warn',
        'negative-separate',
        'Отдельное поле negative не поддерживается',
        'Wan 3.0 принимает список исключений только внутри основного промпта. Перенесите его в строку «Negative prompt list: …» или очистите отдельное поле.',
      );
    }
    const hasInline = INLINE_NEGATIVE_RE.test(prompt);
    addCheck(
      checks,
      'ok',
      'inline-negative',
      'Список исключений в промпте',
      hasInline
        ? 'Найден Negative prompt list внутри промпта — так Wan 3.0 и принимает ограничения.'
        : 'Отдельного negative-поля у Wan 3.0 нет. Если нужны исключения, допишите в конец промпта строку «Negative prompt list: …»; это необязательно.',
    );
    return;
  }

  if (!supportsNegative) {
    if (hasNegative) {
      addCheck(
        checks,
        'warn',
        'negative-unsupported',
        'Negative prompt не поддерживается',
        'Эта цель не принимает отдельный negative prompt. Уберите текст из поля negative или сформулируйте ограничения позитивно в основном описании.',
      );
    }
    if (hasNegativeSection) {
      addCheck(
        checks,
        'warn',
        'negative-section',
        'Negative-секция в основном промпте',
        'Модель не принимает отдельный negative, а профиль просит формулировать ограничения позитивно. Уберите секцию NEGATIVE/AVOID из основного текста.',
      );
    }
    if (!hasNegative && !hasNegativeSection) {
      const detail =
        target.id === 'midjourney'
          ? 'Отдельного поля нет; исключения передаются в конце промпта флагом --no. Остальные ограничения формулируйте позитивно.'
          : 'Профиль positive-only: ограничения формулируйте в основном описании, без секции NEGATIVE.';
      addCheck(checks, 'ok', 'negative', 'Negative prompt не предусмотрен', detail);
    }
    return;
  }

  // Цели с отдельным negative-полем: MOSS-Image, SDXL, Veo, Kling.
  if (hasNegativeSection) {
    addCheck(
      checks,
      'warn',
      'negative-section',
      'Negative-секция в основном промпте',
      'Для этой цели предусмотрено отдельное поле negative. Уберите секцию NEGATIVE из основного текста, чтобы не дублировать ограничения.',
    );
  }

  if (!hasNegative) {
    if (target.id === 'moss-image') {
      addCheck(
        checks,
        'warn',
        'negative',
        'Negative prompt пуст',
        `Добавьте официальную базу: ${MOSS_BASELINE_TEXT} — и только конкретные дефекты этой сцены.`,
      );
    } else if (target.id === 'stable-diffusion-xl') {
      addCheck(
        checks,
        'warn',
        'negative',
        'Negative prompt пуст',
        'Для SDXL профиль ожидает сжатый список артефактов и лишнего — ориентир 10–30 пунктов, без противоречий позитиву.',
      );
    } else {
      addCheck(
        checks,
        'ok',
        'negative',
        'Negative prompt необязателен',
        target.id === 'kling-2.5'
          ? 'Поле пустое — это допустимо. В bare Kling API negative встраивается в prompt; отдельное поле нужно только хостам, которые его поддерживают.'
          : 'Поле пустое — это допустимо. В Gemini API без negative-параметра перенесите ограничения в позитивный текст; в Vertex поле negativePrompt доступно отдельно.',
      );
    }
    return;
  }

  if (target.id === 'moss-image') {
    const normalized = negative.toLowerCase().replace(/\s+/g, ' ');
    const missing = MOSS_BASELINE.filter((term) => !normalized.includes(term));
    if (missing.length) {
      addCheck(
        checks,
        'warn',
        'negative-baseline',
        'В negative не хватает официальной базы',
        `Добавьте недостающие термины: ${missing.join(', ')}. Полная база: ${MOSS_BASELINE_TEXT}.`,
      );
    } else {
      addCheck(
        checks,
        'ok',
        'negative-baseline',
        'Официальная база negative на месте',
        `${MOSS_BASELINE_TEXT}. Можно добавлять только конкретные дефекты этой сцены.`,
      );
    }
  } else if (target.id === 'stable-diffusion-xl') {
    addCheck(
      checks,
      'ok',
      'negative',
      'Negative prompt заполнен',
      'Для SDXL negative должен быть коротким списком артефактов и лишнего, без противоречий позитиву.',
    );
  } else if (target.id === 'kling-2.5') {
    addCheck(
      checks,
      'ok',
      'negative',
      'Negative prompt заполнен',
      'Для хостов с отдельным полем список готов. В bare Kling API перенесите эти формулировки в prompt.',
    );
  } else {
    addCheck(
      checks,
      'ok',
      'negative',
      'Negative prompt заполнен',
      'Для Vertex передайте список как negativePrompt. В Gemini API без отдельного параметра перенесите ограничения в позитивный текст.',
    );
  }
}

function addReferenceChecks(checks, task, referenceCount) {
  const min = Math.max(0, Number(task?.minImages) || 0);
  const max = Math.max(0, Number(task?.maxImages) || 0);

  if (max === 0) {
    if (referenceCount > 0) {
      addCheck(
        checks,
        'error',
        'references',
        'Лишние референсы',
        `В этом режиме референсы не используются, но прикреплено ${referenceCount}. Удалите их перед использованием промпта.`,
      );
    }
    return;
  }

  if (referenceCount < min) {
    addCheck(
      checks,
      'warn',
      'references',
      'Не хватает референсов',
      `Для режима нужно минимум ${min} ${pluralRu(min, ['изображение', 'изображения', 'изображений'])}, прикреплено ${referenceCount}. Без них модель не сможет выполнить задачу.`,
    );
  } else if (referenceCount > max) {
    addCheck(
      checks,
      'error',
      'references',
      'Слишком много референсов',
      `Для режима допустимо не больше ${max} ${pluralRu(max, ['изображения', 'изображений', 'изображений'])}, прикреплено ${referenceCount}. Удалите лишние.`,
    );
  } else {
    const requiredText = min > 0 ? `минимум ${min}, максимум ${max}` : `необязательно, до ${max}`;
    addCheck(
      checks,
      'ok',
      'references',
      'Референсы',
      `Прикреплено ${referenceCount}; для режима — ${requiredText}.`,
    );
  }
}

function referenceLabelsInPrompt(prompt) {
  const indexes = [];
  for (const pattern of REFERENCE_LABEL_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(prompt)) !== null) {
      const index = Number(match[1]);
      if (Number.isFinite(index) && index > 0) indexes.push(index);
    }
  }
  return indexes;
}

function addReferenceLabelChecks(checks, task, prompt, referenceCount) {
  const maxImages = Math.max(0, Number(task?.maxImages) || 0);
  if (maxImages === 0 && referenceCount === 0) return;

  const indexes = referenceLabelsInPrompt(prompt);
  const maxReferenced = indexes.length ? Math.max(...indexes) : 0;
  const taskId = task?.id || '';
  const numberedContext = taskId === 'edit' || taskId === 'reference';

  if (maxReferenced > 0 && referenceCount === 0) {
    addCheck(
      checks,
      'warn',
      'reference-labels',
      'В промпте есть ссылки на изображения',
      `Промпт ссылается на изображение ${maxReferenced}, но референсы не прикреплены. Прикрепите изображения или уберите ссылки.`,
    );
    return;
  }

  if (maxReferenced > referenceCount) {
    addCheck(
      checks,
      'warn',
      'reference-labels',
      'Ссылка на отсутствующий референс',
      `Промпт ссылается на изображение ${maxReferenced}, а прикреплено ${referenceCount}. Проверьте номера референсов.`,
    );
    return;
  }

  if (referenceCount >= 2 && numberedContext && indexes.length === 0) {
    addCheck(
      checks,
      'warn',
      'reference-labels',
      'В промпте не указаны номера референсов',
      `Прикреплено ${referenceCount} изображения. Укажите роль каждого через Image 1 / Image 2 или Picture 1 / Picture 2 — иначе модель может перепутать источники.`,
    );
    return;
  }

  if (maxReferenced > 0) {
    addCheck(
      checks,
      'ok',
      'reference-labels',
      'Ссылки на референсы',
      `В промпте используются номера до ${maxReferenced}; прикреплено ${referenceCount}.`,
    );
  }
}

function maskTimecodes(text) {
  return text
    .replace(/\bAt\s+\d{1,2}:\d{2}(?:\.\d+)?/gi, ' ')
    .replace(/[\(\[]\s*\d{1,2}:\d{2}(?:\.\d+)?\s*[-–—]\s*\d{1,2}:\d{2}(?:\.\d+)?\s*[\)\]]/g, ' ')
    .replace(/\b\d{1,2}:\d{2}:\d{2}\b/g, ' ');
}

function addRuntimeChecks(checks, target, prompt) {
  let scan = stripQuotedText(prompt);
  const isMidjourney = target.id === 'midjourney';
  const midjourneyAllowed = new Set(['--ar', '--no']);

  if (isMidjourney) {
    scan = scan
      .replace(/--ar\s+\d{1,2}:\d{1,2}/gi, ' ')
      .replace(/--no(?:\s+(?!--)[^\s]+)+/gi, ' ');
  }

  const flags = [...scan.matchAll(/(?:^|\s)(--[A-Za-z][\w-]*)/g)]
    .map((match) => match[1])
    .filter((flag) => !isMidjourney || !midjourneyAllowed.has(flag.toLowerCase()));
  const timingFree = maskTimecodes(scan);
  const ratios = timingFree.match(/\b\d{1,2}\s*:\s*\d{1,2}\b/g) || [];
  const resolutions = [
    ...(timingFree.match(/\b\d{3,4}\s*[x×]\s*\d{3,4}\b/gi) || []),
    ...(timingFree.match(/\b(?:2k|4k|8k)\b/gi) || []),
  ];
  const settings = [
    ...(timingFree.match(/\b(?:cfg|guidance(?:\s+scale)?)\s*(?:[:=]|is)?\s*\d+(?:\.\d+)?\b/gi) || []),
    ...(timingFree.match(/\b(?:steps|sampling steps|num_inference_steps)\s*(?:[:=]|\s)\s*\d+\b/gi) || []),
    ...(timingFree.match(/\b\d+\s+steps\b/gi) || []),
    ...(timingFree.match(/\bseed\s*[:=]\s*\d+\b/gi) || []),
    ...(timingFree.match(/\bshift\s*[:=]\s*\d+(?:\.\d+)?\b/gi) || []),
  ];
  const found = [...new Set([...flags, ...ratios, ...resolutions, ...settings].map((item) => item.trim()))];

  if (found.length) {
    const title = isMidjourney && flags.length ? 'Неподдерживаемые флаги Midjourney' : 'Параметры запуска в тексте';
    addCheck(
      checks,
      'warn',
      'runtime-params',
      title,
      `Найдено: ${found.join(', ')}. Перенесите параметры в настройки рантайма: в промпте остаются только описание и разрешённые структурные метки.`,
    );
  } else {
    addCheck(
      checks,
      'ok',
      'runtime-params',
      'Параметры запуска',
      isMidjourney
        ? 'Флаги --ar и --no разрешены; других пропорций, разрешений и параметров в тексте не найдено.'
        : 'Флаги, пропорции, разрешение, seed, шаги, CFG и shift в тексте не найдены.',
    );
  }
}

function parseJsonPrompt(prompt) {
  let raw = prompt.trim();
  let fenced = false;
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(raw);
  if (fence) {
    raw = fence[1].trim();
    fenced = true;
  }
  try {
    return { ok: true, value: JSON.parse(raw), fenced };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'неизвестная ошибка', fenced };
  }
}

function addIdeogramJsonChecks(checks, task, prompt) {
  const parsed = parseJsonPrompt(prompt);
  if (!parsed.ok) {
    addCheck(
      checks,
      'error',
      'ideogram-json',
      'JSON Ideogram не разбирается',
      `JSON.parse: ${parsed.error}. Для Ideogram нужен один объект без Markdown и пояснений.`,
    );
    return;
  }

  const issues = [];
  let level = 'ok';
  const addIssue = (severity, text) => {
    issues.push(text);
    if (severity === 'error') level = 'error';
    else if (severity === 'warn' && level !== 'error') level = 'warn';
  };

  if (parsed.fenced) addIssue('warn', 'JSON обёрнут в Markdown-код; уберите ``` и подпись json.');
  const root = parsed.value;

  if (!isObject(root)) {
    addIssue('error', 'Корень должен быть JSON-объектом.');
    addCheck(
      checks,
      'error',
      'ideogram-json',
      'Структура JSON Ideogram',
      issues.join(' '),
    );
    return;
  }

  if (task?.id === 'edit') {
    const expectedTop = ['instruction_caption'];
    const keys = Object.keys(root);
    const extra = keys.filter((key) => !expectedTop.includes(key));
    const missingTop = expectedTop.filter((key) => !keys.includes(key));
    if (extra.length) addIssue('error', `Лишние верхнеуровневые ключи: ${extra.join(', ')}. Для edit допустим только instruction_caption.`);
    if (missingTop.length) addIssue('error', 'Нет обязательного ключа instruction_caption.');
    if ('instruction_caption' in root) {
      const caption = root.instruction_caption;
      if (!isObject(caption)) {
        addIssue('error', 'instruction_caption должен быть объектом.');
      } else {
        const captionKeys = Object.keys(caption);
        const extraCaption = captionKeys.filter((key) => !IDEOGRAM_EDIT_FIELDS.includes(key));
        const missingCaption = IDEOGRAM_EDIT_FIELDS.filter((key) => !captionKeys.includes(key));
        if (extraCaption.length) addIssue('error', `Лишние поля внутри instruction_caption: ${extraCaption.join(', ')}.`);
        if (missingCaption.length) addIssue('error', `В instruction_caption не хватает полей: ${missingCaption.join(', ')}.`);
        if ('high_level_instruction' in caption && typeof caption.high_level_instruction !== 'string') {
          addIssue('error', 'high_level_instruction должен быть строкой.');
        }
        for (const key of IDEOGRAM_EDIT_FIELDS.filter((name) => name !== 'high_level_instruction')) {
          if (key in caption && !Array.isArray(caption[key])) {
            addIssue('error', `${key} должен быть массивом.`);
          }
        }
        for (const key of ['bbox', 'target_canvas', 'aspect_ratio']) {
          if (key in caption) addIssue('error', `В instruction_caption не должно быть поля ${key}.`);
        }
      }
    }
  } else {
    const keys = Object.keys(root);
    const extra = keys.filter((key) => !IDEOGRAM_CREATE_KEYS.includes(key));
    if (extra.length) {
      addIssue(
        'error',
        `Лишние верхнеуровневые ключи: ${extra.join(', ')}${extra.includes('aspect_ratio') || extra.includes('target_canvas') ? ' (aspect_ratio и target_canvas задаются рантаймом)' : ''}.`,
      );
    }
    if (!('compositional_deconstruction' in root)) {
      addIssue('error', 'Нет обязательного поля compositional_deconstruction.');
    } else if (!isObject(root.compositional_deconstruction)) {
      addIssue('error', 'compositional_deconstruction должен быть объектом.');
    } else {
      const decomposition = root.compositional_deconstruction;
      if (typeof decomposition.background !== 'string') {
        addIssue('error', 'compositional_deconstruction.background должен быть строкой.');
      }
      if (!Array.isArray(decomposition.elements)) {
        addIssue('error', 'compositional_deconstruction.elements должен быть массивом.');
      }
    }
    if ('high_level_description' in root && typeof root.high_level_description !== 'string') {
      addIssue('error', 'high_level_description должен быть строкой.');
    }
    if ('style_description' in root && !isObject(root.style_description)) {
      addIssue('error', 'style_description должен быть объектом.');
    }
  }

  if (!issues.length) {
    addCheck(
      checks,
      'ok',
      'ideogram-json',
      'JSON Ideogram валиден',
      task?.id === 'edit'
        ? 'Корень instruction_caption и обязательные пять полей на месте.'
        : 'Обязательные поля compositional_deconstruction и допустимые верхнеуровневые ключи на месте.',
    );
  } else {
    addCheck(
      checks,
      level === 'error' ? 'error' : 'warn',
      'ideogram-json',
      'Структура JSON Ideogram',
      issues.join(' '),
    );
  }
}

function addH3StructureChecks(checks, task, prompt) {
  const fields = task?.id === 'reference' ? H3_REFERENCE_FIELDS : H3_BASE_FIELDS;
  const missing = [];
  for (const field of fields) {
    if (!sectionText(prompt, field)) missing.push(field);
  }
  if (missing.length) {
    addCheck(
      checks,
      'error',
      'h3-structure',
      'Структура H3 нарушена',
      `Не найдены или пусты обязательные секции: ${missing.join(', ')}. H3 ждёт поля с точными именами в начале строк.`,
    );
  } else {
    addCheck(
      checks,
      'ok',
      'h3-structure',
      'Структура H3 на месте',
      `Найдены секции: ${fields.join(', ')}.`,
    );
  }

  if (!/\[Shot\s+1\]/i.test(prompt)) {
    addCheck(
      checks,
      'warn',
      'h3-shot',
      'Не найден [Shot 1]',
      'H3 ожидает таймлайн: начните основное описание с [Shot 1], а последующие сцены — с [Shot N] и времени склейки.',
    );
  }

  const times = [];
  const timePattern = /\bAt\s+(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?/gi;
  let match;
  while ((match = timePattern.exec(prompt)) !== null) {
    const seconds = Number(match[1]) * 60 + Number(match[2]) + Number(`0.${match[3] || '0'}`);
    times.push(seconds);
  }
  if (times.length >= 2) {
    const increasing = times.every((time, index) => index === 0 || time > times[index - 1]);
    if (!increasing) {
      addCheck(
        checks,
        'warn',
        'h3-timeline',
        'Таймкоды сцен не возрастают',
        'Склейки в H3 должны идти строго по времени: каждый следующий [Shot N] начинается позже предыдущего.',
      );
    } else {
      addCheck(checks, 'ok', 'h3-timeline', 'Таймкоды сцен', 'Время склеек строго возрастает.');
    }
  }
}

function addSdxlNegativeLengthCheck(checks, target, negative) {
  if (target.id !== 'stable-diffusion-xl' || !negative.trim()) return;
  const items = negative
    .split(/[,\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const inRange = items.length >= 10 && items.length <= 30;
  addCheck(
    checks,
    inRange ? 'ok' : 'warn',
    'negative-length',
    'Длина negative prompt',
    `Ориентир для SDXL — 10–30 коротких пунктов; сейчас ${items.length}. Это рекомендация, а не жёсткий лимит.`,
  );
}

export function evaluatePrompt({
  target,
  task,
  prompt = '',
  negative = '',
  referenceCount = 0,
  outputLanguage = 'en',
} = {}) {
  const text = cleanText(prompt);
  const neg = cleanText(negative);
  const checks = [];

  if (!text.trim()) {
    addCheck(checks, 'error', 'prompt-empty', 'Промпт пуст', 'Добавьте текст промпта или создайте его заново.');
    return finish(checks);
  }

  const safeTarget = isObject(target) ? target : { id: '' };
  const safeTask = isObject(task) ? task : { id: '' };
  const refs = Number.isFinite(Number(referenceCount)) ? Math.max(0, Math.floor(Number(referenceCount))) : 0;

  addLanguageCheck(checks, safeTarget, text);
  addLengthChecks(checks, safeTarget, safeTask, text);
  addCharLimitCheck(checks, safeTarget, text);
  addNegativeChecks(checks, safeTarget, text, neg);
  addReferenceChecks(checks, safeTask, refs);
  addReferenceLabelChecks(checks, safeTask, text, refs);
  addRuntimeChecks(checks, safeTarget, text);
  addSdxlNegativeLengthCheck(checks, safeTarget, neg);

  if (safeTarget.id === 'ideogram-4-6') addIdeogramJsonChecks(checks, safeTask, text);
  if (safeTarget.id === 'minimax-h3') addH3StructureChecks(checks, safeTask, text);

  if (!checks.length) {
    addCheck(checks, 'ok', 'prompt', 'Проверка завершена', 'К этому промпту нет применимых правил.');
  }

  // outputLanguage оставлен в API для будущих проверок языка; сейчас язык
  // оценивается по профилю цели, чтобы не зависеть от UI-настройки.
  void outputLanguage;
  return finish(checks);
}
