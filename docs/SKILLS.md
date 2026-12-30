# Skills и официальные гайды, использованные в AllPrompt Studio

Документ фиксирует, какие материалы по промптингу были найдены для новых моделей и как они превращены в профили AllPrompt Studio. Профили в `lib/model-guides.mjs` — самостоятельные системные инструкции для Gemma 4, а не копии чужих skills. Ссылки ведут на исходники, по которым сверялись формат, синтаксис и ограничения.

## Как отбирались источники

1. Сначала искались **официальные** контракты: system prompts, prompting guides, verifier-скрипты, model cards. Они имеют приоритет над пересказами.
2. Затем — публичные `SKILL.md` и гайды в репозиториях skills/ComfyUI-экосистемы. Они полезны для практических правил, но не считаются официальной спецификацией.
3. Если у модели нет отдельного prompt-skill (Boogu), профиль собран из официального репозитория, рецепта рантайма и туториала ComfyUI. Это явно отмечено ниже.
4. Для Ideogram схема сверена с `caption_verifier.py`, а не только с текстом гайда. Там, где magic prompt и verifier расходятся, приоритет у verifier.
5. В профилях нет negative prompt для CFG-free моделей. Где рантайм поддерживает NAG, это отдельная настройка модели, а не поле промпта.

## Карта моделей

### MiniMax H3 Image

**Режимы:** `create` (текст → изображение), `edit` (1–4 референса). **Язык:** английский; текст в кадре сохраняет оригинал.

**Что использовано:**

- Официальный skill [MiniMax-AI/MiniMax-H3-Image → `skills/h3-image-prompt-writing/SKILL.md`](https://github.com/MiniMax-AI/MiniMax-H3-Image/tree/main/skills/h3-image-prompt-writing) и его references `t2i-en.txt` и `edit-en.txt`.
- [SceneWorks → `minimax-h3-image.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/minimax-h3-image.md): обзор рантайма, размеры, NAG.

**Что вошло в профиль:**

- Сначала назначение и компоновка, затем субъекты, их связи, свет, материалы и точный текст. Количество, позиции, лево/право, передний/задний план, контакт между людьми и объектами — явно.
- Плотные плакаты и инфографика: сначала регионы и сетка (строки × столбцы), потом наполнение. Каждый требуемый текст цитируется дословно.
- В редактировании: входные изображения — `<Picture 1>`, `<Picture 2>`, …; сохраняемые сущности получают `<Subject N>`; итог описывается как готовый кадр, а не как список команд. Один связный абзац: определения источников → обзор цели и связей → изменения и новые детали.
- NAG не является negative prompt внутри текста; при необходимости включается в рантайме.

### FLUX 3 Image Klein

**Режимы:** `create`, `edit` (1–4 референса). **Язык:** любой; для промпта рекомендуется английский. CFG-free.

**Что использовано:**

- Официальная документация Black Forest Labs: [FLUX 3 Image Klein](https://docs.bfl.ai/flux_3/flux3_image_klein), [LoRA guide](https://docs.bfl.ml/flux_3/flux3_image_klein_lora_guide).
- Skill [zhiwehu/awesome_dsh_skills → `flux3-klein`](https://github.com/zhiwehu/awesome_dsh_skills/tree/main/skills/flux3-klein).
- [SceneWorks → `flux3-image-klein.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/flux3-image-klein.md).

**Что вошло в профиль:**

- Плотная естественная проза вместо тегов: среда и стиль, субъекты и их отношения, свет, палитра, фон, затем текст в кавычках.
- 16 шагов, отсутствие CFG и negative prompt; качество описывается видимыми свойствами, а не «masterpiece».
- Референсы называются по позиции: `image 1`, `image 2`, …; каждому изображению назначается роль. В приложении лимит 4 референса, хотя рантайм может поддерживать больше.
- В редактировании: что меняется, что сохраняется, откуда взята одежда/объект/стиль.

### Qwen Image 2.1 Turbo

**Режимы:** `create`, `edit` (1–4 референса). **Язык:** английский для описания; точный текст не переводится.

**Что использовано:**

- Skill [0c0/qwen-image2.1-prompt-writing-skill](https://github.com/0c0/qwen-image2.1-prompt-writing-skill): t2i-восемь шагов, edit-шесть правил, references по композиции, свету и тексту.
- [Alibaba Model Studio: Qwen Image generation and editing API reference](https://help.aliyun.cn/zh/model-studio/qwen-image-generation-and-editing-api-reference).
- [SceneWorks → `qwen-image-2-1-turbo.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/qwen-image-2-1-turbo.md).

**Что вошло в профиль:**

- Для генерации: один длинный английский абзац, обычно 18–22 предложения и 380–500 слов. Открывающая фраза, 8–14 пространственных ориентиров, свет отдельным предложением, итоговая фраза. Числа, позиции, материалы, цветовые зоны и форма действия задаются явно.
- В редактировании: решительная инструкция оператора; первый референс — холст и личность; при нескольких референсах используются `<image1>`, `<image2>`, …; при одном — «the image». Личность берётся из референса, а не переописывается по чертам лица.
- В текст промпта не включаются пропорции, разрешение и пиксели: их задаёт рантайм/первый референс. Negative prompt при CFG=1 пустой, поэтому отдельного поля нет.
- **Решение AllPrompt Studio:** официальный Prompt Enhancer возвращает JSON `rewritten_prompt` + `wh_ratio` / `ratio_follow`. Мы не воспроизводим этот JSON-конверт, потому что AllPrompt Studio задаёт соотношение сторон отдельно, а целевые API обычно принимают готовый текст промпта. В профиль перенесены правила письма PE, а не его транспортный формат.

### Z-Image (Turbo / Edit)

**Режимы:** `create` (Z-Image-Turbo), `edit` (Z-Image-Edit, 1–4 референса). **Язык:** любой; естественные описания, двуязычный текст.

**Что использовано:**

- Skill [lierkiller/zimage-prompt-skill](https://github.com/lierkiller/zimage-prompt-skill) (ветка `master`): шестичастная структура, естественные предложения вместо Danbooru-тегов, двуязычные примеры.
- [Tongyi-MAI/Z-Image-Turbo model card](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) и официальный prompt enhancer.
- [SceneWorks → `z-image-turbo.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/z-image-turbo.md) и [`z-image-edit.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/z-image-edit.md).

**Что вошло в профиль:**

- Генерация: субъект → действие → среда → важные детали → стиль → камера/композиция → свет → требования к тексту. Длинное конкретное описание, без «лучшее качество» и без negative prompt.
- Правка: сначала сохраняемое, затем действие, детали замены, стиль и ограничения композиции/света. Точный новый текст — в кавычках и с указанием места.

### Krea 2 (Krea Edit / Identity Edit)

**Режимы:** `create`, `edit` (1–4 референса). **Язык:** любой.

**Что использовано:**

- [SceneWorks → `krea-2.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/krea-2.md): natural-language prompt, краткость и точность, CFG-free Turbo, влияние длины.
- Skill [artokun/comfyui-mcp → `krea2-identity-edit`](https://github.com/artokun/comfyui-mcp/tree/main/plugin/skills/krea2-identity-edit): порядок референсов, сохранение лица/волос/позы/фона, локальная замена одежды.
- [Krea 2 на Hugging Face](https://huggingface.co/krea) и [технический отчёт](https://www.krea.ai/blog/krea-2-technical-report).

**Что вошло в профиль:**

- Естественное описание: субъект, сцена, композиция, камера, эстетика/стиль. Не раздувать промпт повторами и синонимами; сохранять конкретные спецификации.
- В редактировании: первый референс — субъект, который должен выжить (лицо, волосы, тело, поза); второй — одежда или объект для переноса. Роли не переставлять. Для обычных правок (фон, свет, объект) — общее редактирование с явными «меняем»/«сохраняем».
- Identity Edit не позиционируется как универсальный редактор: смена фона, возраста, выражения и удаление объектов — не его профильная задача; в таких случаях профиль пишет общую инструкционную правку.

### Boogu Image Turbo / Edit-Turbo

**Режимы:** `create`, `edit` (ровно 1 исходное изображение). **Язык:** любой; короткий точный текст в кавычках. CFG-free.

**Что использовано:**

- Официальный репозиторий [boogu-project/Boogu-Image](https://github.com/boogu-project/Boogu-Image).
- [vLLM-Omni recipe → `Boogu-Image.md`](https://github.com/vllm-project/vllm-omni/blob/main/recipes/Boogu/Boogu-Image.md): Turbo 4 шага, Edit-Turbo, CFG=1.
- [ComfyUI docs → Boogu-Image-0.1](https://docs.comfy.org/tutorials/image/boogu/boogu-image-0.1).
- [Civitai prompt-analysis audit (draft)](https://github.com/civitai/civitai/blob/main/docs/prompt-analysis-audit-2026-08-05.md) — осторожный источник: это рабочий журнал с пересмотренными выводами, использованы только устойчивые наблюдения (естественный язык, короткий точный текст, без тегов и negative).

**Что вошло в профиль:**

- **Отдельного prompt-skill для Boogu найти не удалось.** Профиль синтезирован из официального описания модели, рецепта запуска и практических гайдов; это не официальный контракт промпта.
- Генерация: естественное описательное предложение/абзац; субъект и действие, среда, свет, стиль, короткий текст в кавычках и его место.
- Edit-Turbo: одна инструкция 20–100 слов; ровно один референс; не просить второй; не указывать пропорции и разрешение — выход следует размеру источника.

### ERNIE Image Turbo

**Режимы:** только `create` (текст → изображение). **Язык:** любой; сильная сторона — точный многоязычный текст. 8 шагов, CFG=1.

**Что использовано:**

- Skill [zstmfhy/ernie-image](https://github.com/zstmfhy/ernie-image): пять блоков (открытие, раскладка, субъекты и текст, среда и свет, итог), правило «открытие = жанр + стиль + композиция», текст в одинарных кавычках, финальное «Overall…», ориентир 400–800 знаков.
- Skill [artokun/comfyui-mcp → `ernie-image`](https://github.com/artokun/comfyui-mcp/tree/main/plugin/skills/ernie-image): ERNIE — text-to-image, а не instruction-grounded редактор; denoise img2img нельзя считать редактированием по инструкции.
- [baidu/ERNIE-Image-Turbo model card](https://huggingface.co/baidu/ERNIE-Image-Turbo) и [официальный репозиторий](https://github.com/baidu/ERNIE-Image).

**Что вошло в профиль:**

- Плотный структурированный промпт: открытие, зоны/раскладка, субъекты и текст, среда/свет, финальный итог. Точный текст — в одинарных кавычках.
- Ориентир по длине адаптирован: профиль просит развёрнутое описание примерно на 400–800 знаков для плотных дизайнов и разрешает короче для простых сцен.
- **Режим `edit` намеренно отсутствует.** У ERNIE нет инструкционного редактирования; имитировать его в интерфейсе было бы враньём. Для замены фона/одежды используйте другие профили.

### Ideogram 4.6 Dev

**Режимы:** `create` (JSON caption), `edit` (`instruction_caption`, 1–4 референса). **Язык:** английские описания; точный текст в кадре — на языке оригинала.

**Что использовано:**

- Официальный [prompting guide Ideogram 4.6](https://github.com/ideogram-oss/ideogram4.6/blob/8d4685de27e2ba222dee8c757842c923f4cbb67d/docs/prompting.md).
- Официальный [`caption_verifier.py`](https://github.com/ideogram-oss/ideogram4.6/blob/8d4685de27e2ba222dee8c757842c923f4cbb67d/src/ideogram4/caption_verifier.py) — источник истины по схеме.
- Официальные magic prompts: [`text_to_image_v1.txt`](https://github.com/ideogram-oss/ideogram4.6/blob/8d4685de27e2ba222dee8c757842c923f4cbb67d/src/ideogram4/magic_prompt_system_prompts/text_to_image_v1.txt), [`image_to_image_v1.txt`](https://github.com/ideogram-oss/ideogram4.6/blob/8d4685de27e2ba222dee8c757842c923f4cbb67d/src/ideogram4/magic_prompt_system_prompts/image_to_image_v1.txt).
- [Skill scenario-labs/skills → `scenario-ideogram`](https://github.com/scenario-labs/skills/tree/c9006719766142da89925fbad89a5b6dae03f1e2/skills/scenario-ideogram) и [SceneWorks → `ideogram-4-6-dev.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/ideogram-4-6-dev.md).

**Что вошло в профиль и нормализатор:**

- T2I: только три верхнеуровневых ключа в порядке `high_level_description`, `style_description`, `compositional_deconstruction`. Поля `aspect_ratio` и `target_canvas`, которые предлагает magic prompt, **не используются**: `caption_verifier` считает их лишними на верхнем уровне.
- `style_description`: `aesthetics`, `lighting`, ровно один из `photo` / `art_style`, `medium`, опционально `color_palette` (≤16, `#RRGGBB`). Для фото порядок `aesthetics, lighting, photo, medium, color_palette`; для не-фото — `aesthetics, lighting, medium, art_style, color_palette`.
- `compositional_deconstruction`: `background`, `elements`. Элемент `obj`: `type, bbox?, desc, color_palette?`; элемент `text`: `type, bbox?, text, desc, color_palette?`. `bbox` — целые `[y_min, x_min, y_max, x_max]` в 0–1000 (y раньше x); палитра элемента ≤5.
- Edit: единственный верхнеуровневый ключ `instruction_caption` с пятью полями в порядке `high_level_instruction`, `content_change_instructions`, `content_that_stay_the_same`, `style_change_instructions`, `style_that_stay_the_same`; записи — только `type` и `desc`. Никаких `bbox`, `target_canvas`, `aspect_ratio`.
- Нормализация в `lib/prompt-builder.mjs`: извлечение первого валидного JSON-объекта из ответа, снятие обёрток и `PROMPT:`, отбрасывание лишних верхнеуровневых полей, восстановление порядка ключей, приведение палитр к верхнему регистру, проверка `bbox`, выбор одного из `photo`/`art_style`, компактный вывод UTF-8 без `\uXXXX`-экранирования. Если JSON не распознан, возвращается очищенный текст-заглушка.
- **Отличие от magic prompt:** их `target_canvas`/`aspect_ratio` игнорируются намеренно; ratio задаётся рантаймом. Если ваша сборка Ideogram ждёт magic-prompt-конверт, проверьте её контракт перед использованием.

### LTX-2.5 (image-to-video / text-to-video)

**Режимы:** `first-frame` (изображение → видео, 1 референс), `text-to-video` (0 референсов). **Язык:** английский; речь, голос и видимый текст сохраняют оригинал. Длительность 6/8/10 секунд.

**Что использовано:**

- Официальные Gemma 4 prompt contracts Lightricks: [image-to-video](https://github.com/Lightricks/LTX-2/blob/fd4ded7f2d88d3da713abcdd4ad41ecc4a9314ca/packages/ltx-core/src/ltx_core/text_encoders/gemma/encoders/prompts/gemma4_i2v_system_prompt.txt), [text-to-video](https://github.com/Lightricks/LTX-2/blob/fd4ded7f2d88d3da713abcdd4ad41ecc4a9314ca/packages/ltx-core/src/ltx_core/text_encoders/gemma/encoders/prompts/gemma4_t2v_system_prompt.txt).
- [SceneWorks → `ltx-2-5.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/ltx-2-5.md) и [документация LTX-2.5](https://docs.ltx.io/models/ltx-2-5).
- Skill [designloves2/ComfyUI-TJ_NODE_STUDIO_ONE → `ltx25prompt`](https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE/blob/9c834c5a0618442c9c9f368d997a6e915892215c/.claude/skills/ltx25prompt/SKILL.md).

**Что вошло в профиль:**

- Один связный абзац 150–220 слов, настоящее время; начинать сразу с действия/видимой детали, без «The scene opens…» и «We see…».
- Для I2V первый кадр — точная первая сцена: субъект, внешность, одежда, окружение, свет и композиция не меняются; затем хронология действия.
- Ровно один тип плана, одна точка зрения и явное движение камеры (или указание, что камера статична). Один непрерывный план, без жёстких склеек.
- Эмоции — через наблюдаемое поведение; реплики — дословно и на языке оригинала; звук, музыка и переходы вплетены в ту же хронику.
- NAG — рантайм-настройка, не поле промпта. Соотношение сторон и длительность задаются в интерфейсе.

### MiniMax H3 (видео) — существующий профиль

Официальная структура H3 (`integrated_multimodal_description`, `overall_soundscape`, `non_diegetic_music`) и full-reference разбор уже были в проекте. Для него добавлена общая подсказка о языке; repair в `normalizeFinalOutput` по-прежнему вставляет имя первого поля только в начало строки `[Shot 1]` и не портит alignment-строку `<Picture 1> (from [Shot 1])`.

## Сводка источников

| Модель | Официальный контракт / гайд | Skill или публичный гайд |
| --- | --- | --- |
| MiniMax H3 Image | [skills/h3-image-prompt-writing](https://github.com/MiniMax-AI/MiniMax-H3-Image/tree/main/skills/h3-image-prompt-writing) | [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/minimax-h3-image.md) |
| FLUX 3 Image Klein | [BFL docs](https://docs.bfl.ai/flux_3/flux3_image_klein) | [flux3-klein](https://github.com/zhiwehu/awesome_dsh_skills/tree/main/skills/flux3-klein), [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/flux3-image-klein.md) |
| Qwen Image 2.1 Turbo | [Alibaba API](https://help.aliyun.cn/zh/model-studio/qwen-image-generation-and-editing-api-reference) | [qwen-image2.1-prompt-writing-skill](https://github.com/0c0/qwen-image2.1-prompt-writing-skill), [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/qwen-image-2-1-turbo.md) |
| Z-Image | [model card](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) | [zimage-prompt-skill](https://github.com/lierkiller/zimage-prompt-skill), [SceneWorks Turbo](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/z-image-turbo.md), [Edit](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/z-image-edit.md) |
| Krea 2 | [Krea 2 technical report](https://www.krea.ai/blog/krea-2-technical-report) | [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/krea-2.md), [krea2-identity-edit](https://github.com/artokun/comfyui-mcp/tree/main/plugin/skills/krea2-identity-edit) |
| Boogu Image Turbo | [official repo](https://github.com/boogu-project/Boogu-Image), [vLLM-Omni recipe](https://github.com/vllm-project/vllm-omni/blob/main/recipes/Boogu/Boogu-Image.md) | [ComfyUI tutorial](https://docs.comfy.org/tutorials/image/boogu/boogu-image-0.1); отдельного prompt-skill нет |
| ERNIE Image Turbo | [model card](https://huggingface.co/baidu/ERNIE-Image-Turbo) | [zstmfhy/ernie-image](https://github.com/zstmfhy/ernie-image), [ernie-image skill](https://github.com/artokun/comfyui-mcp/tree/main/plugin/skills/ernie-image) |
| Ideogram 4.6 Dev | [prompting.md](https://github.com/ideogram-oss/ideogram4.6/blob/8d4685de27e2ba222dee8c757842c923f4cbb67d/docs/prompting.md), [caption_verifier.py](https://github.com/ideogram-oss/ideogram4.6/blob/8d4685de27e2ba222dee8c757842c923f4cbb67d/src/ideogram4/caption_verifier.py) | [scenario-ideogram](https://github.com/scenario-labs/skills/tree/c9006719766142da89925fbad89a5b6dae03f1e2/skills/scenario-ideogram), [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/ideogram-4-6-dev.md) |
| LTX-2.5 | [Gemma 4 I2V contract](https://github.com/Lightricks/LTX-2/blob/fd4ded7f2d88d3da713abcdd4ad41ecc4a9314ca/packages/ltx-core/src/ltx_core/text_encoders/gemma/encoders/prompts/gemma4_i2v_system_prompt.txt), [T2V contract](https://github.com/Lightricks/LTX-2/blob/fd4ded7f2d88d3da713abcdd4ad41ecc4a9314ca/packages/ltx-core/src/ltx_core/text_encoders/gemma/encoders/prompts/gemma4_t2v_system_prompt.txt) | [ltx25prompt](https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE/blob/9c834c5a0618442c9c9f368d997a6e915892215c/.claude/skills/ltx25prompt/SKILL.md), [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/ltx-2-5.md) |

## Что сознательно не сделано

- **Не добавлен `edit` для ERNIE Image Turbo.** Официальные материалы описывают его как text-to-image; denoise-img2img — не инструкционное редактирование.
- **Не добавлен negative prompt для CFG-free профилей.** У Ideogram 4.6, MiniMax H3 Image, FLUX 3 Klein, Krea 2, Z-Image, Boogu и LTX-2.5 поле отсутствует; NAG/negative — настройки рантайма. У Veo, Kling и SDXL negative prompt остался.
- **Не добавлены непроверенные типы edit-задач.** Для Boogu — ровно 1 референс; для Ideogram — официальные `instruction_caption`-схемы; для LTX — `first-frame` и `text-to-video`.
- **Не копировались skills целиком.** В профилях только правила, переписанные под формат AllPrompt Studio и Gemma 4.
- **Не выполнялась генерация в целевых моделях.** AllPrompt Studio пишет промпты; проверка качества в Ideogram/Qwen/FLUX/LTX остаётся на стороне рантайма и пользователя.

## Проверка

- `npm test` — 35 тестов каталога, шаблонов, сборки запросов, нормализации Ideogram, repair-правил, генератора случайных идей, перевода и согласованности версии с changelog.
- `node --test --test-isolation=none tests/catalog.test.mjs tests/prompt-builder.test.mjs tests/random-ideas.test.mjs tests/translation.test.mjs tests/version.test.mjs` — та же проверка там, где среда запрещает дочерние процессы Node.
- Живые генерации новых профилей через Ollama в этой среде не выполнялись: на момент сборки GPU была занята другой генерацией. Проверены сборка запросов, нормализация Ideogram, каталог и интерфейс, включая диалог «Рандом» и блок русского перевода (через подменённые ответы). После освобождения Ollama стоит прогнать по одному запросу на каждый новый профиль и вычитать результат.
