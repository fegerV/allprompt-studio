# Аудит prompt-скиллов и профилей — 31.12.2026

Повторная проверка после релиза 1.3.0. Сверены профили из `lib/model-guides.mjs`, legacy-гайды в `lib/catalog.mjs`, метаданные задач и нормализатор Ideogram с официальными документами, model cards и prompt-скиллами на GitHub. Целевые модели не запускались: выводы основаны на документации, исходниках скиллов и тестах.

**Короткий ответ:** не все правила были учтены. Основные профили письма (FLUX, MOSS, Qwen, MiniMax, ERNIE, Ideogram) и критические несоответствия возможностей исправлены в 1.4.0. Legacy-профили изображений (Midjourney, GPT Image, Nano Banana, SDXL, Seedream) и часть расширенных видеорежимов остаются темой следующего прохода; конкретные пробелы перечислены ниже.

## Критические исправления 1.4.0

| Область | Что было не так | Что сделано |
| --- | --- | --- |
| Z-Image | Профиль предлагал `edit` 1–4 по Z-Image-Edit, хотя официальный model zoo помечает его «To be released», а публичной карточки весов нет | Режим `edit` убран, профиль только `create`; язык — английский; учтён лимит 800 символов для Alibaba Model Studio; шаблон Z-Image переделан под генерацию |
| Krea 2 | «Krea Edit / Identity Edit» выглядели официальными режимами с 1–4 референсами | `edit` явно помечен как community Krea2Edit, лимит снижен до 1–2; порядок зависит от сценария (outfit swap vs person-into-scene); официальный style transfer не выдаётся за edit |
| Runway Gen-4 | Предлагались text-to-video и референсы | Оставлен только Image→Video: Gen-4 требует входное изображение; добавлен отсутствовавший aspect 3:4 |
| Kling 2.5 | Предлагался мультиреференсный режим | Режим убран: официальный Kling 2.5 поддерживает текст→видео и первый кадр; first+last пока не выведен отдельной задачей |
| FLUX.1 dev / FLUX.2 klein | Не хватало длины, приоритета порядка слов, правил типографики и HEX; правка FLUX.2 была только инструкционной | Добавлены BFL-правила (30–80 / 40–70 слов, front-load, HEX с названием цвета и объектом, ранний текст для типографики); правка FLUX.2 описывает целевую картинку, с оговоркой о различии локального `Flux2KleinEdit` и API |
| FLUX 3 Image Klein | Гайд требовал английский, хотя цель разрешала любой язык | Гайд следует выбранному языку; английский рекомендован как более точный |
| MOSS-Image | Не использовался официальный Prompt Enhancer; tag-режим и caption/Layout были смешаны | Добавлены официальные правила: caption для обычных сцен, quality-префикс для тегов, цитаты только для видимого текста, запрет placeholder-копий; Layout JSON честно не выведен в UI |
| Qwen Image 2.1 Turbo | Не хватало языка новых надписей, групповых сцен, RGBA и рантайм-оговорок | Добавлены fallback языка текста и моноязычность строк, A/B-правила равных групп, явный RGBA-триггер; отмечены лимит 1–10 референсов, `prompt_extend` и следование холста за `image 1` |
| MiniMax H3 Image | Не было явных исключений, одного шага правки и случая без исходного содержимого | Добавлены; также отмечены до 16 официальных референсов и расширение промпта в официальном API |
| ERNIE Image Turbo | Мало конкретики по цвету и материалу | Добавлены требования конкретных цветов и материалов |
| Ideogram 4.6 Dev | Нормализатор выдумывал `style_description` с `photograph`/`art_style: photograph`, если модель его не вернула | Нормализатор сохраняет отсутствие необязательных полей; добавлен тест |
| Видео | Sora 2 не имел 16/20 с и блока Dialogue; MiniMax H3 — всего 4–15 с и image-only Ref2VA без пометки | Sora 2 расширен, добавлен Dialogue-блок; H3 получил 7/9/11/13/14 с, камерную лексику, `(S1,S2)` и явную пометку «Референсы (изображения)» |

## Что остаётся ограничением приложения

- **Лимит референсов — 4** в UI, хотя официальные API принимают больше: MiniMax H3 Image — до 16, Qwen 2.1 — до 10, FLUX 3 Klein — до 10, MOSS-Image — без такого же лимита. Krea2Edit ограничен двумя.
- **MOSS-Image Layout JSON** (экспериментальная раскладка с `items` и `bbox`) не выведен: доступен только caption + negative prompt.
- **Krea 2:** официальный style transfer (style-референсы) не оформлен отдельной задачей; `edit` — community-проект. Raw/CFG 3–4 может использовать короткий negative, но профиль положительный.
- **Официальные API могут переписывать готовый промпт:** MiniMax H3 Image — T2I по умолчанию, edit всегда; Qwen 2.1 — `prompt_extend` по умолчанию. Для точного контроля отключайте расширение, где доступно, или используйте локальный запуск.
- **Qwen edit и aspect:** холст следует `image 1`; выбор aspect в интерфейсе не может гарантировать другой холст в API.
- **Z-Image-Edit** не выпущен; профиль вернётся, когда появятся публичные веса.
- **Видео:** не выведены Kling first+last, Veo first+last и ограничение reference-режима 8 секундами, LTX last-frame/first+last, Sora character references (Characters API), Seedance 2.0-специфичный синтаксис `{}`/`<>`/`()`/`[]` и мультимодальные ссылки. H3 Ref2VA в приложении принимает только изображения, хотя официально доступны видео и аудио.
- **Seedance** остаётся немаркированным по версии; официальный Seedance 2.0 (4–15 с, до 15 референсов, Shot-структура) шире текущего профиля. Это отдельная миграция таргета, а не просто правка текста.

## Legacy-профили изображений: что требует следующего прохода

Эти профили не переписывались в 1.4.0: они давно не были привязаны к официальным prompt-скиллам и требуют отдельного продуктового решения по версиям и лимитам.

- **Midjourney:** актуальны V9 и Edit Model; нужны инструкционные правки, `--no`/`--sref`/`--ar` в edit, лимит 4 референса; текущий гайд описывает старую логику «перевести референс в слова».
- **GPT Image:** официальные материалы уже про 2.5/2.6; нужны intended use, labeled sections, явные exclusions, spell-by-letter, `Image N`, до 16 референсов, а запрет любых отрицаний устарел.
- **Nano Banana:** актуальна 3-я версия; до 14 референсов, 10 пропорций, слои сзади вперёд, маски, 2K/4K для текста; текущий профиль использует старый `Reference 1`.
- **Stable Diffusion XL:** CLIP-энкодер англоязычный — нужен `forceEnglish`; create без референсов, edit — один init-image/img2img, а не 1–4 instruction-edit; negative стоит сократить, веса `(x:1.2)` — синтаксис конкретного рантайма.
- **Seedream:** нужна версия (4.0–5.5), 10–14 референсов, 21:9, серии до 15 изображений, более широкий объём промпта и роли `image 1`/`图一`.
- **universal-image:** оставить как fallback, но считать лимиты и negative настройками рантайма, а не свойствами модели.

## Дополнение 1.5.0 — Wan 3.0

31.12.2026 добавлен профиль **Wan 3.0** по официальным [prompt guide](https://www.alibabacloud.com/help/en/model-studio/wan3-video-generation-prompt-guide) и [API reference](https://www.alibabacloud.com/help/en/model-studio/wan3-video-generation-api-reference). На эту дату API помечен как preview.

- **В приложении выведены:** текст → видео, первый кадр, первый + последний кадр и reference по изображениям (1–4, `Image N`). Официально reference-режим принимает до 10 изображений, 5 видео и 5 аудио; видео-/аудио-референсы, видеоредактирование, продление и отдельный `last-frame` в интерфейс не добавлены.
- **Длительность и параметры:** API принимает целое 2–30 с (по умолчанию 5 с), 30 fps, 480P/720P/1080P (по умолчанию 1080P), `ratio` `adaptive` или 21:9, 16:9, 4:3, 1:1, 3:4, 9:16. В интерфейсе — быстрые варианты 2–30 с; разрешение, `audio`, `prompt_extend`, seed и `ratio` не входят в промпт.
- **Звук:** нативный, `audio: true` по умолчанию. Профиль описывает диалоги, звук и BGM в тексте; отключение дорожки — параметр API, не промпт.
- **Negative prompt:** отдельного поля в API нет; официальный гайд включает `Negative prompt list:` в основной промпт. Цель помечена `supportsNegative: false` и `inlineNegative: true`; output contract разрешает встроенную строку, проверка промпта не выдаёт за неё предупреждение.
- **Prompt limit:** до 20 000 символов; `prompt_extend` по умолчанию включён, для точного авторского текста его стоит отключать.
- **Осталось в бэклоге:** видео-/аудио-референсы, document/web link, video editing и extension, `audio: false`, выбор разрешения, `ratio: adaptive` как явный контрол, `prompt_extend` и seed в интерфейсе. Это соответствует текущей архитектуре: приложение принимает только изображения-референсы и не запускает целевые модели.

## Проверка

- 107 автотестов (`npm test`): каталог, шаблоны, сборка запросов, negative prompt MOSS-Image, Ideogram JSON, подпись модели-промптографа, случайные идеи и замки, памятки запуска, проверка промпта, сценарий обучения, перевод, видеорежимы, Wan 3.0 и changelog.
- UI-проверка: фильтр «Редактирование» содержит 13 целей; Z-Image — только `create` с английским языком; Krea 2 — community `edit` 1–2; Runway — только Image→Video; Kling — без референсов; H3 — пометка «Референсы (изображения)». В 1.5.0 проверены замки, проверка промпта, памятки и Wan 3.0; в 1.6.0 — автообучение, справка, подсветка шагов, условные шаги референсов/результата и повторный запуск.
- Живые генерации через Ollama и в целевых моделях не выполнялись; сборка промптов проверена без запуска моделей. Скриншоты документации обновлены под 1.6.0.

## Лицензии и копирование

Тексты скиллов не копируются в профили: они переписаны как самостоятельные системные инструкции. В частности, `Moeblack/moss-image-prompt-skill` распространяется под CC BY-NC-ND 4.0 и используется только как ориентир по общим принципам; `0c0/qwen-image2.1-prompt-writing-skill` и `lierkiller/zimage-prompt-skill` не имеют явной лицензии на весь репозиторий; SceneWorks-гайды — AGPL-3.0. Для юридически значимых решений по лицензиям моделей и весов нужна отдельная проверка.

## Основные источники

- FLUX: [BFL flux-image-best-practices](https://github.com/black-forest-labs/skills/tree/main/skills/flux-image-best-practices), [SceneWorks flux-dev](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/flux-dev.md), [SceneWorks flux2-klein](https://github.com/SceneWorks/SceneWorks/blob/main/apps/web/public/prompt-guides/flux2-klein.md), [FLUX.1 dev card](https://huggingface.co/black-forest-labs/FLUX.1-dev), [FLUX.2 klein 9B](https://huggingface.co/black-forest-labs/FLUX.2-klein-9B), [FLUX.2 klein 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B).
- MiniMax: [H3 Image prompt skill](https://github.com/MiniMax-AI/MiniMax-H3-Image/tree/main/skills/h3-image-prompt-writing), [H3 video prompt skill](https://github.com/MiniMax-AI/MiniMax-H3/tree/main/skills/h3-prompt-writing).
- MOSS-Image: [official repo](https://github.com/OpenMOSS/MOSS-Image), [USERGUIDE](https://github.com/OpenMOSS/MOSS-Image/blob/main/USERGUIDE.md), [Prompt Enhancer](https://github.com/OpenMOSS/MOSS-Image/blob/main/skills/moss-image-prompt-enhancer/SKILL.md), [prompt defaults](https://github.com/OpenMOSS/MOSS-Image/blob/main/assets/prompt_defaults.txt).
- Qwen: [API reference](https://www.alibabacloud.com/help/en/model-studio/qwen-image-generation-and-editing-api-reference), [model card](https://huggingface.co/Qwen/Qwen-Image-2.1), [0c0 prompt skill](https://github.com/0c0/qwen-image2.1-prompt-writing-skill).
- Z-Image: [official repo](https://github.com/Tongyi-MAI/Z-Image), [Turbo card](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo), [official PE](https://huggingface.co/spaces/Tongyi-MAI/Z-Image-Turbo/blob/main/pe.py), [API reference](https://www.alibabacloud.com/help/en/model-studio/z-image-api-reference).
- Krea 2: [official repo](https://github.com/krea-ai/krea-2), [prompting.md](https://github.com/krea-ai/krea-2/blob/main/docs/prompting.md), [expansion.txt](https://github.com/krea-ai/krea-2/blob/main/docs/expansion.txt), [Krea2Edit](https://github.com/lbouaraba/comfyui-krea2edit).
- Видео: [Runway Gen-4](https://help.runwayml.com/hc/en-us/articles/37327109429011-Creating-with-Gen-4-Video), [Kling 2.5 I2V](https://klingai.com/document-api/api/video/2-5-turbo/image-to-video.md), [Veo docs](https://aistudio.google.com/docs/veo.md), [Sora 2 guide](https://developers.openai.com/cookbook/examples/sora/sora2_prompting_guide), [LTX prompting](https://docs.ltx.io/api-documentation/implementation-guides/prompting-guide), [Seedance 2.0](https://docs.byteplus.com/en/docs/modelark/seedance-2-0).
- Legacy image: [Midjourney docs](https://docs.midjourney.com/), [OpenAI image prompting](https://developers.openai.com/api/docs/guides/image-prompting), [Nano Banana guide](https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana), [SDXL card](https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0), [Seedream guide](https://ai.volcengine.com/docs/ark-aihub/2647693?lang=zh).
