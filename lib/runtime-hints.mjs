// AllPrompt Studio — памятки по параметрам запуска для встроенных целей.
//
// Ключи совпадают с id в TARGETS (lib/catalog.mjs). Тексты — только проверенные
// факты из docs/SKILLS.md, docs/AUDIT.md, гайдов профилей и официальных
// источников; шаги/CFG/guidance, которые зависят от рантайма, так и помечены.
// summary показывается в свёрнутом <summary>, поэтому он короткий.

/**
 * @typedef {{ label: string, value: string }} RuntimeHintItem
 * @typedef {{ summary: string, items: RuntimeHintItem[], note?: string }} RuntimeHint
 */

/** @type {Record<string, RuntimeHint>} */
export const RUNTIME_HINTS = {
  'minimax-h3': {
    summary: '4–15 с, шаг 1 с · приложение: только изображения, до 4 · negative нет',
    items: [
      { label: 'Длительность', value: '4–15 с, шаг 1 с; в приложении — все 12 значений от 4 до 15' },
      {
        label: 'Референсы',
        value:
          'приложение — только изображения, до 4; официальный Ref2VA — до 9 изображений, 3 видео и 3 аудио, всего не более 12 файлов',
      },
      { label: 'Negative', value: 'поля нет — ограничения формулируются позитивно' },
      {
        label: 'Режимы',
        value: 'текст → видео, первый кадр, последний кадр, первый + последний, референсы по изображениям',
      },
      {
        label: 'Звук',
        value: 'нативные стерео 32 кГц и 24 FPS; 768p по умолчанию, 2K — через H3-Regenerate-2K',
      },
    ],
    note: 'NAG в официальном README H3 не заявлен; при необходимости проверяйте его поддержку в конкретном рантайме.',
  },

  'veo-3.1': {
    summary: '4/6/8 с · до 3 референсов · negative зависит от хоста',
    items: [
      { label: 'Длительность', value: '4, 6 или 8 с' },
      {
        label: 'Референсы',
        value: 'до 3 изображений одного персонажа, героя или продукта; reference-режим рассчитан на 8 с',
      },
      {
        label: 'Negative',
        value:
          'зависит от хоста: Vertex — поле negativePrompt; Gemini API — без отдельного поля, исключения встраиваются в позитивный текст',
      },
      { label: 'Режимы', value: 'текст → видео, первый кадр, референсы (до 3)' },
      { label: 'Звук', value: 'нативные звук и диалоги описываются прямо в промпте' },
    ],
    note: 'Профиль помечен как поддерживающий negative, но в Gemini API его нужно переформулировать позитивно.',
  },

  'sora-2': {
    summary: '4/8/12/16/20 с · negative нет · character refs не выведены',
    items: [
      { label: 'Длительность', value: '4, 8, 12, 16 или 20 с' },
      {
        label: 'Референсы',
        value: 'только первый кадр; character references (Characters API) в профиле не выведены',
      },
      { label: 'Negative', value: 'поля нет — ограничения формулируются позитивно' },
      { label: 'Режимы', value: 'текст → видео, первый кадр' },
      { label: 'Звук', value: 'звук и диалоги описываются прямо в промпте' },
    ],
  },

  'kling-2.5': {
    summary: '5/10 с · negative в Kling API — внутри промпта',
    items: [
      { label: 'Длительность', value: '5 или 10 с' },
      {
        label: 'Negative',
        value:
          'в bare Kling API негативные формулировки встраиваются в prompt; отдельное поле — только для хостов, которые его показывают',
      },
      { label: 'Референсы', value: 'мультиреференс не поддерживается; только первый кадр' },
      { label: 'Режимы', value: 'текст → видео, первый кадр' },
      { label: 'Звук', value: 'профиль пишет визуальное действие; звук добавляется отдельным пайплайном' },
    ],
    note: 'Поле negative в приложении относится к хостам: в самом Kling API его содержимое должно попасть в текст промпта.',
  },

  'runway-gen-4': {
    summary: '5/10 с · только Image→Video · без звука и negative',
    items: [
      { label: 'Длительность', value: '5 или 10 с' },
      {
        label: 'Вход',
        value: 'обязательное входное изображение (первый кадр); text-to-video и мультиреференс не поддерживаются',
      },
      { label: 'Режимы', value: 'только Image→Video' },
      { label: 'Negative', value: 'поля нет — ограничения формулируются позитивно' },
      { label: 'Звук', value: 'тихая генерация: без звука, музыки и диалогов' },
    ],
  },

  seedance: {
    summary: '5/10 с в приложении · до 4 референсов · negative нет',
    items: [
      { label: 'Длительность', value: '5 или 10 с в приложении' },
      { label: 'Референсы', value: 'до 4: первый кадр или референсы на роль' },
      { label: 'Negative', value: 'поля нет — профиль positive-only' },
      { label: 'Версия', value: 'в профиле не зафиксирована; он не привязан к Seedance 2.0' },
      { label: 'Режимы', value: 'текст → видео, первый кадр, референсы' },
    ],
    note: 'Официальный Seedance 2.0 шире: 4–15 с, до 15 референсов, Shot-структура. Перенос — отдельная миграция таргета.',
  },

  'ltx-2-5': {
    summary: '6/8/10 с · NAG отдельно · negative нет',
    items: [
      { label: 'Длительность', value: '6, 8 или 10 с' },
      { label: 'Режимы', value: 'текст → видео и изображение → видео (ровно один стартовый кадр)' },
      { label: 'Negative', value: 'поля нет; NAG — отдельная настройка рантайма, не часть промпта' },
      { label: 'Референсы', value: 'I2V — 1 стартовый кадр; T2V — 0' },
      { label: 'Звук', value: 'звук, музыка и речь вплетены в то же описание' },
    ],
  },

  'wan-3': {
    summary: '2–30 с · 30 fps · звук · image-референсы до 10 в API (4 в приложении)',
    items: [
      {
        label: 'Длительность',
        value: '2–30 с: API принимает любое целое; в приложении — быстрые варианты 2–30 с, по умолчанию 5 с',
      },
      {
        label: 'Формат',
        value:
          '30 fps; 480P / 720P / 1080P (по умолчанию 1080P); ratio — adaptive, 21:9, 16:9, 4:3, 1:1, 3:4 или 9:16',
      },
      {
        label: 'Референсы',
        value:
          'API — до 10 reference-изображений, 5 видео и 5 аудио; приложение — только изображения, до 4; first/last frame — по одному кадру',
      },
      {
        label: 'Звук',
        value: 'нативный звук включён по умолчанию (audio: true); речь, BGM и эффекты описываются прямо в промпте',
      },
      {
        label: 'Negative',
        value: 'отдельного negative-поля нет; Negative prompt list пишется внутри промпта',
      },
      {
        label: 'Промпт',
        value: 'до 20 000 символов; разрешение, seed и другие параметры запуска в промпт не добавляются',
      },
    ],
    note: 'prompt_extend по умолчанию включён; для точного авторского текста отключайте его. Видео- и аудио-референсы, редактирование и продление в приложении пока не выведены.',
  },

  'universal-video': {
    summary: 'параметры зависят от модели · до 4 референсов · negative зависит от модели',
    items: [
      { label: 'Длительность', value: 'в приложении 4–12 с; реальный диапазон зависит от выбранной модели' },
      { label: 'Шаги/CFG', value: 'не задаются в промпте; зависят от выбранной модели и рантайма' },
      { label: 'Референсы', value: 'до 4 (first-frame — 1; reference — 1–4)' },
      {
        label: 'Negative',
        value: 'зависит от выбранной модели: если отдельного поля нет — формулируйте ограничения позитивно',
      },
      { label: 'Режимы', value: 'текст → видео, первый кадр, референсы' },
    ],
    note: 'Профиль — fallback: считайте лимиты и negative свойствами выбранной модели и рантайма.',
  },

  'minimax-h3-image': {
    summary: '6 шагов · guidance 1.0 · до 16 реф. в API · negative нет',
    items: [
      {
        label: 'Шаги',
        value: '6; в локальном SGLang num_inference_steps — omit или 6, иные значения дают HTTP 400',
      },
      {
        label: 'Guidance',
        value: '1.0; в локальном SGLang guidance_scale — omit или 1, иные значения дают HTTP 400',
      },
      { label: 'Референсы', value: 'API — до 16; приложение — 1–4 в редактировании' },
      {
        label: 'Negative',
        value: 'не поддерживается; negative_prompt отклоняется; NAG — отдельная настройка рантайма (SceneWorks)',
      },
      { label: 'Промпт', value: 'до 32 000 символов; всё свыше 4 096 токенов обрезается' },
    ],
    note: 'Официальный API расширяет T2I-промпт по умолчанию, edit — всегда. Для точного текста отключайте расширение (где доступно) или работайте локально.',
  },

  'flux-3-image-klein': {
    summary: '16 шагов · CFG off · без negative · до 4 реф. в приложении',
    items: [
      { label: 'Шаги', value: '16' },
      { label: 'Guidance', value: 'CFG off (CFG-free); NAG подключается отдельно в рантайме' },
      { label: 'Negative', value: 'поля нет — ограничения формулируются позитивно' },
      {
        label: 'Референсы',
        value: 'edit — 1–4 в приложении; официальный API поддерживает до 10 (по AUDIT)',
      },
      { label: 'Режимы', value: 'создание и редактирование/мультиреференс' },
      { label: 'Язык', value: 'любой; английский рекомендован как более точный' },
    ],
  },

  'flux-1-dev': {
    summary: '≈28 шагов · guidance ≈3.5 · без negative · NAG отдельно',
    items: [
      { label: 'Шаги', value: '≈28' },
      { label: 'Guidance', value: '≈3.5 по умолчанию (встроенная настройка модели)' },
      { label: 'Negative', value: 'поля нет; NAG — отдельная настройка рантайма' },
      { label: 'Референсы', value: '0 — только текст → изображение; режима edit нет' },
      { label: 'Режимы', value: 'создание (create)' },
    ],
    note: 'Для правок по референсам используйте FLUX.2 klein или FLUX 3 Image Klein.',
  },

  'flux-2': {
    summary: '4 шага · guidance 1.0 (distilled) · без negative · NAG отдельно',
    items: [
      { label: 'Шаги', value: '4 (distilled)' },
      { label: 'Guidance', value: '1.0 для distilled-вариантов' },
      { label: 'Negative', value: 'поля нет; NAG — отдельная настройка рантайма' },
      { label: 'Референсы', value: 'create — 0; edit — 1–4' },
      { label: 'Режимы', value: 'создание и редактирование (FLUX.2 klein)' },
    ],
    note: '4-step distilled и guidance 1.0 — настройки рантайма. Для локального Flux2KleinEdit промпт описывает целевое изображение, а не команду.',
  },

  'qwen-image-2-1-turbo': {
    summary: '8 шагов · CFG 1.0 · negative-поля нет · NAG отдельно',
    items: [
      { label: 'Шаги', value: '8 (distilled schedule; другие значения от 4 пересэмплируют его)' },
      { label: 'Guidance', value: '1.0 (CFG off)' },
      {
        label: 'Negative',
        value:
          'при CFG 1.0 отдельное поле не нужно; NAG — отдельный параметр рантайма со своим NAG negative prompt',
      },
      { label: 'Референсы', value: 'приложение — 1–4; официальный API — 1–10; холст следует image 1' },
      {
        label: 'prompt_extend',
        value: 'в Alibaba Model Studio включён по умолчанию — отключайте для точного авторского текста',
      },
      { label: 'Промпт', value: 'до 4500 токенов в официальном API' },
    ],
    note: 'NAG работает при Guidance 1.0; при включённом NAG обычное negative-поле скрывается и не отправляется.',
  },

  'z-image': {
    summary: '8 шагов · CFG-free · без negative · лимит 800 символов API',
    items: [
      { label: 'Шаги', value: '8' },
      { label: 'Guidance', value: 'CFG-free (CFG off)' },
      { label: 'Negative', value: 'поля нет — ограничения формулируются позитивно' },
      {
        label: 'Промпт',
        value: 'до 800 символов в Alibaba Model Studio; локальный запуск допускает более длинный текст',
      },
      { label: 'Режимы', value: 'только создание; Z-Image-Edit не выпущен (на 31.12.2026)' },
    ],
    note: 'Профиль пишет по-английски; Z-Image-Turbo понимает английский и китайский текст в кадре.',
  },

  'krea-2': {
    summary: 'Turbo ≈8 шагов · CFG off · Raw — CFG · edit — community',
    items: [
      {
        label: 'Turbo',
        value: '≈8 шагов (few-step distilled); CFG off — CFG 1.0 в ComfyUI, guidance 0 в SceneWorks',
      },
      {
        label: 'Raw / Krea2Edit',
        value: 'Raw использует CFG; community-правка с CFG 3–4 может брать короткий negative',
      },
      {
        label: 'Negative',
        value: 'Turbo — поля нет, негативные формулировки слабы; NAG — отдельная настройка рантайма',
      },
      { label: 'Референсы', value: 'edit — community Krea2Edit, 1–2; порядок зависит от сценария' },
      { label: 'Режимы', value: 'создание (Turbo/Raw); редактирование — community Krea2Edit, не официальный режим' },
    ],
    note: 'Официальный style transfer (до 10 style-референсов) в приложении не оформлен; Raw/community negative — только в их рантайме, профиль возвращает положительный промпт.',
  },

  'boogu-turbo': {
    summary: '4 шага · CFG 1.0 · без negative · Edit-Turbo — ровно 1 референс',
    items: [
      { label: 'Шаги', value: '4 (Turbo); Edit-Turbo — CFG-free' },
      { label: 'Guidance', value: '1.0 (CFG-free)' },
      { label: 'Negative', value: 'поля нет — только позитивное описание' },
      { label: 'Референсы', value: 'create — 0; Edit-Turbo — ровно 1 исходное изображение' },
      { label: 'Размер', value: 'Edit-Turbo следует размеру и пропорции источника' },
      { label: 'Режимы', value: 'создание (Turbo) и редактирование (Edit-Turbo)' },
    ],
    note: 'Отдельного официального prompt-skill для Boogu нет — профиль собран из официального репозитория, рецепта запуска и гайдов; это не официальный контракт промпта.',
  },

  'ernie-image-turbo': {
    summary: '8 шагов · CFG/guidance 1.0 · без negative · только create',
    items: [
      { label: 'Шаги', value: '8 (8B DiT)' },
      { label: 'Guidance', value: 'CFG-free, guidance 1.0 в стандартной конфигурации' },
      { label: 'Negative', value: 'поля нет — ограничения формулируются позитивно' },
      { label: 'Режимы', value: 'только текст → изображение; инструкционного edit нет' },
      { label: 'Референсы', value: '0' },
      { label: 'Текст', value: 'сильная сторона — точный многоязычный текст; длинные структурированные промпты' },
    ],
    note: 'denoise img2img не считается редактированием по инструкции; для замены фона или одежды используйте другие профили.',
  },

  'ideogram-4-6': {
    summary: 'JSON caption · пресет V4_6_TURBO_12 · negative нет · NAG отдельно',
    items: [
      { label: 'Формат', value: 'T2I — JSON caption; edit — JSON instruction_caption' },
      {
        label: 'Шаги',
        value: 'официальный пример берёт num_steps из пресета V4_6_TURBO_12 (в имени пресета — 12)',
      },
      { label: 'Negative', value: 'поля нет; NAG — отдельная настройка рантайма, если поддерживается' },
      { label: 'Референсы', value: 'edit — 1–4 в приложении' },
      {
        label: 'Настройки',
        value: 'аспект и размер задаются вне JSON; aspect_ratio и target_canvas в caption не включаются',
      },
    ],
    note: 'NAG negative prompt при необходимости включается в рантайме, а не в JSON-caption; JSON проверяется caption_verifier.',
  },

  'moss-image': {
    summary: '≥50 шагов · CFG 3.0 (3–6) · shift 5.0 · negative с официальной базой',
    items: [
      { label: 'Шаги', value: '≥50' },
      { label: 'CFG', value: '3.0; рабочий диапазон 3–6' },
      { label: 'Shift', value: '5.0' },
      {
        label: 'Сэмплер и размер',
        value: 'Euler и SLG (слой 22) в USERGUIDE; обычно 1–2 Мп, допустимо 0,25–4 Мп',
      },
      {
        label: 'Negative',
        value:
          'поддерживается: официальная база nsfw, worst quality, bad anatomy, watermark, jpeg artifact + конкретные дефекты сцены',
      },
      { label: 'Режимы', value: 'только создание; инструкционного edit нет' },
    ],
    note: 'В приложении выведены caption и negative; экспериментальный JSON Layout не выведен.',
  },

  midjourney: {
    summary: 'параметры — --ar/--no в конце · версия не фиксируется',
    items: [
      {
        label: 'Параметры',
        value: '--ar и --no дописываются в конец промпта через плейсхолдер {{MIDJOURNEY_PARAMS}}',
      },
      { label: 'Negative', value: 'отдельного поля нет; исключения передаются только как --no item, item' },
      { label: 'Версия', value: 'в профиле не фиксируется; актуальные V9 и Edit Model не отражены' },
      { label: 'Шаги/CFG', value: 'в профиле не задаются; зависят от версии и рантайма' },
      {
        label: 'Референсы',
        value: 'до 4 в приложении; --cref/--sref в промпт не выводятся — черты переводятся в слова',
      },
    ],
    note: 'Legacy-профиль не обновлялся в 1.4.0: нужны инструкционные правки, --no/--sref/--ar в edit и лимит 4 референса.',
  },

  'gpt-image': {
    summary: 'шаги/CFG зависят от версии и рантайма · профиль positive-only · рефы до 4',
    items: [
      { label: 'Шаги/CFG', value: 'не задаются в промпте; зависят от версии и рантайма' },
      { label: 'Negative', value: 'в профиле отдельного поля нет; ограничения — позитивной формулировкой' },
      {
        label: 'Референсы',
        value: 'до 4 в приложении; официальные материалы говорят о 2.5/2.6 и до 16 референсах',
      },
      { label: 'Режимы', value: 'создание и редактирование; Reference 1 — исходник' },
      { label: 'Текст', value: 'точный текст в кавычках, с местом, шрифтом и цветом' },
    ],
    note: 'Legacy-профиль не обновлён в 1.4.0: intended use, labeled sections, spell-by-letter, Image N и до 16 референсов — в бэклоге; запрет любых отрицаний устарел.',
  },

  'nano-banana': {
    summary: 'шаги/CFG зависят от версии и рантайма · профиль positive-only · рефы до 4',
    items: [
      { label: 'Шаги/CFG', value: 'не задаются в промпте; зависят от версии и рантайма' },
      { label: 'Negative', value: 'в профиле отдельного поля нет; ограничения — позитивной формулировкой' },
      { label: 'Референсы', value: 'до 4 в приложении; актуальная 3-я версия поддерживает до 14' },
      { label: 'Режимы', value: 'создание и редактирование; Reference 1 — исходник' },
      { label: 'Текст', value: 'точный текст в кавычках, с местом и типографикой' },
    ],
    note: 'Legacy-профиль не обновлён в 1.4.0: слои, маски, 10 пропорций, 2K/4K и до 14 референсов — в бэклоге.',
  },

  'stable-diffusion-xl': {
    summary: 'negative есть · шаги/CFG зависят от чекпоинта и воркфлоу',
    items: [
      { label: 'Negative', value: 'есть; короткий список 10–30 пунктов, без противоречий позитиву' },
      { label: 'Шаги/CFG', value: 'в промпт не выносятся; зависят от чекпоинта, сэмплера и воркфлоу' },
      { label: 'Сэмплер', value: 'не фиксируется; зависит от рантайма' },
      { label: 'Формат', value: 'два поля: PROMPT: и NEGATIVE PROMPT:' },
      {
        label: 'Референсы',
        value: 'в приложении 1–4; фактически edit — один init-image/img2img, а не 1–4 instruction-edit',
      },
      { label: 'Язык', value: 'CLIP-энкодер англоязычный; профиль пока не форсирует английский' },
    ],
    note: 'Legacy-профиль не обновлён в 1.4.0: forceEnglish, один init-image и сокращение negative — тема следующего прохода.',
  },

  seedream: {
    summary: 'шаги/CFG зависят от версии и рантайма · профиль positive-only · рефы до 4',
    items: [
      { label: 'Шаги/CFG', value: 'не задаются в промпте; зависят от версии и рантайма' },
      { label: 'Negative', value: 'поля нет — ограничения позитивной формулировкой' },
      { label: 'Версия', value: 'не зафиксирована; актуальны 4.0–5.5' },
      { label: 'Референсы', value: 'до 4 в приложении; актуально до 10–14' },
      { label: 'Режимы', value: 'создание и редактирование; Reference 1 — исходник' },
    ],
    note: 'Legacy-профиль не обновлён в 1.4.0: нужны версия, 21:9, серии до 15 изображений и роли image 1 / 图一.',
  },

  'universal-image': {
    summary: 'параметры зависят от модели · до 4 референсов · negative зависит от модели',
    items: [
      { label: 'Шаги/CFG', value: 'зависят от выбранной модели и рантайма' },
      {
        label: 'Negative',
        value: 'зависит от модели: если отдельного поля нет — формулируйте ограничения позитивно',
      },
      { label: 'Референсы', value: 'до 4 (create — 0–4, edit — 1–4)' },
      { label: 'Режимы', value: 'создание и редактирование' },
      { label: 'Формат', value: 'естественный язык без флагов, тегов и параметров' },
    ],
    note: 'Fallback-профиль: лимиты и negative — настройки выбранной модели и рантайма, а не гарантии профиля.',
  },
};

/**
 * Возвращает памятку по id цели или null, если id неизвестен/кастомный.
 * @param {string} id
 * @returns {RuntimeHint | null}
 */
export function getRuntimeHint(id) {
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(RUNTIME_HINTS, id)) return null;
  return RUNTIME_HINTS[id];
}
