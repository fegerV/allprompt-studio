// AllPrompt — каталог целевых моделей, режимов и подсказок для промпт-директора.
// Тексты guide намеренно написаны по-английски: так Gemma 4 стабильнее держит формат.

import { makeNewTargets } from './new-targets.mjs';
import {
  IDEOGRAM_4_6_EDIT_GUIDE,
  IDEOGRAM_4_6_T2I_GUIDE,
  KREA2_EDIT_GUIDE,
  KREA2_T2I_GUIDE,
} from './model-guides.mjs';

export const CATEGORIES = {
  video: {
    id: 'video',
    label: 'Видео',
    plural: 'Видео-модели',
    accent: '#ff8052',
    description: 'Сцены, движение, камера и звук.',
  },
  image: {
    id: 'image',
    label: 'Изображения',
    plural: 'Модели изображений',
    accent: '#b8ef6a',
    description: 'Кадр, композиция, свет и типографика.',
  },
};

export const RATIOS = [
  { id: '1:1', hint: 'Квадрат' },
  { id: '4:5', hint: 'Портрет для соцсетей' },
  { id: '3:4', hint: 'Вертикаль' },
  { id: '2:3', hint: 'Высокий портрет' },
  { id: '3:2', hint: 'Фотоформат' },
  { id: '4:3', hint: 'Классика' },
  { id: '16:9', hint: 'Кинокадр' },
  { id: '9:16', hint: 'Сторис / Reels' },
  { id: '21:9', hint: 'Синемаскоп' },
];

export const REFERENCE_ROLES = [
  { id: 'auto', label: 'На усмотрение' },
  { id: 'appearance', label: 'Внешность / персонаж' },
  { id: 'object', label: 'Объект / товар' },
  { id: 'clothing', label: 'Одежда' },
  { id: 'style', label: 'Стиль и палитра' },
  { id: 'composition', label: 'Композиция / ракурс' },
  { id: 'location', label: 'Локация' },
  { id: 'motion', label: 'Движение' },
  { id: 'source', label: 'Исходное изображение' },
  { id: 'first_frame', label: 'Первый кадр' },
  { id: 'last_frame', label: 'Последний кадр' },
];

export const STYLE_OPTIONS = {
  video: [
    { id: 'auto', label: 'Авто' },
    { id: 'cinematic', label: 'Кинематографично', phrase: 'cinematic, filmic lighting and production design' },
    { id: 'documentary', label: 'Документально', phrase: 'observational documentary style, natural light, candid detail' },
    { id: 'commercial', label: 'Реклама', phrase: 'polished commercial film, elegant art direction, crisp product focus' },
    { id: 'anime', label: 'Аниме', phrase: 'high-quality 2D anime style, expressive character animation, painted backgrounds' },
    { id: 'cgi', label: '3D / CGI', phrase: 'stylized 3D CG animation, detailed materials, cinematic render' },
    { id: 'retro', label: 'Ретро-плёнка', phrase: 'vintage 16mm film look, organic grain, warm faded colors' },
    { id: 'noir', label: 'Неон-нуар', phrase: 'neo-noir atmosphere, wet reflective surfaces, neon rim light, deep shadows' },
    { id: 'dream', label: 'Сюрреализм', phrase: 'dreamlike surreal imagery, poetic visual logic, unexpected scale and light' },
    { id: 'action', label: 'Экшен', phrase: 'kinetic action cinema, dynamic camera energy, physical stunts' },
    { id: 'horror', label: 'Хоррор', phrase: 'slow-burn horror atmosphere, unsettling negative space, restrained tension' },
    { id: 'cozy', label: 'Тёплая история', phrase: 'intimate, warm everyday story, gentle rhythm, human detail' },
  ],
  image: [
    { id: 'auto', label: 'Авто' },
    { id: 'photo', label: 'Фотореализм', phrase: 'photorealistic photograph, natural textures, true-to-life detail' },
    { id: 'cinematic', label: 'Кинематограф', phrase: 'cinematic film still, anamorphic framing, dramatic light and atmosphere' },
    { id: 'editorial', label: 'Редакционная съёмка', phrase: 'high-end editorial photography, art-directed styling, magazine-quality finish' },
    { id: 'anime', label: 'Аниме', phrase: 'high-quality anime illustration, expressive linework, painterly backgrounds' },
    { id: 'illustration', label: 'Иллюстрация', phrase: 'illustrated artwork, deliberate line and shape language, cohesive stylization' },
    { id: 'render3d', label: '3D-рендер', phrase: 'stylized 3D render, tactile materials, soft global illumination' },
    { id: 'watercolor', label: 'Акварель', phrase: 'watercolor painting, translucent washes, textured paper and soft edges' },
    { id: 'oil', label: 'Живопись', phrase: 'oil painting, visible brushwork, rich layered color and old-master light' },
    { id: 'graphic', label: 'Плакат / графика', phrase: 'graphic design poster, bold shapes, strong typographic hierarchy, limited color palette' },
    { id: 'product', label: 'Товарная съёмка', phrase: 'premium product photograph, controlled studio reflections, crisp material detail' },
    { id: 'minimal', label: 'Минимализм', phrase: 'minimalist composition, generous negative space, restrained details, precise lines' },
  ],
};

export const LIGHTING_OPTIONS = [
  { id: 'auto', label: 'Авто' },
  { id: 'golden_hour', label: 'Золотой час', phrase: 'warm low golden-hour sunlight, long soft shadows' },
  { id: 'studio_soft', label: 'Мягкий студийный', phrase: 'soft diffused studio lighting, controlled highlights' },
  { id: 'dramatic', label: 'Драматичный контраст', phrase: 'dramatic high-contrast lighting, deep shadows and shaped highlights' },
  { id: 'neon', label: 'Неон', phrase: 'neon practical lights, colored reflections, moody night ambience' },
  { id: 'overcast', label: 'Пасмурный день', phrase: 'soft overcast daylight, even illumination, muted ambience' },
  { id: 'daylight', label: 'Яркий день', phrase: 'clear bright daylight, crisp color separation' },
  { id: 'candle', label: 'Свечи / камин', phrase: 'warm flickering candle and firelight, intimate amber glow, deep surrounding shadows' },
  { id: 'moon', label: 'Лунный свет', phrase: 'cool moonlight, blue-hour atmosphere, silver rim light' },
  { id: 'rim', label: 'Контровой свет', phrase: 'strong rim light separating the subject from a darker background' },
];

export const CAMERA_OPTIONS = {
  video: [
    { id: 'auto', label: 'Авто' },
    { id: 'static', label: 'Статичный кадр', phrase: 'static camera, locked-off frame' },
    { id: 'push_in', label: 'Плавный наезд', phrase: 'slow, smooth push-in toward the subject' },
    { id: 'tracking', label: 'Сопровождение', phrase: 'smooth tracking shot following the action' },
    { id: 'orbit', label: 'Облёт', phrase: 'gentle orbiting camera move around the subject' },
    { id: 'handheld', label: 'Ручная камера', phrase: 'intimate handheld camera with natural movement' },
    { id: 'aerial', label: 'С воздуха', phrase: 'aerial drone shot with a smooth soaring move' },
    { id: 'macro', label: 'Макро', phrase: 'extreme macro shot with shallow depth of field' },
    { id: 'pan', label: 'Панорама', phrase: 'controlled pan revealing the scene' },
  ],
  image: [
    { id: 'auto', label: 'Авто' },
    { id: 'wide', label: 'Общий план', phrase: 'wide shot, environment clearly readable' },
    { id: 'medium', label: 'Средний план', phrase: 'medium shot, balanced subject and setting' },
    { id: 'close', label: 'Крупный план', phrase: 'close-up, expressive detail' },
    { id: 'macro', label: 'Макро', phrase: 'macro detail shot, very shallow depth of field' },
    { id: 'low', label: 'Нижний ракурс', phrase: 'low-angle view looking up at the subject' },
    { id: 'top', label: 'Вид сверху', phrase: 'overhead top-down composition' },
    { id: 'symmetrical', label: 'Симметрия', phrase: 'centered symmetrical composition' },
    { id: 'over_shoulder', label: 'Через плечо', phrase: 'over-the-shoulder framing' },
  ],
};

const TASK_META = {
  'text-to-video': {
    label: 'Текст → видео',
    desc: 'Полная сцена из текста: действие, камера, свет и звук.',
    minImages: 0,
    maxImages: 0,
  },
  'first-frame': {
    label: 'Первый кадр',
    desc: 'Оживить стартовое изображение и развить действие вперёд.',
    minImages: 1,
    maxImages: 1,
  },
  'last-frame': {
    label: 'Последний кадр',
    desc: 'Прийти к заданному финальному изображению.',
    minImages: 1,
    maxImages: 1,
  },
  'first-last': {
    label: 'Первый + последний',
    desc: 'Построить непрерывный путь между двумя ключевыми кадрами.',
    minImages: 2,
    maxImages: 2,
  },
  reference: {
    label: 'Референсы',
    desc: 'Собрать сцену по образам: внешность, объект, стиль или локация.',
    minImages: 1,
    maxImages: 4,
  },
  create: {
    label: 'Создать',
    desc: 'Новое изображение с нуля или с визуальными референсами.',
    minImages: 0,
    maxImages: 4,
  },
  edit: {
    label: 'Редактировать',
    desc: 'Изменить исходное изображение, сохранив нужное.',
    minImages: 1,
    maxImages: 4,
  },
};

const makeTask = (id, overrides = {}) => ({ id, ...TASK_META[id], ...overrides });

const VIDEO_WIDE = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];
const VIDEO_TWO = ['16:9', '9:16'];
const VIDEO_THREE = ['16:9', '9:16', '1:1'];
const IMAGE_ALL = ['1:1', '4:5', '3:4', '2:3', '3:2', '4:3', '16:9', '9:16'];

// Новые профили (image-модели и LTX-2.5) собираются отдельным модулем,
// чтобы не раздувать этот файл. Порядок в TARGETS задан ниже.
const { minimaxH3Image, flux3Klein, qwenImage, zImage, boogu, ernie, ltx25 } = makeNewTargets(makeTask, IMAGE_ALL);

// ---------------------------------------------------------------------------
// MiniMax H3 — официальная структура Base / full-reference
// ---------------------------------------------------------------------------

const H3_I2V_ALIGN =
  'For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.';
const H3_FL2V_ALIGN =
  'How the reference pictures align with the target video — Picture 1 (from Shot 1) aligns with the 0.00-second mark of the target video; Picture 2 (from Shot N) aligns with the {{DURATION_2DP}}-second mark of the target video.';
const H3_L2V_ALIGN =
  'How the reference pictures align with the target video — <Picture 1> (from [Shot N]) aligns with the {{DURATION_2DP}}-second mark of the target video.';

function h3CoreGuide({ alignment = '', extra = '' } = {}) {
  const alignBlock = alignment ? `${alignment}\n\n` : '';
  return `You write official MiniMax H3 audiovisual prompts. Return exactly ${alignment ? 'the required alignment line, one blank line, then the three core fields' : 'the three core fields'} in this order, separated by one blank line. Do not add other headings, labels, markdown fences or commentary.

${alignBlock}integrated_multimodal_description: [Shot 1] ...

overall_soundscape: ...

non_diegetic_music: ...

RULES
- The final output MUST contain the literal field names and colons. The first field line must be exactly 'integrated_multimodal_description: [Shot 1] ...' — after the required alignment line and blank line for keyframe tasks. Never start the description with '[Shot 1]' alone and never omit the integrated_multimodal_description field name. The other two fields must also keep their literal names: 'overall_soundscape:' and 'non_diegetic_music:'.
- The prompt must be written in English. Preserve any supplied dialogue, lyrics and visible on-screen text verbatim in their original language.
- integrated_multimodal_description is the main body. Write [Shot 1] with no timestamp. Every later shot begins with a strictly increasing cut time inside the requested {{DURATION}}-second duration, for example: [Shot 2] At 00:03.500, the camera cuts to ...
- Open [Shot 1] by naming the overall style and format (for example Live-action, cinematic; 2D-animated; 3D CG; documentary; vintage film), then framing, subjects, environment and action. Make the world specific and sensory: faces, wardrobe, materials, light, weather, props, spatial relationships and small physical behavior.
- Use sequential [Shot N] labels. Each cut must add new information about subject, space, state, viewpoint or time; use camera movement inside a shot when only framing or emphasis changes. Write camera motion as natural action with type, and amplitude/speed only when meaningful (for example: the camera pushes in with small amplitude at slow speed toward the letter). Use only cuts that fit the duration and the brief. Never exceed the requested duration.
- Give every speaking or singing subject a stable speaker ID: a short identifying phrase followed by (S1), (S2), and so on. Put only the language tag and exact spoken words inside <d> tags, for example: the baker with a calm, slightly raspy voice (S1) says: <d>[English] First batch of the morning.</d>. Do not translate, correct or paraphrase supplied dialogue, and do not add dialogue the user did not ask for unless a brief, natural line is needed to make a requested speaking moment concrete.
- For off-screen voiceover use the exact phrase says in an off-screen voiceover and immediately state that the corresponding on-screen character's lips remain completely closed. If a line crosses a cut, mark <scenetrans> at both sides and state that it continues across the cut. Use <cutoff> if speech is cut by the video's end.
- Include diegetic sound and synchronized action sounds inside the shot description where they happen. Put any visible sign, label, subtitle or on-screen text in double quotation marks, exactly as supplied.
- overall_soundscape: 1–4 sentences in one paragraph summarizing ambience, physical action sounds and non-verbal human sounds across the whole video. Do not repeat dialogue, singing or diegetic music here. Use N/A only when total silence is explicitly requested.
- non_diegetic_music: 1–3 sentences describing audience-only background music through instrumentation, tempo, rhythm and dynamics. No abstract mood words or explanations of emotional function. Music characters can hear (radio, TV, live band, phone) belongs in the integrated description instead. Use N/A when the brief does not ask for score or asks for none.
- Do not add extra field names, JSON, bullet lists or an answer summary. Do not use markdown formatting. Keep the output filmable, internally consistent and rich enough to fill the requested duration.
${extra ? `\n${extra.trim()}\n` : ''}`;
}

const H3_REF_GUIDE = `You write official MiniMax H3 full-reference video prompts. Return exactly six sections in this order, each section name followed by a colon, separated by one blank line. Write all section names in English and the prompt body in English. Do not add markdown fences, commentary or extra fields.

subject_definitions:
summary:
retention_analysis:
detailed_description:
overall_soundscape:
non_diegetic_music:

RULES
- Attached reference images use official picture labels in input order: <Picture 1>, <Picture 2>, and so on. Never invent <Video N> or <Audio N> labels: no video or audio reference assets are attached here.
- subject_definitions: give one line for each reusable referenced element, using <Subject 1>, <Subject 2> and so on. A reusable element is something the target video actually borrows: a person, animal, object, costume, setting, style, palette, prop or motif. Example: <Subject 1> is the woman in <Picture 1>, with long dark hair, a blue cardigan and a thin silver necklace. If several pictures jointly define one subject, cite each source and what it supplies. Use a standalone <Picture N> entry only when that picture itself serves as a concrete first frame, keyframe, last frame or storyboard/composition anchor, for example: <Picture 1> is the first frame of [Shot 1], showing ... Every attached picture must be accounted for somewhere in this section.
- summary: one short paragraph beginning with [reference generation]. Add + keyframe completion inside the brackets only if an attached picture is used as a concrete frame anchor (for example a first frame). Add + reference generation is already present; never add video editing, video continuation, audio reuse or audio reference because no video/audio references exist. Use only labels already defined in subject_definitions.
- retention_analysis: one line per label defined above. Use fixed relationship words from this set for visible content: fully_preserved, partially_preserved, attribute_transfer, weak_reference. Subject format: <Subject 1> (appears in [Shot 1], [Shot 3]): fully_preserved - brief reason. Picture format: <Picture 1> ([Shot 1] first frame): fully_preserved - brief reason. Choose the relationship that matches the role given for each reference; if a reference is used only for broad style or atmosphere, weak_reference may be appropriate. Do not introduce new labels here.
- detailed_description: main body. Before [Shot 1], write one or two English sentences establishing the overall style, light and palette. Then use the same timeline rules as official H3 Base prompts: [Shot 1] has no timestamp; later shots begin [Shot N] At MM:SS.mmm, the camera cuts to ... with strictly increasing times inside the requested {{DURATION}}-second duration. At the first clear appearance of each <Subject N>, describe its referenced traits, position and action in frame; keep using the same label and identity later. Cite concrete frames naturally (the shot begins from <Picture 1>; the shot ends on <Picture 2>). Give speaking subjects a stable (S1), (S2) ID, use <d>[Language] exact line</d> for dialogue or lyrics, use the exact phrase says in an off-screen voiceover plus a closed-lips statement for voiceover, and mark lines crossing cuts with <scenetrans> at both ends. Put visible text in double quotation marks. Aim for 350–500 English words when the scene is a normal generation request, unless dialogue or the requested duration needs a different length. Every shot should be concrete and filmable, not a plot summary or a list of references.
- overall_soundscape: 1–4 sentences about ambience, physical action sounds and non-verbal human sounds across the whole video, without repeating dialogue, singing or diegetic music. Use N/A only for explicit total silence.
- non_diegetic_music: 1–3 sentences about audience-only score through instrumentation, tempo, rhythm and dynamics, without abstract mood words. Use N/A if none is requested. Diegetic music belongs in detailed_description.
- Close all tags, keep all reference labels exact, and never mention the image files, filenames or this instruction set.`;

const H3_TASKS = [
  makeTask('text-to-video', {
    label: 'Текст → видео',
    desc: 'T2VA: полный аудиовизуальный таймлайн из текста.',
    guide: h3CoreGuide(),
  }),
  makeTask('first-frame', {
    label: 'Первый кадр',
    desc: 'I2VA: оживить стартовый кадр и развить действие вперёд.',
    minImages: 1,
    maxImages: 1,
    guide: h3CoreGuide({
      alignment: H3_I2V_ALIGN,
      extra:
        'START FRAME: <Picture 1> is the opening frame and belongs to [Shot 1]. Begin [Shot 1] from its visible style, subjects, composition, actions anchors, wardrobe, colors, objects and lighting, then develop the next actions forward. Preserve identity, clothing, colors and spatial relationships unless the brief asks to change them. Do not treat <Picture 1> as a loose style reference and do not redesign the frame.',
    }),
  }),
  makeTask('last-frame', {
    label: 'Последний кадр',
    desc: 'L2VA: прийти к заданному финальному кадру.',
    minImages: 1,
    maxImages: 1,
    guide: h3CoreGuide({
      alignment: H3_L2V_ALIGN,
      extra:
        'END FRAME: <Picture 1> is the actual final frame and belongs to the last shot, not automatically to [Shot 1]. Replace [Shot N] in the alignment line with the index of your real final shot. Infer a plausible earlier state from the brief, then direct action, camera and scene toward landing on <Picture 1> at the very end of the final shot. Preserve its subject, wardrobe, objects, composition and lighting at the landing.',
    }),
  }),
  makeTask('first-last', {
    label: 'Первый + последний',
    desc: 'FL2VA: непрерывный путь между двумя ключевыми кадрами.',
    minImages: 2,
    maxImages: 2,
    guide: h3CoreGuide({
      alignment: H3_FL2V_ALIGN,
      extra:
        'TWO KEYFRAMES: <Picture 1> is the opening frame of [Shot 1]; <Picture 2> is the final frame and belongs to the last shot. Replace [Shot N] in the alignment line with the index of your real final shot. Build a continuous path: first-frame state, observable intermediate changes, progressively narrowing differences, then <Picture 2> as the final state. Prefer a single continuous shot unless the brief explicitly calls for cuts. Preserve subject identity, wardrobe, colors, key objects, spatial logic and scene continuity from both anchors.',
    }),
  }),
  makeTask('reference', {
    label: 'Референсы',
    desc: 'Ref2VA: сцена по образам с полным разбором референсов.',
    minImages: 1,
    maxImages: 4,
    guide: H3_REF_GUIDE,
  }),
];

// ---------------------------------------------------------------------------
// Видео-модели
// ---------------------------------------------------------------------------

const veo = {
  id: 'veo-3.1',
  name: 'Google Veo 3.1',
  vendor: 'Google DeepMind',
  category: 'video',
  accent: '#78b9ff',
  mark: 'Ve',
  tagline: 'Кинематографичная сцена со звуком и диалогами',
  description: 'Сильна в естественном языке: режиссёрское описание кадра, один ясный бит действия, выразительная камера и продуманная звуковая дорожка.',
  tasks: [makeTask('text-to-video'), makeTask('first-frame'), makeTask('reference')],
  aspects: VIDEO_TWO,
  defaultAspect: '16:9',
  durations: [4, 6, 8],
  defaultDuration: 8,
  supportsImages: true,
  supportsNegative: true,
  forceEnglish: false,
  skeleton: ['Субъект и действие', 'Сцена и контекст', 'Камера и оптика', 'Стиль и свет', 'Звук и речь'],
  examples: [
    'Ночной переулок после дождя. Девушка в жёлтом плаще идёт к неоновой вывеске, её отражение дрожит в лужах. Камера следит за ней сбоку, затем медленно поднимается к вывеске. Слышны капли, шум далёкого города и приглушённый джаз из открытой двери. Девушка тихо произносит: «Здесь ещё открыто?»',
    'Раннее утро на рыбацком причале. Пожилой рыбак в вязаном свитере развязывает верёвку и сталкивает лодку в воду. Камера стоит низко у воды, затем медленно отъезжает, открывая туманную бухту. Кричат чайки, скрипят доски, плещется вода. Без музыки.',
  ],
  guide: `Write a single vivid, natural-language prompt for Google Veo 3.1 in fluent present tense. Compose it like a short director's brief, not a keyword list. Use this order: specific subject with a few defining details → one clear action or beat → setting and atmosphere → camera (shot size, angle, movement or stillness) → visual style, palette, film stock and lighting → audio.
Veo responds to cinematic specificity: mention lens, film stock, framing and light quality when useful, and describe camera movement physically (for example, the camera slowly pushes in toward her hands). Keep everything filmable within the requested duration. Avoid contradictory directions, overloaded lists, empty hype and visual clichés. Describe what is seen and heard; never mention Veo, a video model, a prompt, or these instructions.
Dialogue: put every exact line in double quotation marks, identify the speaker and describe delivery. Keep lines short and in their original language. Do not ask for subtitles, captions or on-screen text unless it is part of the scene; visible signage goes in double quotes.
Audio: weave ambience, physical sound effects and music naturally into the prompt when relevant. If the brief asks for no music, state that plainly. For a first-frame image, do not re-describe the still; direct motion, camera behavior and sound that develop from it. For reference images, give each a concrete job (character, costume, object, location or style). The separate NEGATIVE PROMPT field should contain only concise failure modes relevant to this shot; do not dump generic tags. Aspect ratio and duration are set outside the prompt: shape framing and pacing for them, but do not append flags or API parameters.`,
};

const sora = {
  id: 'sora-2',
  name: 'OpenAI Sora 2',
  vendor: 'OpenAI',
  category: 'video',
  accent: '#e9e1c9',
  mark: 'S2',
  tagline: 'Плотное экранное действие и сильная драматургия кадра',
  description: 'Любит ясную идею, физически конкретное действие и последовательное развитие внутри одного выразительного плана или короткой цепочки битов.',
  tasks: [makeTask('text-to-video'), makeTask('first-frame')],
  aspects: VIDEO_TWO,
  defaultAspect: '16:9',
  durations: [4, 8, 12],
  defaultDuration: 8,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Формат и настроение', 'Кадр и субъект', 'Действие', 'Свет и палитра', 'Звук и речь'],
  examples: [
    'Рекламный ролик парфюма. На рассвете женщина в льняном платье стоит у распахнутого окна старого дома; ветер шевелит занавеску и ленты на стеклянном флаконе в её руке. Камера медленно скользит вдоль подоконника, задерживаясь на каплях и бликах. Тёплый золотой свет, пылинки в воздухе, мягкий шорох ткани, далёкое пение птиц и одинокая виолончель.',
    'Один непрерывный план: мальчик в дождевике бежит по пустой прибрежной дороге за воздушным змеем, который тащит ветер. Камера следует за ним на уровне глаз, потом поднимается выше, открывая море и грозовое небо. Слышны шаги по лужам, порывы ветра, треск ткани и далёкий гром.',
  ],
  guide: `Write a polished prompt for OpenAI Sora 2 in natural, present-tense English prose. Sora rewards a clear screen idea with specific, physical, observable detail. Establish the format or look and the shot first, then introduce the subject with a few distinctive details, one clear action, the setting, camera behavior, lighting and color, and sound.
Useful flow: format or aesthetic → shot type and camera → subject → action → setting and context → lighting and palette → audio and dialogue. Write one to three tight paragraphs (roughly 80–200 words) for a single shot. For multiple beats, use clear sequential cues ("First... Then... Finally...") or a few short time-marked beats, keeping the action physically achievable in the requested duration. Avoid vague hype, contradictory camera directions and piles of unrelated ideas.
Dialogue: quote exact lines, name the speaker and describe delivery; keep the original language and do not add subtitles. Sound is part of the prompt: state ambience, physical effects, music or its deliberate absence, and vocal character when relevant.
If a starting image is supplied, write what happens next rather than restating the still. Do not mention Sora, a prompt, or your instructions. Aspect ratio and duration are separate delivery settings: shape framing and pacing for them, but never append flags, percentages or API parameters.`,
};

const kling = {
  id: 'kling-2.5',
  name: 'Kling 2.5',
  vendor: 'Kuaishou',
  category: 'video',
  accent: '#8d98ff',
  mark: 'Kl',
  tagline: 'Точный контроль движения и выразительная камера',
  description: 'Лучше всего работает с ясной физикой движения, одним главным действием и явным описанием ракурса, камеры и света.',
  tasks: [makeTask('text-to-video'), makeTask('first-frame'), makeTask('reference')],
  aspects: VIDEO_THREE,
  defaultAspect: '16:9',
  durations: [5, 10],
  defaultDuration: 5,
  supportsImages: true,
  supportsNegative: true,
  forceEnglish: false,
  skeleton: ['Субъект', 'Действие и физика', 'Сцена', 'Камера', 'Свет и стиль'],
  examples: [
    'Заснеженный горный склон на закате. Лыжник в красной куртке стремительно спускается по целине, оставляя длинный след; снежная пыль вспыхивает в контровом свете. Камера летит параллельно ему, затем обгоняет и разворачивается навстречу. Резкий ветер, хруст снега, холодная синева теней и янтарные вершины.',
    'Тесная мастерская часовщика. Пожилой мастер в очках с лупой в глазу медленно поворачивает крошечную шестерёнку пинцетом; его руки в крупном плане, в глубине мерцает лампа. Камера совершает очень медленный наезд через плечо, фокус переходит с лица на механизм. Тёплый свет лампы, пыль в воздухе, тиканье часов.',
  ],
  guide: `Write a clear, production-ready prompt for Kling 2.5 describing one coherent shot in fluent English. Cover, in this order and in flowing sentences: subject with identity and defining visual traits → subject action and physical motion → scene and environment → camera language (shot size, angle, movement or static frame) → lighting and atmosphere → visual style.
Aim for one or two paragraphs of roughly 60–140 words. Describe movement concretely (for example: she turns over her right shoulder, hair lifting in the wind; snow sprays outward and hangs in the backlight). Keep one main action physically plausible within the requested duration. Put the subject and motion first; avoid abstract mood statements without visible evidence, contradictory camera moves and redundant synonym stacks.
Kling 2.5 is treated here as a visual generation step. Do not write sound, music or sound-design directions. If the brief includes dialogue or singing, show the character speaking or singing the exact quoted line with natural lip movement, preserving the line's original language; audio can be added later in a separate lip-sync or sound workflow. Do not add subtitles unless the scene itself contains visible text.
For a first-frame image, describe only how the shot moves forward from it, preserving the image's identity, wardrobe, location and light. For references, assign each a clear role and borrow only the requested traits. Keep negative guidance out of the positive prompt: put a concise, scene-relevant list of failure modes (blur, malformed hands, extra limbs, identity drift, warped face, flicker, jitter, morphing, unwanted text or watermark, as relevant) only in the NEGATIVE PROMPT field. Do not dump a huge generic negative list. Aspect ratio and duration are external settings: shape framing and pacing for them, but do not append flags or parameters.`,
};

const runway = {
  id: 'runway-gen-4',
  name: 'Runway Gen-4',
  vendor: 'Runway',
  category: 'video',
  accent: '#b8ef6a',
  mark: 'R',
  tagline: 'Простое описание и убедительное движение',
  description: 'Ценит короткие описательные фразы о том, что в кадре и как оно движется. Чем проще и конкретнее — тем точнее движение.',
  tasks: [makeTask('text-to-video'), makeTask('first-frame'), makeTask('reference')],
  aspects: ['16:9', '9:16', '1:1', '4:3', '21:9'],
  defaultAspect: '16:9',
  durations: [5, 10],
  defaultDuration: 5,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Что в кадре', 'Что движется', 'Среда', 'Камера', 'Визуальный стиль'],
  examples: [
    'Сёрфер в чёрном гидрокостюме гребёт на доске по бирюзовой волне, затем встаёт и скользит вдоль её стеклянной стены. Камера плывёт рядом на уровне воды, брызги летят в объектив. Низкое солнце, тёплые блики на волне, документальная съёмка.',
    'Пожилая женщина открывает старую шкатулку на деревянном столе. Внутри вспыхивает пыльца, и бабочки одна за другой поднимаются к окну; женщина замирает, провожая их взглядом. Камера медленно поднимается от шкатулки к окну. Мягкий утренний свет, тёплые домашние детали, кинематографичная съёмка.',
  ],
  guide: `Write a concise, descriptive Runway Gen-4 prompt in plain present-tense English. Runway favors direct description over keyword stacks, command language or conversational requests. State what is in frame and what moves. Useful order: subject → scene → movement of subject and environment → camera behavior → visual style. For a new shot, one to three sentences (roughly 30–80 words) are often enough; add only details that affect the image or motion.
Focus on one clear action, physically specific movement, and a readable camera move or locked frame. Describe movement as visible behavior (she steps off the curb; his arm swings forward; the curtain lifts and settles), not as an abstract emotion. Avoid repeating the same idea, contradicting yourself, or piling on cinematic buzzwords. Do not use conversational phrasing such as "create a video of".
Runway Gen-4 is used here for silent visual video generation: do not write sound, music, dialogue or sound-design directions. There is no negative-prompt field, so phrase every constraint positively.
For a first-frame image, describe only the motion, environmental change and camera behavior that follow from it; do not restate static details already visible in the image. For reference images, state briefly what each contributes and keep those traits consistent. Aspect ratio and duration are chosen in Runway: compose for them, but do not output flags, labels or parameters. Do not mention Runway or the prompt itself.`,
};

const seedance = {
  id: 'seedance',
  name: 'Seedance',
  vendor: 'ByteDance',
  category: 'video',
  accent: '#ffcf5c',
  mark: 'Sn',
  tagline: 'Многокадровые сцены с таймингом и звуком',
  description: 'Удобно собирать несколько битов в одном ролике: субъект, среда, действие, камера, свет и звук в естественном описании с явным таймингом.',
  tasks: [makeTask('text-to-video'), makeTask('first-frame'), makeTask('reference')],
  aspects: VIDEO_WIDE,
  defaultAspect: '16:9',
  durations: [5, 10],
  defaultDuration: 5,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Субъект и среда', 'Действие по битам', 'Камера', 'Свет и стиль', 'Звук и речь'],
  examples: [
    'Космонавт в белом скафандре медленно выходит из шлюза на поверхность красной планеты. Первые шаги — в пыли, затем он поднимает голову к огромной голубой луне в небе. Камера сначала держит общий план, потом облетает героя и замирает на его отражении в стекле шлема. Звук: тихий гул систем, хруст реголита, далёкий низкий сигнал.',
    '0–3 секунды: капля дождя падает на лист и разбивается на множество мелких капель макрокамерой. 3–5 секунд: камера стремительно отъезжает, открывая целый лес под ливнем и одинокого путника в оранжевом плаще на тропе. Звук дождя усиливается, слышны шаги по грязи.',
  ],
  guide: `Write a cinematic prompt for ByteDance Seedance in clear English. Use a short directorial structure inside natural prose: subject and defining traits → action → setting → camera (shot size, angle, movement or stillness) → lighting and style. When the brief calls for sound or dialogue, add audio cues naturally: ambience, physical effects, explicit dialogue and music or its deliberate absence.
For a single beat, write one flowing paragraph of about 60–150 words. For a multi-shot clip, use explicit time ranges inside the requested duration, for example: 0–3s: ...; 3–5s: .... Times must be strictly increasing, non-overlapping and end at or before the requested duration. Each beat should name what is on screen, what happens, and its camera behavior. Every cut must add new information. Keep characters, wardrobe, props and locations consistent from beat to beat. Make motion physically believable and specific.
Dialogue and text: put supplied spoken lines in double quotation marks, identify the speaker and keep the line verbatim in its original language. Put visible on-screen text in double quotes as well. Do not add subtitles, captions, logos or watermarks unless the brief asks for them.
When a reference image is attached, use it according to its stated role: first frame = opening anchor; reference = identity, object, style, location or motion guide. Preserve what the role requires without inventing file names, URLs or special reference syntax. Aspect ratio and duration are external settings: compose and pace for them, but do not append flags, labels or parameters. Do not mention Seedance or these instructions.`,
};

const universalVideo = {
  id: 'universal-video',
  name: 'Другая видео-модель',
  vendor: 'Универсальный профиль',
  category: 'video',
  accent: '#ff9c6e',
  mark: 'V',
  tagline: 'Чистая режиссёрская раскадровка без привязки к синтаксису',
  description: 'Подойдёт для модели, которой нет в списке: понятное описание сцены, действия, камеры, света и звука без специальных флагов.',
  tasks: [makeTask('text-to-video'), makeTask('first-frame'), makeTask('reference')],
  aspects: VIDEO_WIDE,
  defaultAspect: '16:9',
  durations: [4, 5, 6, 8, 10, 12],
  defaultDuration: 8,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Стиль и формат', 'Субъект', 'Действие', 'Среда и камера', 'Свет', 'Звук и речь'],
  examples: [
    'Осенний парк после дождя. Мальчик в жёлтом дождевике пускает бумажный кораблик по бурному ручью; кораблик застревает у коряги, и мальчик осторожно подталкивает его веткой. Камера следует за корабликом на уровне воды, затем поднимается над плечом ребёнка. Слышны капли с листьев, журчание воды и далёкий смех. Тёплый рассеянный свет, мягкая плёночная палитра.',
  ],
  guide: `You are writing a general-purpose prompt for an unspecified modern text-to-video or image-to-video model. Write precise, visual, present-tense prose in fluent language, with no target-specific syntax, parameter flags, invented reference tags or Markdown headings. Use one or more paragraphs.
Cover, in a natural order: visual style and format → subject or subjects → observable action → environment → camera and framing → lighting and color → sound, where relevant. Use concrete, filmable detail instead of keyword soup or empty hype. For multiple beats, use clear time-coded shots with strictly increasing times that fit the requested duration. Each shot must add new information and maintain continuity of people, wardrobe, objects and space.
For dialogue, use double quotation marks around the exact line, name the speaker and describe delivery; keep the original language and do not add subtitles. Include ambience, physical action sounds, music or its intentional absence when sound matters to the scene.
If a first-frame or last-frame image is attached, respect it as a concrete visual anchor and develop the right direction from or toward it. If references are attached, state what each contributes and borrow only that. Never output file names, URLs, base64 or made-up bracket tags. There is no separate negative field: phrase constraints positively. Return only the prompt text.`,
};

// ---------------------------------------------------------------------------
// Модели изображений
// ---------------------------------------------------------------------------

const midjourney = {
  id: 'midjourney',
  name: 'Midjourney',
  vendor: 'Midjourney',
  category: 'image',
  accent: '#d8a7ff',
  mark: 'MJ',
  tagline: 'Образная сила и параметры в конце промпта',
  description: 'Одно сильное художественное намерение, конкретные визуальные детали и аккуратные параметры `--ar` в конце. Без объяснений и лишних флагов.',
  tasks: [makeTask('create'), makeTask('edit')],
  aspects: IMAGE_ALL,
  defaultAspect: '4:5',
  durations: [],
  defaultDuration: null,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Сюжет и субъект', 'Действие или поза', 'Среда и композиция', 'Свет и атмосфера', 'Стиль и палитра', 'Параметры --ar / --no'],
  examples: [
    'Кот-космонавт в винтажном скафандре с потёртым шлемом парит в оранжерее на фоне Сатурна; он аккуратно лапой трогает стеклянную сферу с маленьким ростком. Композиция по центру, тёплый контровой свет, пыльца в воздухе, детализированный ретро-футуризм 1970-х, ограниченная палитра: кремовый, ржаво-оранжевый, глубокий синий.',
    'Портрет пожилого часовщика в мастерской, снятый в стиле редакционной фотографии: он смотрит на механизм через лупу, лицо подсвечено одной лампой, вокруг — тёплое дерево и латунные детали. Композиция крупным планом, малая глубина резкости, шум плёнки Kodak Portra 400, сдержанная палитра.',
  ],
  guide: `Write a Midjourney prompt as a concise, vivid English description (usually 35–90 words) that paints one strong image. Order the description: main subject or subjects → action or pose → setting → composition and viewpoint → light and atmosphere → medium, style and color palette. Use specific, evocative nouns and real art-direction language instead of keyword stuffing or empty boosters such as "masterpiece, best quality, 8k". One clear focal idea works best.
For photorealism, reference a camera, lens or film stock; for art, reference a concrete medium, movement, technique or material. Avoid naming living artists unless the user explicitly asks for that. Color and light should be described through their effect on the scene. For text in the image, put the exact words in double quotation marks and state where they sit and how they are styled.
Use positive description: never put "no people" or "without text" inside the descriptive sentence. If the user explicitly asks to exclude something, express it only as a short parameter at the end in the form --no item, item.
Append the literal parameters supplied by the renderer at the very end on the same line, after the description: {{MIDJOURNEY_PARAMS}}. Do not add any other parameters, image URLs, weights, version flags, --cref or --sref.
For image-editing or variation tasks, describe the desired end state of the image or the changed region rather than explaining the edit. For reference images, translate the traits worth keeping into words; never output local file names or invented URLs. Return only the prompt, with no labels, Markdown or quotation marks around the whole text.`,
};

const flux = {
  id: 'flux-2',
  name: 'FLUX.2',
  vendor: 'Black Forest Labs',
  category: 'image',
  accent: '#f5c45e',
  mark: 'F2',
  tagline: 'Точный визуальный язык, типографика и цвета',
  description: 'Натуральное описание по приоритету «субъект → действие → стиль → контекст». Без negative prompt: только то, что должно быть в кадре.',
  tasks: [makeTask('create'), makeTask('edit')],
  aspects: IMAGE_ALL,
  defaultAspect: '4:3',
  durations: [],
  defaultDuration: null,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Главный субъект', 'Действие или поза', 'Ключевой стиль', 'Контекст, свет и детали', 'Текст в кавычках'],
  examples: [
    'Флакон нишевого парфюма из тёмно-зелёного рифлёного стекла стоит на постаменте из травертина; за ним — мягкая тень листьев на стене цвета топлёного молока. Камера на уровне флакона, 85 мм, f/4, боковой солнечный свет лежит на гранях стекла. Рядом лежит разрезанный инжир, на фоне — размытая ветка оливы. Текст на этикетке: "FIGUE NOIRE", тонким шрифтом с засечками, цвет #E9DDC7.',
    'Редакционный портрет девушки с короткой стрижкой в объёмном сером пальто на ветреном морском пирсе. Она смотрит в сторону, ветер поднимает воротник; снято на Kodak Portra 400, 50 мм, f/2, пасмурный день, приглушённые сине-серые тона и тёплая кожа.',
  ],
  guide: `Write a FLUX.2 prompt in natural, concrete English. FLUX.2 has no negative prompts: always state what you want, never what to avoid ("empty street", "sharp focus throughout", "uncluttered background"). Put the most important element early. Priority order: main subject → key action or pose → critical style → essential context → secondary details.
A medium-length prompt (roughly 30–80 words) is ideal for most scenes. Go longer only when the scene genuinely needs more specification; do not pad. Describe materials, textures, color, weather, time of day, light direction and the mood through visible facts. For photography, specify camera body, lens, aperture or film stock where it improves authenticity. For illustration or design, name the medium, line quality, palette and composition. Use palette names or hex codes when precise brand colors matter.
Typography is a FLUX.2 strength: put every exact phrase in double quotation marks, state its placement, type style, size, weight and color, and keep copy concise. Associate a hex color clearly with the object it belongs to. Do not add extra captions, logos or watermarks.
For editing and multi-reference work, Reference 1 is the source image. State exactly what changes and what stays visually identical. When several references are present, assign each a job ("the jacket from reference image 2", "the lighting from reference image 3") and describe the unified final image. Use natural language, not JSON, unless the user explicitly asks for a JSON prompt. Never mention local files, file paths or URLs. Aspect ratio is an external setting: compose for it, but do not append parameters, flags, labels or Markdown. Return only the prompt text.`,
};

const gptImage = {
  id: 'gpt-image',
  name: 'GPT Image',
  vendor: 'OpenAI',
  category: 'image',
  accent: '#74d6b6',
  mark: 'GI',
  tagline: 'Продуманная арт-дирекция и аккуратный текст',
  description: 'Подробный естественный язык, ясная композиция и точные границы изменений при редактировании. Отлично держит текстовые инструкции.',
  tasks: [makeTask('create'), makeTask('edit')],
  aspects: IMAGE_ALL,
  defaultAspect: '4:3',
  durations: [],
  defaultDuration: null,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Сцена и фон', 'Субъекты и детали', 'Действие и связи', 'Композиция', 'Свет и палитра', 'Точный текст'],
  examples: [
    'Обложка независимого кулинарного журнала: кремовый фон, в центре — натюрморт из спелых персиков, веточки тимьяна и фарфоровой миски на льняной скатерти, снятый сверху при мягком утреннем свете. В верхней трети крупный заголовок "LATE SUMMER" тёмно-зелёным жирным шрифтом с засечками; под ним маленькая строка "Recipes for the slow table". Тонкая рамка, много воздуха, редакционная фотография.',
    'Уютная читальная комната над книжным магазином: низкие книжные полки, зелёный диван, торшер с тёплой лампой и раскрытая книга на журнальном столике. За окном идёт снег, на стекле видны капли. Камера на уровне глаз, симметричная композиция, приглушённые зелёные и янтарные тона, мягкий вечерний свет.',
  ],
  guide: `Write detailed, natural-language art direction for OpenAI's GPT Image model. Think like a creative director briefing a visual team: describe the final image in concrete, observable terms. A reliable order is: scene or background → subject or subjects and their appearance → actions and relationships → composition and framing → lighting, mood and color palette → medium or photographic style → exact text with placement and typography. Prefer complete, clear sentences over keyword lists. Add enough specificity to remove ambiguity, but do not pad with generic quality buzzwords.
Text rendering is a strength: put every exact word or phrase in double quotation marks, describe font style, weight, size, color, case and position, and keep requested copy short and correctly spelled. Do not ask for extra captions, labels, logos or watermarks. Phrase constraints positively by describing the desired alternative ("an empty, uncluttered background" rather than "no clutter").
For edits, Reference 1 is the source image. State the edit precisely ("change only the background to ..."), then explicitly preserve the elements that must stay the same: identity, pose, clothing, framing, lighting, text, texture and so on. One coherent edit with clear preservation boundaries works best. For multiple references, assign each a concrete job. Never output file names, URLs or image placeholders.
Aspect ratio is an external setting; compose for it without flags, labels or Markdown. Return only the prompt text. Do not mention GPT Image or these instructions.`,
};

const nanoBanana = {
  id: 'nano-banana',
  name: 'Nano Banana',
  vendor: 'Google Gemini',
  category: 'image',
  accent: '#ffe36e',
  mark: 'NB',
  tagline: 'Живые сцены, фотореализм и точная типографика',
  description: 'Гиперконкретное описание того, что видно в кадре: субъект, действие, сцена, композиция, стиль, свет. Сильна в редактировании по референсам.',
  tasks: [makeTask('create'), makeTask('edit')],
  aspects: IMAGE_ALL,
  defaultAspect: '4:5',
  durations: [],
  defaultDuration: null,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Субъект', 'Действие', 'Среда', 'Композиция', 'Стиль и свет', 'Точный текст'],
  examples: [
    'Дизайнерский плакат выставки современной фотографии. Кремовый бумажный фон с едва заметной фактурой; в центре — чёрно-белая фотография пустого автобусного окна, за которым размыт утренний город. Над ней крупный заголовок "ТИШИНА В КАДРЕ" тёмно-синим гротеском, под ним тонкая строка "Фотография как пауза". Внизу слева — даты "12.02 — 30.04" и место "Дом фотографии". Строгая швейцарская сетка, много воздуха, один красный акцент в виде маленькой точки.',
    'Фотография семейного ужина в саду на юге Франции: длинный деревянный стол под старой оливой, льняная скатерть, блюда с томатами и персиками, графин с вином, тёплые блики закатного солнца сквозь листву. Люди частично в кадре — только руки, смех и движение. Снято на плёнку 35 мм, небольшая глубина резкости, естественные тёплые цвета.',
  ],
  guide: `Write a rich, concrete prompt for Google's Gemini image model (Nano Banana) in natural language. For a new image, follow: subject → action → setting or context → composition and framing → style or medium → lighting and color → camera details. Be hyper-specific about what the viewer sees: materials, textures, colors, spatial relationships, viewpoint, lens, light source and atmosphere.
Use positive framing: describe the desired state ("an empty street at dawn", "a clean, uncluttered backdrop") instead of listing things to avoid. Avoid vague mood words without visual evidence. For photorealism, use photographic language such as camera, lens, film stock and lighting setup; for illustration or 3D, specify medium, brush or material treatment and render finish.
For edits, Reference 1 is the source image. Explicitly state what changes and what must remain unchanged: identity, face, pose, wardrobe, composition, background, lighting, text. For multiple references, identify what each contributes ("the person's face from reference image 1; the jacket style from reference image 2") and combine them into one coherent image. Put supplied text in double quotation marks, preserve its exact spelling and language, and specify placement, hierarchy, type style and color. Do not add extra captions or logos unless asked.
Aspect ratio is set outside the prompt: compose for it, but do not add flags, labels, Markdown or URLs. Never mention local files or these instructions. Return only the prompt text.`,
};

const krea2 = {
  id: 'krea-2',
  name: 'Krea 2',
  vendor: 'Krea AI',
  category: 'image',
  accent: '#9de2ff',
  mark: 'K2',
  tagline: 'Естественный язык, свет и материал — плюс редактирование по референсам',
  description:
    'Krea 2 читает промпт как обычную речь: сцена, свет, оптика и стиль без свалки тегов. Для правок — Krea Edit и Krea 2 Identity Edit с жёстким порядком референсов: субъект первым, одежда или объект вторым.',
  tasks: [
    makeTask('create', {
      label: 'Создать (Krea 2)',
      desc: 'Текст в изображение: фотореализм, свет, композиция и авторский стиль.',
      maxImages: 0,
      guide: KREA2_T2I_GUIDE,
    }),
    makeTask('edit', {
      label: 'Редактировать (Krea Edit / Identity Edit)',
      desc: 'Заменить одежду, объект, фон или локацию, сохранив субъект и композицию.',
      minImages: 1,
      maxImages: 4,
      guide: KREA2_EDIT_GUIDE,
      example:
        'Заменить пальто героини на красный шерстяной жакет со второго референса. Сохранить лицо, причёску, позу, фон и освещение первого референса без изменений.',
    }),
  ],
  aspects: IMAGE_ALL,
  defaultAspect: '1:1',
  durations: [],
  defaultDuration: null,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Субъект и сцена', 'Композиция и оптика', 'Свет и атмосфера', 'Материал и стиль'],
  examples: [
    'Редакционный портрет женщины лет сорока в мастерской керамиста: она держит на ладони только что обожжённую чашку землистого цвета, на её фартуке следы глины. За окном — мягкий серый день, внутри — тёплый свет глиняной лампы. Камера на уровне глаз, 85 мм, малая глубина резкости, плёнка Kodak Portra 400, спокойная палитра терракоты, оливкового и кремового.',
    'Сюрреалистичный дом на спине огромной черепахи, которая медленно идёт через заливной луг в синий час. В окнах дома горит тёплый свет, из трубы поднимается дым. Вжух — низкая точка съёмки, широкая композиция, живопись гуашью с видимой бумажной фактурой, палитра индиго, мшисто-зелёного и янтарного.',
  ],
  guide: KREA2_T2I_GUIDE,
};

const sdxl = {
  id: 'stable-diffusion-xl',
  name: 'Stable Diffusion XL',
  vendor: 'Stability AI / сообщество',
  category: 'image',
  accent: '#ff9bb8',
  mark: 'XL',
  tagline: 'Точечные теги, вес акцентов и negative prompt',
  description: 'Два поля: сжатый положительный промпт по важности деталей и отдельный negative prompt против артефактов и нежелательных элементов.',
  tasks: [makeTask('create'), makeTask('edit')],
  aspects: ['1:1', '4:5', '3:4', '2:3', '3:2', '4:3', '16:9', '9:16'],
  defaultAspect: '1:1',
  durations: [],
  defaultDuration: null,
  supportsImages: true,
  supportsNegative: true,
  forceEnglish: false,
  skeleton: ['PROMPT: субъект, детали, среда', 'свет, композиция, стиль', 'NEGATIVE PROMPT: артефакты и лишнее'],
  examples: [
    'Маленький белый дом с черепичной крышей на скалистом берегу, тёплый свет в окнах, чайки в бледно-золотом небе, волны с белой пеной у камней, густая трава на переднем плане. Широкий план, золотой час, мягкий контровой свет, живописная иллюстрация гуашью, приглушённая палитра, детализированные мазки.',
    'Портрет молодой женщины-ботаника в оранжерее: она держит планшет с засушенными листьями, на ней льняная рубашка и кожаный фартук, вокруг — папоротники и стеклянные банки с семенами. Средний план, естественный свет сквозь стеклянную крышу, 50 мм, малая глубина резкости, редакционная фотография, натуральная палитра.',
  ],
  guide: `Write a Stable Diffusion XL prompt as two fields: a positive prompt and a negative prompt.
POSITIVE: use comma-separated descriptive phrases, not full sentences. Order by importance: subject count and identity → distinctive attributes → pose and expression → clothing and props → environment → lighting → composition, shot and lens → style, medium and quality cues. Aim for roughly 40–90 words; Stable Diffusion gains little from very long prompts. Put the most important concept first. Use two to four relevant quality or style cues (for example: cinematic lighting, sharp focus, editorial photograph, or watercolor illustration, soft edges), never an indiscriminate pile of buzzwords. Parenthetical emphasis such as (red coat:1.2) may be used sparingly and only when emphasis genuinely matters.
NEGATIVE: a concise comma-separated list (roughly 10–30 items) of artifacts and unwanted content relevant to this prompt, such as lowres, blurry, deformed hands, extra fingers, extra limbs, watermark, text, plus scene-specific unwanted elements. Never negate something the positive prompt requires. Do not include sampler, steps, CFG, seed or size values in either field. If the brief explicitly asks for "no text", include text and watermark in the negative; if it asks for a visible sign, do not negate text.
Text in images renders unreliably in SDXL: keep requested visible text short and simple, quote it exactly inside the positive prompt and name its placement. Do not add commentary about this limitation to the output.
For edits, Reference 1 is the source image for img2img or ControlNet style workflows: describe the full desired end image, preserving identity, composition and unmentioned details where requested. For references used only as guides, translate the useful visual traits into words. Never output file names, URLs, weights, LoRA tags or parameter flags. Aspect ratio is external: compose for it.
The output contract's literal field labels are PROMPT: and NEGATIVE PROMPT:. Return exactly those two sections and nothing else.`,
};

const ideogram = {
  id: 'ideogram-4-6',
  name: 'Ideogram 4.6 Dev',
  vendor: 'Ideogram AI',
  category: 'image',
  accent: '#ff8d7d',
  mark: 'I46',
  tagline: 'Структурированные JSON-портреты сцены, текста и правок',
  description:
    'Ideogram 4.6 Dev лучше всего раскрывается через JSON-caption: high_level_description, style_description и compositional_deconstruction с точными текстовыми элементами. Для редактирования — instruction_caption с изменениями и списком сохранённого. NAG negative prompt при необходимости включается в рантайме.',
  outputFormat: 'json',
  tasks: [
    makeTask('create', {
      label: 'Создать (JSON caption)',
      desc: 'Текст в изображение: сцена, плакат, типографика и раскладка в структуре JSON.',
      minImages: 0,
      maxImages: 0,
      guide: IDEOGRAM_4_6_T2I_GUIDE,
    }),
    makeTask('edit', {
      label: 'Редактировать (instruction_caption)',
      desc: 'Правка по референсам: что меняется, что сохраняется и как меняется стиль.',
      minImages: 1,
      maxImages: 4,
      guide: IDEOGRAM_4_6_EDIT_GUIDE,
      example:
        'Заменить фон на вечернюю террасу у моря. Сохранить героиню, её лицо, причёску, позу, одежду и освещение фигуры без изменений. Добавить тёплые отблески заката в волосах и на стекле.',
    }),
  ],
  aspects: ['1:1', '4:5', '3:4', '2:3', '3:2', '4:3', '16:9', '9:16'],
  defaultAspect: '4:5',
  durations: [],
  defaultDuration: null,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: true,
  languageNote:
    'JSON-схема и описания Ideogram 4.6 Dev пишутся на английском. Точный текст в кадре сохраняет язык оригинала; переводы не добавляются.',
  skeleton: [
    'high_level_description',
    'style_description: photo / art_style',
    'compositional_deconstruction: background',
    'elements: obj и text, bbox',
  ],
  examples: [
    'Плакат выставки современной фотографии. Кремовый бумажный фон; в центре чёрно-белая фотография пустого автобусного окна, за которым размыт утренний город. Над ней крупный заголовок «ТИШИНА В КАДРЕ» тёмно-синим гротеском, под ним тонкая строка «Фотография как пауза». Внизу слева даты «12.02 — 30.04» и место «Дом фотографии». Строгая швейцарская сетка, много воздуха, маленькая красная точка как единственный акцент.',
    'Обложка независимого кулинарного журнала: кремовый фон, в центре натюрморт из спелых персиков, веточки тимьяна и фарфоровой миски на льняной скатерти, снятый сверху при мягком утреннем свете. В верхней трети крупный заголовок "LATE SUMMER" тёмно-зелёным жирным шрифтом с засечками; под ним маленькая строка "Recipes for the slow table". Тонкая рамка, много воздуха, редакционная фотография.',
  ],
  guide: IDEOGRAM_4_6_T2I_GUIDE,
};

const seedream = {
  id: 'seedream',
  name: 'Seedream',
  vendor: 'ByteDance',
  category: 'image',
  accent: '#7fd1ff',
  mark: 'Sr',
  tagline: 'Редактирование по референсам и связные серии кадров',
  description: 'Конкретное описание субъекта, среды, света и стиля. В редактировании — явные изменения и список того, что должно остаться прежним.',
  tasks: [makeTask('create'), makeTask('edit')],
  aspects: IMAGE_ALL,
  defaultAspect: '4:5',
  durations: [],
  defaultDuration: null,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Субъект и детали', 'Действие и поза', 'Среда и свет', 'Композиция и стиль', 'Что меняем / что сохраняем'],
  examples: [
    'Редакционный портрет девушки с рыжими кудрями в шерстяном пальто цвета горчицы на фоне старой оранжереи. Она стоит у стеклянной стены, держит в руках букет сухоцветов и смотрит чуть мимо камеры; за стеклом — размытые силуэты пальм. Мягкий зимний свет, 85 мм, f/2, тёплая приглушённая палитра, детализированная фактура ткани и кожи, плёночная фотография.',
    'Исходное изображение: девушка в красном пальто на фоне студийного серого фона. Изменить фон на ночную улицу Токио после дождя с неоновыми отражениями в лужах; сохранить лицо, причёску, позу, красное пальто, его фактуру и направление света на лице. Добавить в отражении витрин тёплые и холодные блики. Стиль — кинематографичная ночная фотография, 35 мм.',
  ],
  guide: `Write a prompt for ByteDance Seedream in natural, concrete English. For a new image, order the description: subject and identity details → action or pose → environment → lighting and atmosphere → composition and camera → style or medium → exact text. Be specific and visual; roughly 40–120 words usually works well. Repeat the defining features of a character, outfit or product consistently so they stay recognizable.
Text: put the exact copy in double quotation marks and specify placement, size, color and typography. Keep copy brief and do not add extra captions, labels, logos or watermarks unless the brief asks for them.
For editing, Reference 1 is the source image. State exactly what changes and then list what must stay the same: identity, facial features, structure, clothing, pose, background, lighting, text. Prefer one clear edit per prompt unless the brief explicitly asks for several coordinated changes. For multiple references, assign each a job ("the woman from reference image 1", "the product from reference image 2", "the palette of reference image 3") and merge them into one coherent final scene. Never output local file names, URLs or made-up reference tags.
For a multi-panel or storyboard request, describe the panels in clear order and keep characters, wardrobe, style and palette consistent across them. Avoid vague filler and contradictory styles. There is no negative field: state constraints positively. Aspect ratio is external; compose for it, but do not append flags, labels, Markdown or parameters. Return only the prompt text.`,
};

const universalImage = {
  id: 'universal-image',
  name: 'Другая имидж-модель',
  vendor: 'Универсальный профиль',
  category: 'image',
  accent: '#b9d38a',
  mark: 'I',
  tagline: 'Понятное описание кадра без специального синтаксиса',
  description: 'Для модели, которой нет в списке: субъект, композиция, свет, стиль и детали обычными словами, без флагов и тегов.',
  tasks: [makeTask('create'), makeTask('edit')],
  aspects: IMAGE_ALL,
  defaultAspect: '1:1',
  durations: [],
  defaultDuration: null,
  supportsImages: true,
  supportsNegative: false,
  forceEnglish: false,
  skeleton: ['Субъект', 'Поза или действие', 'Среда', 'Композиция', 'Свет и палитра', 'Стиль и детали'],
  examples: [
    'Натюрморт с чашкой дымящегося чая на подоконнике старого деревянного дома. За окном — туманное утро, ветка яблони с каплями дождя, на стекле видны разводы. Керамическая чашка ручной работы, вязаный плед на подоконнике, рядом раскрытая книга. Мягкий рассеянный свет, приглушённые зелёные и янтарные тона, тёплая живописная фотография.',
  ],
  guide: `Write a general-purpose text-to-image prompt for an unspecified modern image model, in natural language. Order the description: subject → key visual attributes → action or pose → environment → composition and framing → lighting and color → style or medium → specific details. Make every quality concrete and visible; prefer specific nouns, materials and light behavior over vague boosters.
For photography, mention camera, lens, light quality and film stock where useful; for illustration or design, mention medium, palette and line or brush treatment. Put exact visible text in double quotation marks and specify its placement and style. Do not request watermarks, captions or extra logos unless the brief explicitly needs them.
If editing, Reference 1 is the source image: state exactly what changes and what stays the same. If reference images are supplied for creation, assign each a clear role and translate its useful traits into words. Never output URLs, local file names, base64, parameters, flags or invented reference tags. Phrase exclusions positively. Return only the prompt text, with no labels, Markdown or commentary.`,
};

export const TARGETS = [
  {
    id: 'minimax-h3',
    name: 'MiniMax H3',
    vendor: 'MiniMax · Hailuo',
    category: 'video',
    accent: '#ff8052',
    mark: 'H3',
    tagline: 'Кинематографичный таймлайн, звук и точные референсы',
    description: 'Официальная структура H3: сцены с таймингом, язык камеры, диалоги в <d>-тегах и отдельные поля звука и музыки. Для работы с образами — полный разбор референсов.',
    tasks: H3_TASKS,
    aspects: VIDEO_WIDE,
    defaultAspect: '16:9',
    durations: [4, 5, 6, 8, 10, 12, 15],
    defaultDuration: 8,
    supportsImages: true,
    supportsNegative: false,
    forceEnglish: true,
    languageNote:
      'Официальный формат H3 пишется на английском; реплики, диалоги и видимый текст сохраняют язык оригинала.',
    skeleton: ['integrated_multimodal_description', 'overall_soundscape', 'non_diegetic_music'],
    examples: [
      'Раннее утро, маленькая пекарня на углу просыпается до рассвета. Пекарь открывает деревянные ставни, ставит на прилавок первую буханку и тихо говорит: «Первая партия готова». За окном моросит дождь, внутри тёплый янтарный свет. Камера медленно наезжает от витрины к пекарю, затем переходит на крупный план пара над хлебом. Без закадровой музыки.',
    ],
  },
  veo,
  sora,
  kling,
  runway,
  seedance,
  ltx25,
  universalVideo,
  minimaxH3Image,
  flux3Klein,
  qwenImage,
  zImage,
  krea2,
  boogu,
  ernie,
  ideogram,
  { id: 'midjourney', ...midjourney },
  flux,
  gptImage,
  nanoBanana,
  sdxl,
  seedream,
  universalImage,
];

// ---------------------------------------------------------------------------
// Пользовательские профили
// ---------------------------------------------------------------------------

function baseCustomTask(id, category) {
  const meta = TASK_META[id];
  const copy = { ...meta };
  if (category === 'video') {
    copy.minImages = meta.maxImages === 0 ? 0 : meta.minImages;
  }
  return { id, ...copy };
}

export const CUSTOM_TASK_TEMPLATES = {
  video: [
    baseCustomTask('text-to-video', 'video'),
    baseCustomTask('first-frame', 'video'),
    baseCustomTask('last-frame', 'video'),
    baseCustomTask('first-last', 'video'),
    baseCustomTask('reference', 'video'),
  ],
  image: [baseCustomTask('create', 'image'), baseCustomTask('edit', 'image')],
};

// ---------------------------------------------------------------------------
// Публичный каталог и сборка запроса
// ---------------------------------------------------------------------------

export const TASK_EXAMPLES = {
  'first-frame': 'Оживи кадр: героиня медленно поворачивает голову к камере, ветер шевелит волосами, камера плавно отъезжает. Сохрани её внешность, одежду, свет и детали фона.',
  'last-frame': 'Камера летит над ночным городом, постепенно замедляясь, и опускается к освещённому окну, в котором виден силуэт. Финал — кадр с этим окном.',
  'first-last': 'Герой стоит перед закрытой дверью, затем решается и открывает её; камера следует за ним в проём. Начало — у двери, финал — в саду за порогом.',
  reference: 'Собрать сцену по референсам: внешность героя, крой и цвет пальто, атмосфера и палитра локации. Герой идёт по вечерней улице под дождём, камера следует сбоку.',
  edit: 'Заменить фон на вечернюю террасу у моря, сохранив героя, его позу, одежду, свет на лице и резкость. Добавить тёплые отблески заката.',
  create: 'Создать образ для обложки: один герой в выразительной среде, ясная композиция, характерный свет и продуманная палитра.',
  'text-to-video': 'Короткая кинематографичная сцена с одним героем, ясным действием, выразительной камерой и продуманным звуком.',
};

export function buildCustomTarget(core = {}) {
  const name = String(core.name || '').trim().slice(0, 60);
  const guide = String(core.guide || '').trim().slice(0, 8000);
  const category = core.category === 'image' ? 'image' : 'video';
  if (!name) throw Object.assign(new Error('Укажите название модели.'), { status: 400 });
  if (!guide) throw Object.assign(new Error('Опишите правила письма для этой модели.'), { status: 400 });
  const accent = CATEGORIES[category].accent;
  return {
    id: 'custom',
    name,
    vendor: 'Своя модель',
    category,
    accent,
    mark: name.replace(/[^0-9A-Za-zА-Яа-яЁё]/g, '').slice(0, 2).toUpperCase() || 'AP',
    tagline: String(core.tagline || '').trim().slice(0, 160) || 'Пользовательский профиль',
    description: 'Ваши правила письма для этой модели.',
    tasks: (CUSTOM_TASK_TEMPLATES[category] || []).map((task) => ({ ...task })),
    aspects: category === 'video' ? [...VIDEO_WIDE] : [...IMAGE_ALL],
    defaultAspect: '16:9',
    durations: category === 'video' ? [4, 5, 6, 8, 10, 12] : [],
    defaultDuration: category === 'video' ? 8 : null,
    supportsImages: true,
    supportsNegative: Boolean(core.supportsNegative),
    forceEnglish: false,
    skeleton:
      category === 'video'
        ? ['Стиль и формат', 'Субъект', 'Действие', 'Камера и свет', 'Звук и речь']
        : ['Сюжет', 'Композиция', 'Свет и палитра', 'Стиль', 'Точные детали'],
    examples: [],
    isCustom: true,
    guide,
  };
}

const PUBLIC_TARGET_FIELDS = [
  'id',
  'name',
  'vendor',
  'category',
  'accent',
  'mark',
  'tagline',
  'description',
  'aspects',
  'defaultAspect',
  'durations',
  'defaultDuration',
  'supportsImages',
  'supportsNegative',
  'forceEnglish',
  'languageNote',
  'outputFormat',
  'skeleton',
  'examples',
  'isCustom',
];

export function publicTarget(target) {
  const result = {};
  for (const key of PUBLIC_TARGET_FIELDS) {
    if (target[key] !== undefined) result[key] = target[key];
  }
  result.tasks = target.tasks.map(({ id, label, desc, minImages, maxImages, example, exampleImageCount }) => ({
    id,
    label,
    desc,
    minImages,
    maxImages,
    ...(example ? { example } : {}),
    ...(exampleImageCount !== undefined ? { exampleImageCount } : {}),
  }));
  return result;
}

export function getBuiltinTarget(id) {
  return TARGETS.find((target) => target.id === id) || null;
}

export function getPublicCatalog(templates = []) {
  return {
    categories: CATEGORIES,
    ratios: RATIOS,
    referenceRoles: REFERENCE_ROLES,
    styleOptions: STYLE_OPTIONS,
    lightingOptions: LIGHTING_OPTIONS,
    cameraOptions: CAMERA_OPTIONS,
    targets: TARGETS.map(publicTarget),
    customTaskTemplates: CUSTOM_TASK_TEMPLATES,
    taskExamples: TASK_EXAMPLES,
    templates,
  };
}

// Карта фраз для сборки системного запроса.
export function resolveOption(options, id) {
  return options.find((option) => option.id === id) || options[0];
}
