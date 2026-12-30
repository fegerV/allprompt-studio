// Генератор случайных идей для image-моделей.
// Работает полностью в браузере, без Ollama: собирает черновик идеи из
// слов-мотивов и случайных визуальных решений. Готовый промпт под конкретную
// модель по-прежнему пишет выбранная модель-промптограф по профилю цели.

export const MAX_SEED_WORDS = 8;

export const RANDOM_SEED_SETS = [
  ['кот', 'маяк', 'дождь'],
  ['неон', 'чайник', 'ночь'],
  ['балерина', 'лес', 'туман'],
  ['космос', 'рынок', 'утро'],
  ['велосипед', 'пекарня', 'закат'],
  ['корабль', 'библиотека', 'снег'],
];

// Замки для переигровки идеи: замороженная часть берётся из previous.
export const RANDOM_LOCKS = [
  {
    id: 'subject',
    label: 'Сюжет',
    hint: 'Вступление, главный мотив и дополнительная деталь',
  },
  {
    id: 'setting',
    label: 'Место',
    hint: 'Локация, в которой происходит сцена',
  },
  {
    id: 'lighting',
    label: 'Свет',
    hint: 'Характер освещения и тени',
  },
  {
    id: 'camera',
    label: 'Камера',
    hint: 'Ракурс, оптика и композиция кадра',
  },
  {
    id: 'style',
    label: 'Стиль',
    hint: 'Техника, палитра и настроение',
  },
];

const LOCK_IDS_BY_MODE = {
  create: RANDOM_LOCKS.map((lock) => lock.id),
  edit: RANDOM_LOCKS.filter((lock) => lock.id !== 'camera').map((lock) => lock.id),
};

function normalizeMode(mode) {
  return mode === 'edit' ? 'edit' : 'create';
}

export function randomLocksForMode(mode = 'create') {
  const allowed = LOCK_IDS_BY_MODE[normalizeMode(mode)];
  return RANDOM_LOCKS.filter((lock) => allowed.includes(lock.id));
}

const SEED_POOL = [
  'кот',
  'маяк',
  'дождь',
  'неон',
  'чайник',
  'ночь',
  'балерина',
  'лес',
  'туман',
  'космос',
  'рынок',
  'утро',
  'велосипед',
  'пекарня',
  'закат',
  'корабль',
  'библиотека',
  'снег',
  'окно',
  'лампа',
  'море',
  'поезд',
  'сад',
  'книга',
  'часы',
  'птицы',
  'стекло',
  'телефон',
  'мост',
  'чай',
];

const CREATE_INTROS = [
  'Один выразительный кадр с ясным визуальным центром.',
  'Момент, который выглядит как остановленный кадр из фильма.',
  'Поэтичная сцена с ощущением недосказанной истории.',
  'Смелая сюрреалистичная композиция, где образы живут в одном пространстве.',
  'Камерная зарисовка, в которой привычные вещи выглядят непривычно.',
];

const WORLDS = [
  'старая оранжерея на краю ночного города',
  'маленькая мастерская, залитая утренним светом',
  'пустой перрон, уходящий в туман',
  'крыша дома над шумным рынком',
  'библиотека с высокими окнами',
  'берег моря после дождя',
  'ночная улица с мокрым асфальтом',
  'заброшенный кинотеатр',
  'кухня с медной посудой',
  'сад с переросшими растениями',
  'чердак с круглым окном',
  'кафе у окна в синий час',
  'мост, окружённый туманом',
  'магазин странных вещей',
  'галерея с длинными тенями',
  'поезд, идущий сквозь сумерки',
];

const COMPOSITIONS = [
  'главный мотив в центре, остальные элементы поддерживают его и не перекрывают',
  'асимметричная композиция с ведущей диагональю',
  'много воздуха и ясный силуэт',
  'плотный передний план и глубина на заднем',
  'ритмичное чередование крупных и мелких деталей',
  'низкая линия горизонта и простор над ней',
];

const LIGHTING = [
  'мягкий контровой, из окна; на стекле тёплые блики, в глубине холодные синие тени',
  'тёплый свет лампы, падающий сбоку',
  'холодный утренний свет, рассеянный туманом',
  'драматичный боковой свет с длинными тенями',
  'рассеянный свет пасмурного дня',
  'неоновые блики, смешанные с уличным светом',
  'золотой час, низкое солнце за спиной',
  'свечной свет и глубокие тени',
];

const PALETTES = [
  'глубокий индиго, медь и молочный',
  'оливковый, терракота и кремовый',
  'чёрно-белая с одним красным акцентом',
  'бирюзовый, песочный и коралловый',
  'холодный синий, серебро и янтарь',
  'приглушённые землистые тона',
  'пудровый розовый, пепельный и тёмный шоколад',
  'графитовый, лимонный и белый',
];

const CAMERAS = [
  'на уровне глаз, 50 мм, малая глубина резкости',
  'чуть сверху, 35 мм, широкий кадр',
  'крупный план, 85 мм, мягкое боке',
  'низкий ракурс, 24 мм, динамичная перспектива',
  'симметрично, 50 мм, взгляд прямо в центр',
  'через плечо, 35 мм, естественная перспектива',
];

const MEDIUMS = [
  'редакционная фотография',
  'плёночная фотография с лёгким зерном',
  'цифровая живопись',
  '3D-рендер',
  'акварельная иллюстрация',
  'смешанный коллаж',
  'графический постер',
  'документальная фотография',
];

const MOODS = [
  'тихое и созерцательное',
  'немного тревожное, как перед важным открытием',
  'тёплое и ностальгическое',
  'лёгкое и ироничное',
  'торжественное и прохладное',
  'мечтательное и туманное',
  'собранное и сосредоточенное',
];

const DETAILS = [
  'по стеклу ползут капли',
  'ветер шевелит ткань',
  'в воздухе висит пыль',
  'в лужах дрожат отражения',
  'из-за угла пробивается тёплый свет',
  'вдали мерцают огни',
  'на поверхностях лежат длинные тени',
  'с края кадра свисают листья',
  'в отражении мелькает силуэт',
];

const EDIT_KINDS = [
  ({ world, lighting, palette, mood, motifs }) =>
    [
      `Заменить фон на новую локацию — ${world}. В новой части сцены должны присутствовать мотивы: ${joinRu(motifs)}.`,
      `Свет новой локации — ${lighting}.`,
      `Палитра новой локации — ${palette}.`,
      `Атмосфера новой части — ${mood}.`,
    ].join('\n'),
  ({ motifs }) =>
    [
      `Добавить в сцену мотивы: ${joinRu(motifs)}.`,
      'Разместить их так, чтобы они читались, не перекрывали героев или главные объекты и не ломали исходную композицию.',
      'Новые мотивы должны быть вписаны в существующий свет и палитру изображения; общий свет не менять.',
    ].join('\n'),
  ({ world, lighting, palette, mood, motifs }) =>
    [
      `Перенести действие в новую локацию — ${world}; сохранить героев или главные объекты, их позы и ракурс.`,
      `В новой сцене должны присутствовать мотивы: ${joinRu(motifs)}.`,
      `Свет новой локации — ${lighting}.`,
      `Палитра новой локации — ${palette}.`,
      `Атмосфера новой части — ${mood}.`,
    ].join('\n'),
  ({ medium, palette, mood, motifs }) =>
    [
      `Сменить стиль изображения. Новая стилистика — ${medium}; сохранить сюжет, героев и композицию.`,
      `Добавить мотивы: ${joinRu(motifs)} как второстепенные детали в новой стилистике.`,
      `Палитра новой стилистики — ${palette}.`,
      `Настроение новой стилистики — ${mood}.`,
    ].join('\n'),
  ({ lighting, palette, motifs }) =>
    [
      `Изменить освещение и общую палитру: ${lighting}.`,
      `Новая палитра — ${palette}; сохранить сюжет, героев, позы и композицию.`,
      `Добавить мотивы: ${joinRu(motifs)} как акценты, не меняя остальное.`,
    ].join('\n'),
];

const CREATE_PARTS = {
  intros: CREATE_INTROS,
  worlds: WORLDS,
  compositions: COMPOSITIONS,
  lighting: LIGHTING,
  palettes: PALETTES,
  cameras: CAMERAS,
  mediums: MEDIUMS,
  moods: MOODS,
  details: DETAILS,
};

const EDIT_PARTS = {
  worlds: WORLDS,
  lighting: LIGHTING,
  palettes: PALETTES,
  moods: MOODS,
  mediums: MEDIUMS,
};

function pickIndex(list, rng = Math.random) {
  return Math.min(list.length - 1, Math.max(0, Math.floor(rng() * list.length)));
}

function pick(list, rng = Math.random) {
  return list[pickIndex(list, rng)];
}

function cleanMotif(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .replace(/^[«»"'.,;:!?()[\]{}]+|[«»"'.,;:!?()[\]{}]+$/g, '')
    .trim()
    .slice(0, 40);
}

function uniqueWords(words) {
  const result = [];
  const seen = new Set();
  for (const raw of words) {
    const word = cleanMotif(raw);
    const key = word.toLowerCase();
    if (!word || seen.has(key)) continue;
    seen.add(key);
    result.push(word);
  }
  return result;
}

function joinRu(items) {
  if (!items.length) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} и ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} и ${items[items.length - 1]}`;
}

export function parseSeedWords(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return [];
  const bySeparator = raw
    .split(/[,;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const parts = bySeparator.length > 1 ? bySeparator : raw.split(/\s+/).filter(Boolean);
  return uniqueWords(parts).slice(0, MAX_SEED_WORDS);
}

export function pickRandomSeedWords(rng = Math.random) {
  const count = 2 + Math.min(1, Math.floor(rng() * 2));
  const pool = [...SEED_POOL];
  const picked = [];
  while (picked.length < count && pool.length) {
    picked.push(pool.splice(Math.min(pool.length - 1, Math.floor(rng() * pool.length)), 1)[0]);
  }
  return picked;
}

function normalizeLocks(locks, mode) {
  const result = new Set();
  if (!locks) return result;
  const allowed = LOCK_IDS_BY_MODE[mode] || [];
  const entries = locks instanceof Set ? locks : Array.isArray(locks) ? locks : [];
  for (const entry of entries) {
    const id = typeof entry === 'string' ? entry : entry && typeof entry === 'object' ? entry.id : null;
    if (typeof id === 'string' && allowed.includes(id)) result.add(id);
  }
  return result;
}

function normalizeMotifs(words) {
  if (words == null) return [];
  return uniqueWords(words).slice(0, MAX_SEED_WORDS);
}

function readPart(parts, name) {
  if (!parts || typeof parts !== 'object') return null;
  const part = parts[name];
  return part && typeof part === 'object' ? part : null;
}

function isText(value) {
  return typeof value === 'string' && value.length > 0;
}

function isOperationIndex(value) {
  return Number.isInteger(value) && value >= 0 && value < EDIT_KINDS.length;
}

// Порядок random draw без замков: leadIndex, intro, world, composition,
// lighting, palette, camera, medium, mood, detail. Замороженные поля
// пропускают свой draw, не меняя порядок остальных.
function buildCreateIdea(motifs, rng, freeze = {}) {
  const subject = freeze.subject;
  const setting = freeze.setting;
  const lightingPart = freeze.lighting;
  const cameraPart = freeze.camera;
  const style = freeze.style;

  const frozenLead = subject && isText(subject.lead) ? subject.lead : '';
  let leadIndex = frozenLead
    ? motifs.findIndex((motif) => motif.toLowerCase() === frozenLead.toLowerCase())
    : -1;
  if (leadIndex < 0) {
    leadIndex = Math.min(motifs.length - 1, Math.floor(rng() * motifs.length));
  }
  const lead = motifs[leadIndex] || '';
  const others = motifs.filter((_, index) => index !== leadIndex);

  const intro = subject && isText(subject.intro) ? subject.intro : pick(CREATE_PARTS.intros, rng);
  const world = setting && isText(setting.world) ? setting.world : pick(CREATE_PARTS.worlds, rng);
  const composition =
    cameraPart && isText(cameraPart.composition)
      ? cameraPart.composition
      : pick(CREATE_PARTS.compositions, rng);
  const lighting =
    lightingPart && isText(lightingPart.lighting)
      ? lightingPart.lighting
      : pick(CREATE_PARTS.lighting, rng);
  const palette = style && isText(style.palette) ? style.palette : pick(CREATE_PARTS.palettes, rng);
  const camera =
    cameraPart && isText(cameraPart.camera) ? cameraPart.camera : pick(CREATE_PARTS.cameras, rng);
  const medium = style && isText(style.medium) ? style.medium : pick(CREATE_PARTS.mediums, rng);
  const mood = style && isText(style.mood) ? style.mood : pick(CREATE_PARTS.moods, rng);
  const detail = subject && isText(subject.detail) ? subject.detail : pick(CREATE_PARTS.details, rng);

  const lines = [
    intro,
    `Слова-мотивы: ${joinRu(motifs)}. Это визуальные образы; текст добавляй только если он прямо указан в словах.`,
    others.length
      ? `Главный мотив — ${lead}; его дополняют ${joinRu(others)}.`
      : `Главный мотив — ${lead}.`,
    `Место действия — ${world}.`,
    `Композиция — ${composition}.`,
    `Свет — ${lighting}.`,
    `Палитра — ${palette}.`,
    `Камера — ${camera}.`,
    `Стиль — ${medium}.`,
    `Настроение — ${mood}.`,
    `Дополнительная деталь — ${detail}.`,
  ];
  return {
    brief: lines.join('\n'),
    parts: {
      subject: { intro, lead, detail },
      setting: { world },
      lighting: { lighting },
      camera: { camera, composition },
      style: { medium, palette, mood },
    },
  };
}

// Порядок random draw без замков: operation, world, lighting, palette,
// mood, medium. В edit камеры нет, а subject хранит индекс направления правки.
function buildEditIdea(motifs, rng, freeze = {}) {
  const subject = freeze.subject;
  const setting = freeze.setting;
  const lightingPart = freeze.lighting;
  const style = freeze.style;

  const frozenOperation = subject && isOperationIndex(subject.operationIndex)
    ? subject.operationIndex
    : null;
  const operationIndex = frozenOperation === null ? pickIndex(EDIT_KINDS, rng) : frozenOperation;
  const operation = EDIT_KINDS[operationIndex];
  const world = setting && isText(setting.world) ? setting.world : pick(EDIT_PARTS.worlds, rng);
  const lighting =
    lightingPart && isText(lightingPart.lighting)
      ? lightingPart.lighting
      : pick(EDIT_PARTS.lighting, rng);
  const palette = style && isText(style.palette) ? style.palette : pick(EDIT_PARTS.palettes, rng);
  const mood = style && isText(style.mood) ? style.mood : pick(EDIT_PARTS.moods, rng);
  const medium = style && isText(style.medium) ? style.medium : pick(EDIT_PARTS.mediums, rng);
  const context = { motifs, world, lighting, palette, mood, medium };
  const lines = [
    'Случайная правка изображения.',
    `Слова-мотивы для новой части сцены: ${joinRu(motifs)}. Это визуальные образы; текст добавляй только если он прямо указан в словах.`,
    `Что изменить:\n${operation(context)}`,
    'Что сохранить:\nгероев или главные объекты, их внешность и форму, позы, исходный ракурс, резкость и все детали, не входящие в правку.',
  ];
  return {
    brief: lines.join('\n'),
    parts: {
      subject: { operationIndex },
      setting: { world },
      lighting: { lighting },
      style: { medium, palette, mood },
    },
  };
}

export function generateIdea({
  mode = 'create',
  words = [],
  rng = Math.random,
  locks = [],
  previous = null,
} = {}) {
  const normalizedMode = normalizeMode(mode);
  const activeLocks = normalizeLocks(locks, normalizedMode);
  const previousIdea = previous && previous.mode === normalizedMode ? previous : null;
  const previousParts =
    previousIdea && previousIdea.parts && typeof previousIdea.parts === 'object'
      ? previousIdea.parts
      : null;

  let motifs = normalizeMotifs(words);
  if (!motifs.length && activeLocks.has('subject') && previousIdea && previousIdea.words != null) {
    motifs = normalizeMotifs(previousIdea.words);
  }
  if (!motifs.length) motifs = pickRandomSeedWords(rng);

  const freeze = {
    subject: activeLocks.has('subject') ? readPart(previousParts, 'subject') : null,
    setting: activeLocks.has('setting') ? readPart(previousParts, 'setting') : null,
    lighting: activeLocks.has('lighting') ? readPart(previousParts, 'lighting') : null,
    camera: activeLocks.has('camera') ? readPart(previousParts, 'camera') : null,
    style: activeLocks.has('style') ? readPart(previousParts, 'style') : null,
  };

  const { brief, parts } =
    normalizedMode === 'edit' ? buildEditIdea(motifs, rng, freeze) : buildCreateIdea(motifs, rng, freeze);
  return {
    mode: normalizedMode,
    words: motifs,
    brief,
    parts,
  };
}
