# Skills и официальные гайды, использованные в AllPrompt Studio

Документ фиксирует, какие материалы по промптингу были найдены для новых моделей и как они превращены в профили AllPrompt Studio. Профили в `lib/model-guides.mjs` — самостоятельные системные инструкции для выбранной модели-промптографа, а не копии чужих skills. Ссылки ведут на исходники, по которым сверялись формат, синтаксис и ограничения. Результаты повторного аудита 31.12.2026 и незакрытые пробелы — в [docs/AUDIT.md](AUDIT.md).

## Как отбирались источники

1. Сначала искались **официальные** контракты: system prompts, prompting guides, verifier-скрипты, model cards. Они имеют приоритет над пересказами.
2. Затем — публичные `SKILL.md` и гайды в репозиториях skills/ComfyUI-экосистемы. Они полезны для практических правил, но не считаются официальной спецификацией.
3. Если у модели нет отдельного prompt-skill (Boogu), профиль собран из официального репозитория, рецепта рантайма и туториала ComfyUI. Это явно отмечено ниже.
4. Для Ideogram схема сверена с `caption_verifier.py`, а не только с текстом гайда. Там, где magic prompt и verifier расходятся, приоритет у verifier.
5. В профилях нет negative prompt для CFG-free моделей. Где рантайм поддерживает NAG, это отдельная настройка модели, а не поле промпта.

## Карта моделей

### MiniMax H3 Image

**Режимы:** `create` (текст → изображение), `edit` (в приложении 1–4 референса; официально H3 Image принимает до 16). **Язык:** английский; текст в кадре сохраняет оригинал.

**Что использовано:**

- Официальный skill [MiniMax-AI/MiniMax-H3-Image → `skills/h3-image-prompt-writing/SKILL.md`](https://github.com/MiniMax-AI/MiniMax-H3-Image/tree/main/skills/h3-image-prompt-writing) и его references `t2i-en.txt` и `edit-en.txt`.
- [SceneWorks → `minimax-h3-image.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/minimax-h3-image.md): обзор рантайма, размеры, NAG.

**Что вошло в профиль:**

- Сначала назначение и компоновка, затем субъекты, их связи, свет, материалы и точный текст. Количество, позиции, лево/право, передний/задний план, контакт между людьми и объектами — явно.
- Плотные плакаты и инфографика: сначала регионы и сетка (строки × столбцы), потом наполнение. Каждый требуемый текст цитируется дословно.
- В редактировании: входные изображения — `<Picture 1>`, `<Picture 2>`, …; сохраняемые сущности получают `<Subject N>`; итог описывается как готовый кадр, а не как список команд. Один связный абзац: определения источников → обзор цели и связей → изменения и новые детали.
- Явные исключения пользователя сохраняются как требования, даже если negative-поля нет; в многораундовой правке ставится одна ясная цель на раунд. Если исходного содержимого не остаётся и ни один референс не передаёт свойство, определения источников опускаются и промпт начинается с «The target image».
- NAG не является negative prompt внутри текста; при необходимости включается в рантайме.
- Официальный API по умолчанию расширяет T2I-промпты, а edit-промпты — всегда; локальные веса читают текст как есть. Для точного авторского текста отключайте расширение в API (где доступно) или работайте локально.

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

### FLUX.1 dev

**Режимы:** только `create` (текст → изображение, 0 референсов). **Язык:** английский; точный текст в кадре сохраняет оригинал. **Без negative prompt.**

**Что использовано:**

- [FLUX.1 dev Prompt Guide](https://github.com/SceneWorks/SceneWorks/blob/387d32f4170e24724d88b2435708bd843660f2d7/apps/web/public/prompt-guides/flux-dev.md): natural-language captions, порядок «subject + setting + visual details + style + composition + lighting + text», guidance по умолчанию ~3.5, около 28 шагов, NAG отдельно.
- [Официальная карта модели FLUX.1 dev](https://huggingface.co/black-forest-labs/FLUX.1-dev).
- [Официальный skill Black Forest Labs → `flux-image-best-practices`](https://github.com/black-forest-labs/skills/tree/main/skills/flux-image-best-practices): универсальные правила FLUX — positive-only, subject-first, длина 30–80 слов, важность порядка слов, свет, HEX и типографика. В `flux1-models.md` самого skill нет отдельной секции FLUX.1 dev, поэтому guide SceneWorks остаётся основным для dev-варианта.

**Что вошло в профиль:**

- Естественный абзац на английском, обычно 30–80 слов, вместо списка тегов: сначала субъект и действие, затем среда, стиль/носитель, свет, камера и композиция, материалы, палитра и точный текст. Если стиль сам определяет изображение (ризограф, гуашь), носитель можно назвать первым, но главное — не откладывать субъект в конец.
- Guidance — встроенная настройка FLUX.1 dev (обычно 3.5); NAG при необходимости включается отдельно. Negative-prompt поля нет, поэтому ограничения формулируются положительно.
- Точные надписи — в двойных кавычках, с местом, шрифтом и цветом; в типографической сцене текст выносится ближе к началу, иначе — после визуального описания. HEX используется только для точных цветов, с названием цвета и привязкой к объекту; палитра ограничивается. В промпт не добавляются параметры, seed, шаги и пиксельные размеры.
- **Решение AllPrompt Studio:** только текст в изображение. У FLUX.1 dev нет режима инструкционного редактирования по референсам; для правок пользователь выбирает FLUX.2 klein или FLUX 3 Image Klein.

### FLUX.2 klein

**Режимы:** `create` (0 референсов) и `edit` (1–4 референса). **Язык:** английский; точный текст в кадре сохраняет оригинал. **Без negative prompt.** ID цели — `flux-2`.

**Что использовано:**

- [BFL Knowledge Base: FLUX.2 klein](https://help.bfl.ai/articles/7592221790-how-do-i-generate-quickly-with-flux-2-klein): нарративный промпт вместо списков, детали света/композиции/стиля, отсутствие автоматического апскейла промпта, текст в изображение и редактирование, до 4 референсов, точные hex-цвета, разрешение 64–4MP кратно 16, варианты 4B/9B.
- [BFL docs: FLUX.2 Image Editing](https://docs.bfl.ai/flux_2/flux2_image_editing): общий контракт редактирования, ссылки на референсы и режим `[klein]` для правок.
- [Официальный skill Black Forest Labs → `flux-image-best-practices`](https://github.com/black-forest-labs/skills/tree/main/skills/flux-image-best-practices): `[klein]` — narrative prose, 40–70 слов, front-load субъекта, акцент на свете, до 4 референсов; общие правила i2i/multi-reference (роли, согласование света, явные пространственные связи).
- [SceneWorks → FLUX.2 klein 9B Prompt Guide](https://github.com/SceneWorks/SceneWorks/blob/23a9cccd57429da31cbca5b54b4fb6d0ac862341/apps/web/public/prompt-guides/flux2-klein.md): 4-step distilled, Qwen3-энкодер, natural language, отсутствие negative prompt, NAG отдельно, роли референсов.
- [WAS → FLUX.2 Klein Edit Instruction](https://github.com/WASasquatch/was-node-suite-comfyui/blob/f1bd1a35e1ca125a5337d70d65970ec7b9bdb2f0/modules/data/system_prompts/FLUX/FLUX.2%20Klein%20Edit%20Instruction.md): инструкция в 1–3 предложения, `image 1`–`image 4`, шаблоны «Turn / Replace / Add / Change», явное сохранение и конечное состояние.
- Карты моделей: [FLUX.2-klein-9B](https://huggingface.co/black-forest-labs/FLUX.2-klein-9B), [9B-KV](https://huggingface.co/black-forest-labs/FLUX.2-klein-9b-kv), [4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B).

**Что вошло в профиль:**

- Создание: связный английский нарратив обычно на 40–70 слов, без тегов и пустых quality-бустеров. Впереди — субъект и действие; затем среда, свет, оптика, стиль и текст; точные цвета `#RRGGBB` с названием и объектом, строки в двойных кавычках.
- Правка: 1–3 предложения как описание целевого изображения и его конечного состояния, а не только голая команда. У референсов есть роли: источник (`image 1`), внешность, одежда, объект, фон, стиль. При сборке из нескольких изображений явно задаются источник каждого элемента, его место/глубина и единое направление света; у нескольких персонажей есть привязка к номеру изображения и лево/право.
- Ограничение цели: `create` — 0 референсов, `edit` — 1–4. Это соответствует лимиту klein; общая документация FLUX.2 упоминает больше референсов для других вариантов.
- **Решение AllPrompt Studio:** существующий профиль `flux-2` переименован в FLUX.2 klein, ID сохранён. Старый общий гайд заменён на отдельные гайды для создания и редактирования. 4-step distilled и guidance 1.0 (для distilled-вариантов) остаются настройками рантайма и не попадают в текст промпта.
- **О редактировании:** официальный skill BFL и API-примеры допускают прямые инструкции («Change…», «Add…»), а SceneWorks для локального `Flux2KleinEdit` отдельно предупреждает, что prompt должен описывать целевое изображение, а не быть командой. Профиль AllPrompt следует второму варианту как более безопасному для локального ComfyUI, сохраняя прямые глаголы изменения только вместе с описанием результата.

### Qwen Image 2.1 Turbo

**Режимы:** `create`, `edit` (1–4 референса). **Язык:** английский для описания; точный текст не переводится.

**Что использовано:**

- Skill [0c0/qwen-image2.1-prompt-writing-skill](https://github.com/0c0/qwen-image2.1-prompt-writing-skill) (v1.8.0): t2i-восемь шагов, edit-шесть правил, references по композиции, свету и тексту; лицензия репозитория не указана, поэтому текст skill не копируется и не адаптируется дословно.
- [Alibaba Model Studio: Qwen Image generation and editing API reference](https://www.alibabacloud.com/help/en/model-studio/qwen-image-generation-and-editing-api-reference) и [Qwen-Image-2.1 model card](https://huggingface.co/Qwen/Qwen-Image-2.1).
- [SceneWorks → `qwen-image-2-1-turbo.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/qwen-image-2-1-turbo.md).

**Что вошло в профиль:**

- Для генерации: один длинный английский абзац, обычно 18–22 предложения и 380–500 слов. Открывающая фраза, 8–14 пространственных ориентиров, свет отдельным предложением, итоговая фраза. Числа, позиции, материалы, цветовые зоны и форма действия задаются явно.
- В редактировании: решительная инструкция оператора; первый референс — холст и личность; при нескольких референсах используются `<image1>`, `<image2>`, …; при одном — «the image». Личность берётся из референса, а не переописывается по чертам лица.
- В текст промпта не включаются пропорции, разрешение и пиксели: их задаёт рантайм/первый референс. Negative prompt при CFG=1 пустой, поэтому отдельного поля нет.
- Язык новых надписей решается отдельно от языка инструкции: если пользователь не дал текст/язык — берётся доминирующий язык текста исходного изображения, а при его отсутствии язык брифа; каждая строка в кавычках моноязычна, если двуязычный дизайн не заказан. В групповых сценах профиль следует A/B-наблюдениям 0c0: не делать одного человека одновременно первым субъектом и самым длинным описанием, использовать равные по длине описания и общую физическую опору; для точного числа людей перечислять каждого. При явном запросе прозрачности добавляется «transparent background, alpha channel» — RGBA является официальной возможностью модели.
- **Решение AllPrompt Studio:** официальный Prompt Enhancer возвращает JSON `rewritten_prompt` + `wh_ratio` / `ratio_follow`. Мы не воспроизводим этот JSON-конверт, потому что AllPrompt Studio задаёт соотношение сторон отдельно, а целевые API обычно принимают готовый текст промпта. В профиль перенесены правила письма PE, а не его транспортный формат.
- **Ограничения и рантайм:** официальный API Qwen 2.1 принимает 1–10 референсов и до 4500 токенов промпта; в приложении лимит 4. `prompt_extend` в Alibaba Model Studio по умолчанию включён — для точного авторского промпта его следует отключать. Для edit холст следует `image 1`, а не выбранному в интерфейсе соотношению сторон; это остаётся продуктовым ограничением.

### Z-Image-Turbo

**Режимы:** только `create` (текст → изображение, 0 референсов). **Язык:** английский; текст в кадре сохраняет оригинал, модель поддерживает китайский и английский текст. **Без negative prompt.**

**Что использовано:**

- [Tongyi-MAI/Z-Image](https://github.com/Tongyi-MAI/Z-Image), [Z-Image-Turbo model card](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo), [официальный prompt enhancer](https://huggingface.co/spaces/Tongyi-MAI/Z-Image-Turbo/blob/main/pe.py).
- [Alibaba Model Studio: Z-Image API reference](https://www.alibabacloud.com/help/en/model-studio/z-image-api-reference): лимит 800 символов, языки Chinese/English, `prompt_extend` по умолчанию `false`, собственные ограничения размеров.
- [SceneWorks → `z-image-turbo.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/z-image-turbo.md) и Skill [lierkiller/zimage-prompt-skill](https://github.com/lierkiller/zimage-prompt-skill) (шесть блоков, замена тегов предложениями; лицензия репозитория не указана, поэтому текст skill не копируется).

**Что вошло в профиль:**

- Генерация: субъект → действие → среда → важные детали → стиль → камера/композиция → свет → текст. Английский промпт 80–130 слов; для Model Studio — не более 800 символов. Официальный PE для сложных/информационных задач сначала решает логику и факты, затем описывает готовый кадр; метафоры и quality-теги вроде «8K» не используются.
- Danbooru-теги из брифа переводятся в описательные фразы. Aspect ratio, разрешение и negative prompt в текст не добавляются.
- **Z-Image-Edit в профиль не входит:** на 31.12.2026 официальный model zoo помечает его как «To be released», публичной карточки весов на Hugging Face нет. Профиль остаётся только `create`; SceneWorks-гайд `z-image-edit.md` не используется как источник для доступной функции.

### Krea 2 (Turbo/Raw; community Krea2Edit)

**Режимы:** `create`; `edit` — community Krea2Edit, 1–2 референса. **Язык:** любой; для промпта рекомендуется английский. Turbo CFG-free; Raw использует CFG.

**Что использовано:**

- Официальный репозиторий [krea-ai/krea-2](https://github.com/krea-ai/krea-2): [docs/prompting.md](https://github.com/krea-ai/krea-2/blob/main/docs/prompting.md), [docs/expansion.txt](https://github.com/krea-ai/krea-2/blob/main/docs/expansion.txt), [README](https://github.com/krea-ai/krea-2/blob/main/README.md), [технический отчёт](https://www.krea.ai/blog/krea-2-technical-report) и [API overview](https://www.krea.ai/docs/developers/krea-2/overview).
- [SceneWorks → `krea-2.md`](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/krea-2.md), [rakshazi/krea2-prompting](https://github.com/rakshazi/krea2-prompting) (наблюдения по Turbo/тексту/референсам), [artokun/comfyui-mcp → `krea2-identity-edit`](https://github.com/artokun/comfyui-mcp/tree/main/plugin/skills/krea2-identity-edit) и community-проект [lbouaraba/comfyui-krea2edit](https://github.com/lbouaraba/comfyui-krea2edit) (Identity Edit V2 и General Edit V2).

**Что вошло в профиль:**

- Создание: natural-language промпт; длинные детальные описания дают лучший результат, 35–100 слов достаточно для простой сцены. Субъект и главное — в начало; свет, камера/оптика, материал, палитра и стиль — дальше. Запрещены пустые quality-слова и выдуманные детали, не поддержанные брифом; medium и один–два абзаца сохраняются.
- Текст: цитаты в двойных кавычках, короткие плоские надписи перед камерой; для длинного текста/сложных экранов профиль советует сверстать текст отдельно. Учитывается склонность Krea дублировать неучтённые объекты.
- **Официального instruction-редактирования у Krea 2 нет** — это отдельная Krea 3. Режим `edit` опирается на community Krea2Edit (ComfyUI/LoRA): не более двух референсов. Для outfit swap/identity image 1 — субъект, image 2 — одежда/объект; для person-into-scene порядок может быть image 1 = сцена, image 2 = человек. General Edit: image 1 — редактируемое изображение, image 2 необязателен. Порядок задаёт установленный workflow.
- Turbo CFG-free (ComfyUI CFG 1.0), негативные формулировки слабы; Raw и CFG 3–4 в community-правке могут использовать короткий negative prompt в рантайме, но профиль возвращает только положительный промпт. Официальный style transfer Krea 2 (до 10 style-референсов) отдельной задачей приложения не оформлен.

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
- Ориентир по длине: английский вариант — примерно 180–320 слов; китайский — 400–800 китайских знаков (по официальному skill и его выборке из 271 промпта). Профиль просит цвета и материалы конкретными названиями (Tiffany blue, терракота, брашированная латунь), а не «синий» или «металл».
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
- По `caption_verifier` поля `high_level_description` и `style_description` проверяются только при наличии, а `compositional_deconstruction` обязателен. Нормализатор сохраняет отсутствие необязательных полей и не выдумывает `medium: "photograph"` / `art_style: "photograph"`, если модель их не вернула.
- **Отличие от magic prompt:** их `target_canvas`/`aspect_ratio` игнорируются намеренно; ratio задаётся рантаймом. Если ваша сборка Ideogram ждёт magic-prompt-конверт, проверьте её контракт перед использованием.

### MOSS-Image

**Режимы:** только `create` (текст → изображение, 0 референсов). **Язык:** английский для промпта; точный текст в кадре сохраняет оригинал. **Negative prompt поддерживается.**

**Что использовано:**

- [OpenMOSS/MOSS-Image](https://github.com/OpenMOSS/MOSS-Image): архитектура Qwen3.5-9B (текстовый энкодер) + 5B single-stream DiT, варианты Base/SFT, поддержка natural language, Danbooru-тегов и JSON-раскладок.
- [USERGUIDE.md](https://github.com/OpenMOSS/MOSS-Image/blob/main/USERGUIDE.md): рекомендуемые настройки (1M/1.5M/2M пикселей, диапазон 0.25M–4M; шагов ≥50; CFG 3.0 при диапазоне 3–6; shift 5.0; Euler; SLG) и официальная база negative prompt.
- [README.md](https://github.com/OpenMOSS/MOSS-Image/blob/main/README.md), карты моделей [Base](https://huggingface.co/OpenMOSS-Team/MOSS-Image-Base) и [SFT](https://huggingface.co/OpenMOSS-Team/MOSS-Image-SFT).
- Официальный [MOSS-Image Prompt Enhancer](https://github.com/OpenMOSS/MOSS-Image/blob/main/skills/moss-image-prompt-enhancer/SKILL.md) и [prompt_defaults.txt](https://github.com/OpenMOSS/MOSS-Image/blob/main/assets/prompt_defaults.txt): выбор caption или Layout, English prose по умолчанию, сохранение видимого текста, отказ от лишних quality-тегов в прозе, позитивный префикс `best quality, masterpiece` и официальная negative-база в дефолтном Gradio-пресете. Layout описан в [references/layout.md](https://github.com/OpenMOSS/MOSS-Image/blob/main/skills/moss-image-prompt-enhancer/references/layout.md) и в USERGUIDE.
- [Moeblack/moss-image-prompt-skill](https://github.com/Moeblack/moss-image-prompt-skill) (CC BY-NC-ND 4.0) — только как публичный ориентир по общим принципам. Текст skill не копировался и не адаптировался; профиль написан заново по официальному user guide и общим правилам промптинга.

**Что вошло в профиль:**

- Плотное английское caption-описание: носитель/стиль и свет, затем среда, субъект и действие, одежда и материалы, детали, точный текст. Отдельно оговорены многолюдные сцены и разделение персонажей по абзацам.
- Точный текст — в двойных кавычках, с реальными переносами строк, местом, иерархией и шрифтом. Язык текста в кадре сохраняется. Кавычки в брифе считаются видимой надписью только тогда, когда это действительно текст для рендера; для дизайна пишется реальная копия, без placeholder-фраз, и не переносятся чужие имена/водяные знаки из референса.
- Negative prompt: официальная база `nsfw, worst quality, bad anatomy, watermark, jpeg artifact` плюс только конкретные дефекты сцены. В приложении профиль помечен как поддерживающий negative prompt, и для него включён соответствующий контракт вывода и подсказка в системном запросе.
- Если пользователь даёт Danbooru-теги, профиль ставит их в начало в порядке quality → score → meta → year → character → series → artist → general; в tag-режиме quality-термины идут первыми (например, `best quality, highres`). Обычная сцена пишется прозой без «свалки» quality-слов и случайных тегов.
- Настройки генерации (размеры, шаги, CFG, shift, SLG) остаются в рантайме и не добавляются в текст промпта.
- **Решение AllPrompt Studio:** только `create`. В официальных материалах редактирование по референсам (R2I) указано как будущее направление, поэтому режим `edit` не имитируется. Официальный prompt enhancer умеет и caption, и Layout; в приложении пока выведен только caption (текстовый positive + negative), без JSON-раскладки и её координат.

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

### Wan 3.0

**Режимы:** `text-to-video`, `first-frame`, `first-last`, `reference` (в приложении — только изображения, 1–4; официальный reference-режим принимает до 10 изображений, 5 видео и 5 аудио). **Язык:** английский промпт (модель также понимает китайский); реплики и видимый текст сохраняют язык оригинала. **Длительность:** 2–30 с в API; в интерфейсе — быстрые варианты 2–30 с. **Звук:** нативный, по умолчанию включён.

**Что использовано:**

- [Wan3.0 Video Generation Prompt Guide](https://www.alibabacloud.com/help/en/model-studio/wan3-video-generation-prompt-guide): формула «общее описание → Shot N с таймкодом → диалог → звук/BGM → стиль → negative prompt list», мультишотерные интервалы 2–5 с без разрывов, ссылки `Image N` по порядку загрузки, реплики в формате «speaker says: "…"», звук и BGM как части промпта.
- [Wan3.0 Video Generation API Reference](https://www.alibabacloud.com/help/en/model-studio/wan3-video-generation-api-reference): 2–30 с, 30 fps, 480P/720P/1080P, `ratio` `adaptive` или 21:9, 16:9, 4:3, 1:1, 3:4, 9:16; `audio` по умолчанию `true`; `prompt_extend` по умолчанию `true`; prompt до 20 000 символов; лимиты медиа. На 31.12.2026 API помечен как preview.
- [AtlasCloudAI/awesome-wan-3.0-prompts](https://github.com/AtlasCloudAI/awesome-wan-3.0-prompts) — community-подборка примеров из официального креаторского гайда; использована только для сверки структуры мультишотов и reference-примеров, не копировалась. Официальный prompt optimization skill `/wan3-pe` доступен в архиве, но в проекте не подключался.

**Что вошло в профиль:**

- Два системных гайда: базовый для текста → видео, первого кадра и первого + последнего кадра; отдельный reference-гайд для `Image N`. В ключевых режимах изображения — точные первый и/или последний кадр, поэтому модель не должна придумывать им метки `Image 1` / `Picture 1`.
- Мультишоты: `Shot 1 (00:00-00:03): …`, последовательные интервалы 2–5 с, сквозная непрерывность без разрывов и перекрытий; для одного плана — явное «Generate single shot.» / «One continuous shot.». В каждом плане — масштаб, камера, субъект, действие, среда и свет; камера пишется простыми словами, статичный кадр — явно.
- Речь и звук: `speaker says: "…"`, отдельные реплики, «No dialogue.» при отсутствии речи, конкретные звуки действия и BGM через инструменты/темп/настроение либо «No BGM.». Видео- и аудио-референсы в приложении не принимаются, поэтому профиль запрещает выдумывать `Video N` / `Audio N` и обещать перенос голоса или движения из отсутствующих файлов.
- Ограничения: в интерфейсе только `text-to-video`, `first-frame`, `first-last` и `reference` по изображениям; `last-frame` отдельно, видео/аудио-референсы, видеоредактирование и продление не выведены. Официальный reference-режим шире лимита приложения.
- Negative prompt: отдельного API-поля нет; официальный гайд пишет `Negative prompt list:` внутри промпта. У цели `supportsNegative: false` и `inlineNegative: true`: prompt-builder явно разрешает встроенную строку, а проверка промпта не считает её ошибкой; отдельное поле negative при этом не выводится. При наличии отдельного negative-поля проверка предупреждает.
- Рантайм-параметры (разрешение, `audio`, `prompt_extend`, seed, `ratio`) в промпт не попадают; памятка запуска показывает их отдельно.
- Шаблон «Поезд в снежную ночь» — 15 секунд, два плана, реплика и звук.

### MiniMax H3 (видео) — существующий профиль

Официальная структура H3 (`integrated_multimodal_description`, `overall_soundscape`, `non_diegetic_music`) и full-reference разбор уже были в проекте. Для него добавлена общая подсказка о языке; repair в `normalizeFinalOutput` по-прежнему вставляет имя первого поля только в начало строки `[Shot 1]` и не портит alignment-строку `<Picture 1> (from [Shot 1])`.

## Сводка источников

| Модель | Официальный контракт / гайд | Skill или публичный гайд |
| --- | --- | --- |
| MiniMax H3 Image | [skills/h3-image-prompt-writing](https://github.com/MiniMax-AI/MiniMax-H3-Image/tree/main/skills/h3-image-prompt-writing) | [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/minimax-h3-image.md) |
| FLUX 3 Image Klein | [BFL docs](https://docs.bfl.ai/flux_3/flux3_image_klein) | [flux3-klein](https://github.com/zhiwehu/awesome_dsh_skills/tree/main/skills/flux3-klein), [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/flux3-image-klein.md) |
| FLUX.1 dev | [HF model card](https://huggingface.co/black-forest-labs/FLUX.1-dev), [BFL flux-image-best-practices](https://github.com/black-forest-labs/skills/tree/main/skills/flux-image-best-practices) | [SceneWorks flux-dev.md](https://github.com/SceneWorks/SceneWorks/blob/387d32f4170e24724d88b2435708bd843660f2d7/apps/web/public/prompt-guides/flux-dev.md) |
| FLUX.2 klein | [BFL help](https://help.bfl.ai/articles/7592221790-how-do-i-generate-quickly-with-flux-2-klein), [editing docs](https://docs.bfl.ai/flux_2/flux2_image_editing), [BFL flux-image-best-practices](https://github.com/black-forest-labs/skills/tree/main/skills/flux-image-best-practices), [HF 9B](https://huggingface.co/black-forest-labs/FLUX.2-klein-9B), [HF 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) | [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/23a9cccd57429da31cbca5b54b4fb6d0ac862341/apps/web/public/prompt-guides/flux2-klein.md), [WAS edit instruction](https://github.com/WASasquatch/was-node-suite-comfyui/blob/f1bd1a35e1ca125a5337d70d65970ec7b9bdb2f0/modules/data/system_prompts/FLUX/FLUX.2%20Klein%20Edit%20Instruction.md) |
| Qwen Image 2.1 Turbo | [Alibaba API](https://www.alibabacloud.com/help/en/model-studio/qwen-image-generation-and-editing-api-reference), [model card](https://huggingface.co/Qwen/Qwen-Image-2.1) | [qwen-image2.1-prompt-writing-skill](https://github.com/0c0/qwen-image2.1-prompt-writing-skill), [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/qwen-image-2-1-turbo.md) |
| Z-Image-Turbo | [model repo](https://github.com/Tongyi-MAI/Z-Image), [model card](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo), [API](https://www.alibabacloud.com/help/en/model-studio/z-image-api-reference) | [zimage-prompt-skill](https://github.com/lierkiller/zimage-prompt-skill), [SceneWorks Turbo](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/z-image-turbo.md); Z-Image-Edit не выпущен |
| Krea 2 | [official repo](https://github.com/krea-ai/krea-2), [prompting.md](https://github.com/krea-ai/krea-2/blob/main/docs/prompting.md), [technical report](https://www.krea.ai/blog/krea-2-technical-report) | [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/krea-2.md), [krea2-prompting](https://github.com/rakshazi/krea2-prompting), [Krea2Edit (community)](https://github.com/lbouaraba/comfyui-krea2edit) |
| Boogu Image Turbo | [official repo](https://github.com/boogu-project/Boogu-Image), [vLLM-Omni recipe](https://github.com/vllm-project/vllm-omni/blob/main/recipes/Boogu/Boogu-Image.md) | [ComfyUI tutorial](https://docs.comfy.org/tutorials/image/boogu/boogu-image-0.1); отдельного prompt-skill нет |
| ERNIE Image Turbo | [model card](https://huggingface.co/baidu/ERNIE-Image-Turbo) | [zstmfhy/ernie-image](https://github.com/zstmfhy/ernie-image), [ernie-image skill](https://github.com/artokun/comfyui-mcp/tree/main/plugin/skills/ernie-image) |
| Ideogram 4.6 Dev | [prompting.md](https://github.com/ideogram-oss/ideogram4.6/blob/8d4685de27e2ba222dee8c757842c923f4cbb67d/docs/prompting.md), [caption_verifier.py](https://github.com/ideogram-oss/ideogram4.6/blob/8d4685de27e2ba222dee8c757842c923f4cbb67d/src/ideogram4/caption_verifier.py) | [scenario-ideogram](https://github.com/scenario-labs/skills/tree/c9006719766142da89925fbad89a5b6dae03f1e2/skills/scenario-ideogram), [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/ideogram-4-6-dev.md) |
| MOSS-Image | [OpenMOSS repo](https://github.com/OpenMOSS/MOSS-Image), [USERGUIDE](https://github.com/OpenMOSS/MOSS-Image/blob/main/USERGUIDE.md), [official Prompt Enhancer](https://github.com/OpenMOSS/MOSS-Image/blob/main/skills/moss-image-prompt-enhancer/SKILL.md), [Base](https://huggingface.co/OpenMOSS-Team/MOSS-Image-Base), [SFT](https://huggingface.co/OpenMOSS-Team/MOSS-Image-SFT) | [moss-image-prompt-skill](https://github.com/Moeblack/moss-image-prompt-skill) (CC BY-NC-ND 4.0; только общие принципы) |
| LTX-2.5 | [Gemma 4 I2V contract](https://github.com/Lightricks/LTX-2/blob/fd4ded7f2d88d3da713abcdd4ad41ecc4a9314ca/packages/ltx-core/src/ltx_core/text_encoders/gemma/encoders/prompts/gemma4_i2v_system_prompt.txt), [T2V contract](https://github.com/Lightricks/LTX-2/blob/fd4ded7f2d88d3da713abcdd4ad41ecc4a9314ca/packages/ltx-core/src/ltx_core/text_encoders/gemma/encoders/prompts/gemma4_t2v_system_prompt.txt) | [ltx25prompt](https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE/blob/9c834c5a0618442c9c9f368d997a6e915892215c/.claude/skills/ltx25prompt/SKILL.md), [SceneWorks](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/ltx-2-5.md) |
| Wan 3.0 | [Wan3.0 prompt guide](https://www.alibabacloud.com/help/en/model-studio/wan3-video-generation-prompt-guide), [Wan3.0 API reference](https://www.alibabacloud.com/help/en/model-studio/wan3-video-generation-api-reference) | [awesome-wan-3.0-prompts](https://github.com/AtlasCloudAI/awesome-wan-3.0-prompts) (community; только сверка структуры) |

## Что сознательно не сделано

- **Не добавлен `edit` для ERNIE Image Turbo, FLUX.1 dev и MOSS-Image.** Официальные материалы описывают их как text-to-image; denoise-img2img — не инструкционное редактирование. У MOSS-Image работа по референсам указана как будущее направление. **Z-Image-Edit убран из Z-Image:** на 31.12.2026 официальный model zoo помечает его «To be released», публичной карточки весов нет.
- **Krea 2 edit — не официальный режим.** Официальный Krea 2 не заявляет instruction-editing (официальное редактирование инструкциями относится к Krea 3); режим `edit` в приложении — community Krea2Edit с 1–2 референсами. Официальный style transfer Krea 2 (style-референсы) не оформлен отдельной задачей.
- **Не добавлен отдельный negative prompt для CFG-free профилей.** У Ideogram 4.6, MiniMax H3 Image, FLUX 3 Klein, FLUX.1 dev, FLUX.2 klein, Krea 2 (Turbo), Z-Image, Boogu и LTX-2.5 поле отсутствует; NAG/negative — настройки рантайма. Krea 2 Raw и community Krea2Edit с CFG 3–4 могут использовать короткий negative prompt в своём рантайме, но профиль остаётся положительным. У Veo, Kling, SDXL и MOSS-Image negative prompt есть; для MOSS-Image используется официальная база. У Wan 3.0 отдельного поля нет, но официальный `Negative prompt list` встроен в основной промпт.
- **Не добавлены непроверенные типы edit-задач.** Для Boogu — ровно 1 референс; для Ideogram — официальные `instruction_caption`-схемы; для FLUX.2 klein — `create` без референсов и `edit` 1–4; для FLUX.1 dev и MOSS-Image — только `create`; для Z-Image — только `create`; для Krea2Edit — 1–2; для LTX — `first-frame` и `text-to-video`.
- **Не перенесены все возможности рантаймов.** MiniMax H3 Image и Qwen официально принимают больше референсов, чем лимит приложения (4); у Qwen API возможен `prompt_extend`, у MiniMax API — prompt enhancement (T2I по умолчанию, edit всегда), у MOSS-Image — экспериментальный JSON Layout. У Wan 3.0 официально доступны видео- и аудио-референсы, видеоредактирование и продление, а также 10 reference-изображений; в приложении — только изображения (до 4) и четыре режима. Это описано в ограничениях и в [docs/AUDIT.md](AUDIT.md), но не добавлено как новые UI-режимы.
- **Legacy-профили изображений не переписаны в 1.4.0.** Midjourney, GPT Image, Nano Banana, SDXL и Seedream отстают от актуальных версий и лимитов; видеопрофили Veo, Sora, Kling, Runway и Seedance проверены, критические ложные режимы исправлены, но часть расширенных возможностей остаётся в бэклоге. Полный список — в [docs/AUDIT.md](AUDIT.md).
- **Не копировались skills целиком.** В профилях только правила, переписанные под формат AllPrompt Studio и Gemma 4.
- **Не выполнялась генерация в целевых моделях.** AllPrompt Studio пишет промпты; проверка качества в Ideogram/Qwen/FLUX/MOSS/LTX остаётся на стороне рантайма и пользователя.

## Проверка

- `npm test` — 107 тестов каталога, шаблонов, сборки запросов, negative prompt MOSS-Image, нормализации Ideogram (включая отсутствующий необязательный `style_description`), repair-правил, генератора случайных идей и замков, сценария обучения, подписи выбранной модели-промптографа, перевода, видеорежимов, Wan 3.0, памяток запуска, проверки промпта и согласованности версии с changelog.
- `node --test --test-isolation=none tests/catalog.test.mjs tests/prompt-builder.test.mjs tests/random-ideas.test.mjs tests/model-label.test.mjs tests/translation.test.mjs tests/version.test.mjs tests/runtime-hints.test.mjs tests/prompt-check.test.mjs tests/onboarding.test.mjs` — та же проверка там, где среда запрещает дочерние процессы Node.
- Браузерная проверка с подменённой Ollama: прохождение и предупреждение проверки промпта, авто-раскрытие замечаний, пять замков в create и четыре в edit, сохранение света при четырёх переигровках, режимы и памятка Wan 3.0, автообучение и справка, условные шаги референсов и результата; ошибок консоли и страницы нет. Живые генерации через Ollama и целевые модели, включая Wan 3.0, не выполнялись. После освобождения Ollama стоит прогнать по одному запросу на каждый новый профиль и вычитать результат.
