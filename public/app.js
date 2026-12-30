// AllPrompt Studio — клиентская логика локальной студии промптов.
// Никаких внешних библиотек: только DOM, fetch и localStorage.

import { generateIdea, parseSeedWords, pickRandomSeedWords, RANDOM_SEED_SETS, randomLocksForMode } from './random-ideas.js';
import { promptModelLabel as formatPromptModelLabel } from './model-label.js';
import { evaluatePrompt } from './prompt-check.js';
import { buildTourSteps, moveTourIndex, tourProgressLabel, tourProgressPercent } from './onboarding.js';

const STORE = {
  settings: 'allprompt.settings.v1',
  draft: 'allprompt.draft.v1',
  history: 'allprompt.history.v1',
  customTargets: 'allprompt.customTargets.v1',
  tutorial: 'allprompt.tutorial.v1',
};

const DEFAULT_BASE = 'http://127.0.0.1:11434';
const DEFAULT_SETTINGS = {
  baseUrl: DEFAULT_BASE,
  model: 'gemma4:12b',
  theme: 'dark',
  temperature: 0.7,
  numCtx: 8192,
  thinking: false,
};

const VIEW_META = {
  studio: { eyebrow: 'ПРОМПТ-СТУДИЯ', title: 'Конструктор' },
  history: { eyebrow: 'БИБЛИОТЕКА', title: 'История' },
  favorites: { eyebrow: 'БИБЛИОТЕКА', title: 'Избранное' },
  templates: { eyebrow: 'ИДЕИ', title: 'Шаблоны' },
  settings: { eyebrow: 'СИСТЕМА', title: 'Настройки' },
};

const ALLOWED_VIEWS = Object.keys(VIEW_META);
const MAX_IMAGES = 4;
const ALLOWED_CONTEXTS = [4096, 8192, 12288, 16384, 32768];

let els = {};
let confirmState = null;
let toastSeq = 0;
let draftSaveTimer = null;
let storageWarned = false;
let ollamaRequestSeq = 0;
let generationTimer = null;
let customDialogContext = null;
let customDialogJustSaved = false;
let dragDepth = 0;
let randomPreviewTimer = null;
let lastRandomWords = '';
let randomIdeaState = { mode: 'create', rawWords: '', idea: null };
let lastRandomIdea = null;
const randomLockIds = new Set();
let promptCheckAutoOpenKey = '';
let tourState = null;
let translationAbort = null;
let translationRequestSeq = 0;

// ---------------------------------------------------------------------------
// Утилиты
// ---------------------------------------------------------------------------

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const nowId = (prefix = 'id') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const safeId = (value, prefix = 'p') => {
  const text = String(value || '');
  return /^[A-Za-z0-9_-]{3,80}$/.test(text) ? text : nowId(prefix);
};
const safeColor = (value, fallback = '#ff7a45') => (/^#[0-9a-fA-F]{3,8}$/.test(String(value || '')) ? value : fallback);
const icon = (name) => `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const str = (value, max = 100000) => (typeof value === 'string' ? value.slice(0, max) : '');

function pluralRu(count, forms) {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last === 1) return forms[0];
  if (last >= 2 && last <= 4) return forms[1];
  return forms[2];
}

function imageWordForms(count) {
  return count === 1 ? 'изображение' : pluralRu(count, ['изображение', 'изображения', 'изображений']);
}

function wordForms(count) {
  return pluralRu(count, ['слово', 'слова', 'слов']);
}

function countWords(text) {
  const clean = String(text || '').trim();
  return clean ? clean.split(/\s+/u).filter(Boolean).length : 0;
}

function slugify(value) {
  return String(value || 'prompt')
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'prompt';
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function timestampForFile(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}`;
}

function formatDate(ts) {
  const date = new Date(Number(ts));
  if (!Number.isFinite(date.getTime())) return '';
  const now = new Date();
  const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  const sameDay = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay) return `сегодня, ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `вчера, ${time}`;
  const options = { day: 'numeric', month: 'short' };
  if (date.getFullYear() !== now.getFullYear()) options.year = 'numeric';
  try {
    return `${new Intl.DateTimeFormat('ru-RU', options).format(date).replace(' г.', '')}, ${time}`;
  } catch {
    return `${date.toLocaleDateString()}, ${time}`;
  }
}

function formatDurationMs(ms) {
  const value = Number(ms) || 0;
  if (value <= 0) return '';
  if (value < 1000) return `${Math.round(value)} мс`;
  const seconds = value / 1000;
  if (seconds < 60) return `${seconds.toFixed(seconds < 10 ? 1 : 0).replace('.', ',')} с`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} мин ${Math.round(seconds % 60)} с`;
}

function formatSize(bytes) {
  const value = Number(bytes) || 0;
  if (!value) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
  let index = 0;
  let current = value;
  while (current >= 1024 && index < units.length - 1) {
    current /= 1024;
    index += 1;
  }
  return `${index === 0 ? Math.round(current) : current.toFixed(1).replace('.', ',')} ${units[index]}`;
}

function storageGet(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function setClass(element, name, active) {
  if (element) element.classList.toggle(name, Boolean(active));
}

// ---------------------------------------------------------------------------
// Модель состояния
// ---------------------------------------------------------------------------

const state = {
  catalog: null,
  view: 'studio',
  settings: loadSettings(),
  ollama: {
    status: 'checking',
    models: [],
    loaded: [],
    loadedSupported: false,
    version: '',
    error: '',
    baseUrl: DEFAULT_BASE,
  },
  customTargetsRaw: loadCustomTargetsRaw(),
  customTargets: [],
  history: [],
  targetId: null,
  taskId: null,
  brief: '',
  extra: '',
  aspectRatio: null,
  duration: null,
  style: 'auto',
  lighting: 'auto',
  camera: 'auto',
  outputLanguage: 'en',
  refs: [],
  refsNotice: '',
  prompt: '',
  negative: '',
  translation: '',
  translationNegative: '',
  translationStatus: 'idle',
  translationError: '',
  translationKey: '',
  translationOpen: true,
  resultMeta: null,
  currentEntryId: null,
  stats: null,
  undoStack: [],
  generating: false,
  addingRefs: false,
  abort: null,
  genKind: null,
  genStage: '',
  genStartedAt: 0,
  genModel: '',
  rawOutput: '',
  genSupportsNegative: false,
  targetDialogFilter: 'all',
  targetDialogQuery: '',
  libraryQuery: '',
  libraryFilter: 'all',
  templateFilter: 'all',
  editingCustomId: null,
  customReturnView: 'settings',
};

state.history = loadHistory();

function loadSettings() {
  const raw = storageGet(STORE.settings, {});
  const result = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    if (typeof raw.baseUrl === 'string' && raw.baseUrl.trim()) result.baseUrl = raw.baseUrl.trim();
    if (typeof raw.model === 'string' && raw.model.trim()) result.model = raw.model.trim();
    if (['dark', 'light', 'system'].includes(raw.theme)) result.theme = raw.theme;
    const temperature = Number(raw.temperature);
    if (Number.isFinite(temperature)) result.temperature = clamp(Math.round(temperature * 100) / 100, 0.2, 1);
    if (ALLOWED_CONTEXTS.includes(Number(raw.numCtx))) result.numCtx = Number(raw.numCtx);
    result.thinking = Boolean(raw.thinking);
  }
  return result;
}

function saveSettings() {
  storageSet(STORE.settings, state.settings);
}

function loadCustomTargetsRaw() {
  const raw = storageGet(STORE.customTargets, []);
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      id: /^custom-[A-Za-z0-9_-]{1,64}$/.test(String(item.id || '')) ? String(item.id) : nowId('custom'),
      name: str(item.name, 48).trim(),
      category: item.category === 'image' ? 'image' : 'video',
      tagline: str(item.tagline, 140).trim(),
      guide: str(item.guide, 8000).trim(),
      supportsNegative: Boolean(item.supportsNegative),
    }))
    .filter((item) => {
      if (!item.name || !item.guide || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
}

function saveCustomTargets() {
  storageSet(
    STORE.customTargets,
    state.customTargets.map((target) => ({
      id: target.id,
      name: target.name,
      category: target.category,
      tagline: target.tagline,
      guide: target.guide,
      supportsNegative: Boolean(target.supportsNegative),
    })),
  );
}

function buildClientCustomTarget(core) {
  if (!state.catalog) throw new Error('Каталог ещё не загружен.');
  const category = core.category === 'image' ? 'image' : 'video';
  const categoryInfo = state.catalog.categories[category];
  const markSource = String(core.name || '').replace(/[^0-9A-Za-zА-Яа-яЁё]/g, '');
  const templates = state.catalog.customTaskTemplates?.[category] || [];
  const aspects = category === 'video'
    ? ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9']
    : ['1:1', '4:5', '3:4', '2:3', '3:2', '4:3', '16:9', '9:16'];
  return {
    id: core.id,
    name: core.name,
    vendor: 'Своя модель',
    category,
    accent: categoryInfo.accent,
    mark: (markSource.slice(0, 2).toUpperCase() || 'AP'),
    tagline: core.tagline || 'Пользовательский профиль',
    description: 'Ваши правила письма для этой модели.',
    tasks: templates.map((task) => ({ ...task })),
    aspects,
    defaultAspect: aspects[0] === '1:1' ? '1:1' : aspects[0],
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
    guide: core.guide,
    isCustom: true,
  };
}

function normalizeFields(raw) {
  const fields = raw && typeof raw === 'object' ? raw : {};
  const duration = Number(fields.duration);
  return {
    brief: str(fields.brief, 6000),
    extra: str(fields.extra, 6000),
    aspectRatio: str(fields.aspectRatio, 12) || '16:9',
    duration: Number.isFinite(duration) && duration > 0 ? duration : null,
    style: str(fields.style, 40) || 'auto',
    lighting: str(fields.lighting, 40) || 'auto',
    camera: str(fields.camera, 40) || 'auto',
    outputLanguage: ['en', 'ru', 'brief'].includes(fields.outputLanguage) ? fields.outputLanguage : 'en',
  };
}

function normalizeStats(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const result = {};
  for (const key of ['totalMs', 'loadMs', 'promptEvalMs', 'promptEvalCount', 'evalMs', 'evalCount', 'elapsedMs']) {
    const value = Number(raw[key]);
    if (Number.isFinite(value) && value >= 0) result[key] = value;
  }
  if (typeof raw.doneReason === 'string') result.doneReason = raw.doneReason.slice(0, 40);
  if (typeof raw.model === 'string') result.model = raw.model.slice(0, 120);
  return Object.keys(result).length ? result : null;
}

function normalizeHistoryEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const prompt = str(raw.prompt, 30000).trim();
  if (!prompt) return null;
  const target = raw.target && typeof raw.target === 'object' ? raw.target : null;
  if (!target || !target.id) return null;
  const category = target.category === 'image' ? 'image' : 'video';
  const targetName = str(target.name, 100) || 'Модель';
  const snapshotRaw = raw.targetSnapshot && typeof raw.targetSnapshot === 'object' ? raw.targetSnapshot : null;
  const targetSnapshot = snapshotRaw
    ? {
        id: snapshotRaw.id ? safeId(snapshotRaw.id, 'custom') : undefined,
        name: str(snapshotRaw.name, 48) || targetName,
        category: snapshotRaw.category === 'image' ? 'image' : 'video',
        tagline: str(snapshotRaw.tagline, 140),
        guide: str(snapshotRaw.guide, 8000).trim(),
        supportsNegative: Boolean(snapshotRaw.supportsNegative),
      }
    : null;
  return {
    id: safeId(raw.id, 'p'),
    createdAt: Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
    favorite: Boolean(raw.favorite),
    target: {
      id: safeId(target.id, 't'),
      name: targetName,
      vendor: str(target.vendor, 100) || (target.isCustom ? 'Своя модель' : ''),
      category,
      accent: safeColor(target.accent, category === 'video' ? '#ff7a45' : '#b8ef6a'),
      mark: (str(target.mark, 4) || 'AP').toUpperCase(),
      isCustom: Boolean(target.isCustom),
    },
    targetSnapshot: targetSnapshot && targetSnapshot.guide ? targetSnapshot : null,
    taskId: str(raw.taskId, 50) || (category === 'video' ? 'text-to-video' : 'create'),
    taskLabel: str(raw.taskLabel, 80) || 'Промпт',
    fields: normalizeFields(raw.fields),
    refsMeta: Array.isArray(raw.refsMeta)
      ? raw.refsMeta.slice(0, MAX_IMAGES).map((item) => ({
          name: str(item?.name, 160),
          role: str(item?.role, 30) || 'auto',
        }))
      : [],
    prompt,
    negative: str(raw.negative, 20000).trim(),
    translation: str(raw.translation, 30000).trim(),
    translationNegative: str(raw.translationNegative, 20000).trim(),
    model: str(raw.model, 120),
    stats: normalizeStats(raw.stats),
  };
}

function loadHistory() {
  const raw = storageGet(STORE.history, []);
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const entries = [];
  for (const item of raw) {
    const entry = normalizeHistoryEntry(item);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    entries.push(entry);
    if (entries.length >= 120) break;
  }
  return entries;
}

function saveHistory() {
  if (storageSet(STORE.history, state.history)) return true;
  // Если браузер выделил мало места, сохраняем хотя бы последние записи.
  const trimmed = [...state.history]
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.createdAt - a.createdAt)
    .slice(0, 40)
    .sort((a, b) => b.createdAt - a.createdAt);
  state.history = trimmed;
  storageSet(STORE.history, state.history);
  if (!storageWarned) {
    storageWarned = true;
    showToast('В локальном хранилище мало места — история сокращена. Экспортируйте её в файл.', { type: 'error', duration: 7000 });
  }
  return false;
}

function draftSnapshot() {
  return {
    targetId: state.targetId,
    taskId: state.taskId,
    brief: state.brief,
    extra: state.extra,
    aspectRatio: state.aspectRatio,
    duration: state.duration,
    style: state.style,
    lighting: state.lighting,
    camera: state.camera,
    outputLanguage: state.outputLanguage,
    refs: state.refs,
    refsNotice: state.refsNotice,
    prompt: state.prompt,
    negative: state.negative,
    translation: state.translation,
    translationNegative: state.translationNegative,
    translationKey: state.translationKey,
    translationOpen: state.translationOpen !== false,
    resultMeta: state.resultMeta,
    currentEntryId: state.currentEntryId,
    stats: state.stats,
    savedAt: Date.now(),
  };
}

function persistDraftNow() {
  if (!state.catalog) return;
  clearTimeout(draftSaveTimer);
  draftSaveTimer = null;
  let ok = storageSet(STORE.draft, draftSnapshot());
  if (!ok) {
    const light = { ...draftSnapshot(), refs: [] };
    ok = storageSet(STORE.draft, light);
    if (!storageWarned) {
      storageWarned = true;
      showToast('Черновик с референсами не помещается в хранилище браузера. Референсы не сохранены между перезапусками.', { type: 'error', duration: 7000 });
    }
  }
}

function persistDraftSoon() {
  clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => {
    draftSaveTimer = null;
    persistDraftNow();
  }, 220);
}

// ---------------------------------------------------------------------------
// Каталог и вспомогательные функции над состоянием
// ---------------------------------------------------------------------------

function allTargets() {
  return state.catalog ? [...state.catalog.targets, ...state.customTargets] : [];
}

function findTarget(id) {
  return allTargets().find((target) => target.id === id) || null;
}

function currentTarget() {
  return findTarget(state.targetId) || allTargets()[0] || null;
}

function taskOf(target, taskId) {
  if (!target) return null;
  return target.tasks.find((task) => task.id === taskId) || target.tasks[0] || null;
}

function currentTask() {
  return taskOf(currentTarget(), state.taskId);
}

function optionList(kind, category) {
  if (!state.catalog) return [];
  if (kind === 'style') return state.catalog.styleOptions[category] || [];
  if (kind === 'lighting') return state.catalog.lightingOptions || [];
  return state.catalog.cameraOptions[category] || [];
}

function validOption(kind, category, id) {
  return optionList(kind, category).some((option) => option.id === id) ? id : 'auto';
}

function effectiveRoleId(task, index, ref) {
  if (!task) return 'auto';
  if (task.id === 'edit' && index === 0) return 'source';
  if (task.id === 'first-frame' && index === 0) return 'first_frame';
  if (task.id === 'last-frame' && index === 0) return 'last_frame';
  if (task.id === 'first-last') return index === 0 ? 'first_frame' : 'last_frame';
  const roles = state.catalog?.referenceRoles || [];
  return roles.some((role) => role.id === ref.role) ? ref.role : 'auto';
}

function roleLabel(roleId) {
  const role = (state.catalog?.referenceRoles || []).find((item) => item.id === roleId);
  return role?.label || roleId;
}

function activeRefsForTask(task = currentTask()) {
  if (!task) return [];
  return state.refs.slice(0, Math.max(0, task.maxImages || 0));
}

function metaFromTarget(target, task) {
  return {
    targetId: target.id,
    name: target.name,
    vendor: target.vendor,
    category: target.category,
    accent: target.accent,
    mark: target.mark,
    isCustom: Boolean(target.isCustom),
    taskId: task.id,
    taskLabel: task.label,
    supportsNegative: Boolean(target.supportsNegative),
    model: state.settings.model,
  };
}

function currentOutputMeta() {
  if (state.resultMeta) return state.resultMeta;
  const target = currentTarget();
  const task = currentTask();
  return target && task ? metaFromTarget(target, task) : null;
}

function normalizeRestoredMeta(raw, target, task) {
  if (!raw || typeof raw !== 'object' || !target || !task) return null;
  return {
    targetId: str(raw.targetId, 80) || target.id,
    name: str(raw.name, 100) || target.name,
    vendor: str(raw.vendor, 100) || target.vendor,
    category: raw.category === 'image' ? 'image' : target.category,
    accent: safeColor(raw.accent, target.accent),
    mark: (str(raw.mark, 4) || target.mark || 'AP').toUpperCase(),
    isCustom: Boolean(raw.isCustom ?? target.isCustom),
    taskId: str(raw.taskId, 50) || task.id,
    taskLabel: str(raw.taskLabel, 80) || task.label,
    supportsNegative: Boolean(raw.supportsNegative ?? target.supportsNegative),
    model: str(raw.model, 120) || state.settings.model,
  };
}

function applyDefaultTarget(targetId = 'minimax-h3') {
  const target = findTarget(targetId) || allTargets()[0];
  if (!target) return;
  state.targetId = target.id;
  state.taskId = target.tasks[0].id;
  state.aspectRatio = target.defaultAspect;
  state.duration = target.category === 'video' ? (target.defaultDuration ?? target.durations[0] ?? null) : null;
  state.style = 'auto';
  state.lighting = 'auto';
  state.camera = 'auto';
  state.outputLanguage = 'en';
}

function applyDraftToState() {
  const draft = storageGet(STORE.draft, null);
  const target = draft && typeof draft === 'object' ? findTarget(draft.targetId) : null;
  if (!target) {
    applyDefaultTarget('minimax-h3');
    return;
  }
  const task = taskOf(target, draft.taskId);
  state.targetId = target.id;
  state.taskId = task.id;
  state.brief = str(draft.brief, 6000);
  state.extra = str(draft.extra, 6000);
  const fields = normalizeFields(draft);
  state.aspectRatio = target.aspects.includes(fields.aspectRatio) ? fields.aspectRatio : target.defaultAspect;
  state.duration = target.category === 'video'
    ? (target.durations.includes(fields.duration) ? fields.duration : (target.defaultDuration ?? target.durations[0] ?? null))
    : null;
  state.style = validOption('style', target.category, fields.style);
  state.lighting = validOption('lighting', target.category, fields.lighting);
  state.camera = validOption('camera', target.category, fields.camera);
  state.outputLanguage = target.forceEnglish ? 'en' : fields.outputLanguage;
  const maxImages = Math.max(0, task.maxImages || 0);
  const rawRefs = Array.isArray(draft.refs) ? draft.refs.slice(0, maxImages) : [];
  state.refs = rawRefs
    .filter((ref) => ref && typeof ref === 'object' && typeof ref.dataUrl === 'string' && /^data:image\/(?:jpeg|png|webp);base64,/.test(ref.dataUrl))
    .map((ref, index) => ({
      id: safeId(ref.id, 'ref') || nowId('ref'),
      name: str(ref.name, 160) || `reference-${index + 1}.jpg`,
      mime: /^data:(image\/[a-z]+);base64,/.exec(ref.dataUrl)?.[1] || 'image/jpeg',
      dataUrl: ref.dataUrl,
      width: Number(ref.width) || 0,
      height: Number(ref.height) || 0,
      role: str(ref.role, 30) || 'auto',
      _index: index,
    }))
    .map(({ _index, ...ref }) => ref);
  state.refsNotice = str(draft.refsNotice, 400);
  state.prompt = str(draft.prompt, 30000);
  state.negative = str(draft.negative, 20000);
  state.translation = str(draft.translation, 30000);
  state.translationNegative = str(draft.translationNegative, 20000);
  state.translationKey = str(draft.translationKey, 60000);
  state.translationStatus = state.translation || state.translationNegative ? 'ready' : 'idle';
  state.translationError = '';
  state.translationOpen = draft.translationOpen !== false;
  state.currentEntryId = draft.currentEntryId && state.history.some((entry) => entry.id === draft.currentEntryId)
    ? draft.currentEntryId
    : null;
  state.stats = normalizeStats(draft.stats);
  state.resultMeta = state.prompt || state.negative
    ? normalizeRestoredMeta(draft.resultMeta, target, task) || metaFromTarget(target, task)
    : null;
  state.undoStack = [];
  if (!state.prompt && !state.negative) state.resultMeta = null;
}

// ---------------------------------------------------------------------------
// Тема
// ---------------------------------------------------------------------------

const lightSchemeQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

function resolvedTheme() {
  const choice = state.settings.theme;
  if (choice === 'system') return lightSchemeQuery?.matches ? 'light' : 'dark';
  return choice === 'light' ? 'light' : 'dark';
}

function applyTheme() {
  const theme = resolvedTheme();
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f2eee4' : '#0c0f0d');
  const use = document.querySelector('#themeIcon use');
  if (use) use.setAttribute('href', theme === 'dark' ? '#i-sun' : '#i-moon');
  const button = els.themeBtn;
  if (button) {
    const title = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
    button.title = title;
    button.setAttribute('aria-label', title);
  }
  document.querySelectorAll('#themeOptions [data-theme-choice]').forEach((item) => {
    item.classList.toggle('is-active', item.dataset.themeChoice === state.settings.theme);
  });
}

// ---------------------------------------------------------------------------
// Отрисовка: каркас, сайдбар, цель, поля
// ---------------------------------------------------------------------------

function categoryLabel(category) {
  return state.catalog?.categories?.[category]?.label || (category === 'image' ? 'Изображения' : 'Видео');
}

function promptModelLabel(model = state.settings.model) {
  return formatPromptModelLabel(model);
}

function syncPromptModelLabels() {
  const label = promptModelLabel();
  for (const element of [
    els.ideaModelName,
    els.emptyModelName,
    els.infoModelName,
    els.customDialogModelName,
    els.customGuideModelName,
    els.helpIdeaModelName,
    els.helpRefsModelName,
    els.helpFirstRunModelName,
  ]) {
    if (element) element.textContent = label;
  }
}

function dotClass(status) {
  return status === 'online' ? 'is-online' : status === 'offline' ? 'is-offline' : 'is-checking';
}

function renderOllamaChrome() {
  const info = state.ollama;
  const cls = dotClass(info.status);
  for (const dot of [els.ollamaCardDot, els.topOllamaDot]) {
    if (dot) dot.className = `status-dot ${cls}`;
  }
  const stateText = info.status === 'online' ? 'онлайн' : info.status === 'offline' ? 'недоступна' : 'проверяем…';
  if (els.ollamaCardState) els.ollamaCardState.textContent = stateText;
  if (els.ollamaCardModel) els.ollamaCardModel.textContent = state.settings.model;
  if (els.topOllamaText) {
    els.topOllamaText.textContent = info.status === 'online' ? 'Ollama · онлайн' : info.status === 'offline' ? 'Ollama · офлайн' : 'Ollama · проверка';
  }
  if (els.topOllamaBtn) {
    els.topOllamaBtn.title =
      info.status === 'online'
        ? `Ollama ${info.version ? 'v' + info.version + ' ' : ''}онлайн. Открыть настройки`
        : info.status === 'offline'
          ? 'Ollama недоступна. Открыть настройки'
          : 'Проверяем подключение к Ollama';
  }
}

function renderChrome() {
  const meta = VIEW_META[state.view] || VIEW_META.studio;
  els.pageEyebrow.textContent = meta.eyebrow;
  els.pageTitle.textContent = meta.title;
  document.querySelectorAll('#sidebar [data-view]').forEach((button) => {
    const active = button.dataset.view === state.view;
    button.classList.toggle('is-active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}

function renderSidebar() {
  els.navHistoryCount.textContent = String(state.history.length);
  els.navFavoritesCount.textContent = String(state.history.filter((entry) => entry.favorite).length);
  if (els.appVersion) els.appVersion.textContent = state.catalog?.version || '1.1.0';
  els.newPromptBtn.disabled = state.generating;
  const target = currentTarget();
  if (target) {
    els.sideTargetMark.textContent = target.mark;
    els.sideTargetMark.style.setProperty('--mark', safeColor(target.accent));
    els.sideTargetName.textContent = target.name;
    els.sideTargetMeta.textContent = `${categoryLabel(target.category)} · ${currentTask()?.label || ''}`;
    els.sideTargetBtn.disabled = state.generating;
    els.sideTargetBtn.title = `Целевая модель: ${target.name}. Нажмите, чтобы сменить.`;
  }
  const recent = state.history.slice(0, 3);
  els.sideRecent.innerHTML = recent.length
    ? recent
        .map((entry) => {
          const title = entry.target.name;
          const preview = entry.prompt.replace(/\s+/g, ' ').slice(0, 54) || entry.taskLabel;
          return `<button class="recent-item" type="button" data-recent-id="${escapeHtml(entry.id)}" title="${escapeHtml(title)} — ${escapeHtml(entry.taskLabel)}">
            <span class="recent-dot" style="background:${safeColor(entry.target.accent)}"></span>
            <span class="recent-copy"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(preview)}</small></span>
          </button>`;
        })
        .join('')
    : '<p class="side-recent-empty">Здесь появятся ваши промпты.</p>';
  renderOllamaChrome();
}

function renderTarget() {
  const target = currentTarget();
  const task = currentTask();
  if (!target || !task) return;
  els.targetPanel.style.setProperty('--mark', safeColor(target.accent));
  els.targetMark.textContent = target.mark;
  els.targetMark.style.setProperty('--mark', safeColor(target.accent));
  els.targetName.textContent = target.name;
  els.targetVendor.textContent = target.vendor;
  els.targetCategory.textContent = categoryLabel(target.category);
  els.targetTagline.textContent = target.tagline;
  els.targetTagline.title = target.description || '';
  els.taskHint.textContent = taskImagesHint(task);
  els.randomIdeaBtn.hidden = target.category !== 'image';
  els.taskPills.innerHTML = target.tasks
    .map(
      (item) =>
        `<button class="pill ${item.id === task.id ? 'is-active' : ''}" type="button" data-task-id="${escapeHtml(item.id)}" aria-pressed="${item.id === task.id}" title="${escapeHtml(item.desc)}">${escapeHtml(item.label)}</button>`,
    )
    .join('');
  els.outputTargetPill.innerHTML = `<span class="target-mark" style="--mark:${safeColor(target.accent)}">${escapeHtml(target.mark)}</span><span>${escapeHtml(target.name)}</span>`;
  els.outputTargetPill.title = `${target.name} · ${target.vendor}`;
  els.emptyTargetName.textContent = target.name;
  els.emptyTargetName2.textContent = target.name;
  const skeleton = target.skeleton?.length ? target.skeleton : [categoryLabel(target.category)];
  els.skeletonChips.innerHTML = skeleton.map((item) => `<span class="skeleton-chip">${escapeHtml(item)}</span>`).join('');
  renderRuntimeHints(target);
}

function renderRuntimeHints(target) {
  const runtime = target?.runtime;
  const items = Array.isArray(runtime?.items) ? runtime.items : [];
  if (!runtime || !items.length) {
    els.runtimeDetails.hidden = true;
    els.runtimeSummary.textContent = '';
    els.runtimeList.innerHTML = '';
    els.runtimeNote.hidden = true;
    els.runtimeNote.textContent = '';
    return;
  }
  els.runtimeDetails.hidden = false;
  els.runtimeSummary.textContent = runtime.summary || '';
  els.runtimeList.innerHTML = items
    .map(
      (item) =>
        `<div class="runtime-item"><dt>${escapeHtml(item.label)}</dt><dd>${escapeHtml(item.value)}</dd></div>`,
    )
    .join('');
  els.runtimeNote.hidden = !runtime.note;
  els.runtimeNote.textContent = runtime.note || '';
}

function taskImagesHint(task) {
  if (!task) return '';
  const min = Number(task.minImages) || 0;
  const max = Number(task.maxImages) || 0;
  if (max === 0) return 'без референсов';
  if (min > 0 && min === max) return `нужно ${min} ${imageWordForms(min)}`;
  if (min === 0) return `до ${max} ${imageWordForms(max)}`;
  return `от ${min} до ${max} ${imageWordForms(max)}`;
}

function updateBriefCounter() {
  els.briefCount.textContent = `${state.brief.length} / 6000`;
}

function updateExtraState() {
  const has = Boolean(state.extra.trim());
  els.extraState.textContent = has ? 'заполнено' : 'необязательно';
  els.extraState.classList.toggle('has-value', has);
}

function renderComposerValues() {
  els.briefInput.value = state.brief;
  els.extraInput.value = state.extra;
  updateBriefCounter();
  updateExtraState();
  if (state.extra.trim()) els.extraDetails.open = true;
}

function refsLeadMarkup(task) {
  const max = Number(task.maxImages) || 0;
  const min = Number(task.minImages) || 0;
  switch (task.id) {
    case 'edit':
      return 'Первый референс — <strong>исходное изображение</strong>. Остальные помогут описать стиль, детали или композицию.';
    case 'first-frame':
      return `Прикрепите <strong>стартовый кадр</strong> — ${escapeHtml(promptModelLabel())} начнёт описание с него и разовьёт действие вперёд.`;
    case 'last-frame':
      return 'Прикрепите <strong>финальный кадр</strong> — промпт построит путь, который приведёт к нему в конце.';
    case 'first-last':
      return `Прикрепите <strong>два ключевых кадра</strong>: первый — начало, второй — финал. ${escapeHtml(promptModelLabel())} опишет непрерывный путь между ними.`;
    case 'reference':
      return 'Прикрепите от 1 до 4 изображений и укажите роль каждого: внешность, объект, стиль, композиция, локация или движение.';
    default:
      if (max === 0) return '';
      return min > 0
        ? `Для этого режима нужно ${min} ${imageWordForms(min)}. Укажите роль каждого изображения.`
        : 'Необязательно: прикрепите до 4 референсов и укажите, что именно взять из каждого.';
  }
}

function renderRefs() {
  const task = currentTask();
  if (!task) return;
  const target = currentTarget();
  const max = Math.max(0, Number(task.maxImages) || 0);
  const min = Math.max(0, Number(task.minImages) || 0);
  if (max === 0) {
    els.refsPanel.hidden = true;
    els.refsContent.innerHTML = '';
    renderPromptCheck();
    return;
  }
  els.refsPanel.hidden = false;
  const refs = state.refs.slice(0, max);
  const limits = min === max && min > 0
    ? `нужно ${max} ${imageWordForms(max)}`
    : min > 0
      ? `от ${min} до ${max} · обязательно`
      : `до ${max} · необязательно`;
  const roleOptions = state.catalog.referenceRoles;
  const cards = refs
    .map((ref, index) => {
      const fixed = isRoleFixed(task, index);
      const effective = effectiveRoleId(task, index, ref);
      const roleControl = fixed
        ? `<span class="ref-role-fixed" title="Роль задана режимом">${escapeHtml(roleLabel(effective))}</span>`
        : `<select class="ref-role-select" data-ref-role="${index}" aria-label="Роль референса ${index + 1}">
            ${roleOptions.map((role) => `<option value="${escapeHtml(role.id)}" ${role.id === effective ? 'selected' : ''}>${escapeHtml(role.label)}</option>`).join('')}
          </select>`;
      return `<div class="ref-card" data-ref-card="${index}">
        <div class="ref-thumb"><img src="${escapeHtml(ref.dataUrl)}" alt="Референс ${index + 1}: ${escapeHtml(ref.name)}"></div>
        <div class="ref-info">
          <div class="ref-top">
            <span class="ref-index">Референс ${index + 1}</span>
            <span class="ref-card-actions">
              <button type="button" data-ref-action="left" data-ref-index="${index}" title="Сдвинуть влево" aria-label="Сдвинуть референс ${index + 1} влево" ${index === 0 ? 'disabled' : ''}>${icon('arrow-left')}</button>
              <button type="button" data-ref-action="right" data-ref-index="${index}" title="Сдвинуть вправо" aria-label="Сдвинуть референс ${index + 1} вправо" ${index === refs.length - 1 ? 'disabled' : ''}>${icon('arrow-right')}</button>
              <button type="button" data-ref-action="remove" data-ref-index="${index}" title="Удалить референс" aria-label="Удалить референс ${index + 1}">${icon('x')}</button>
            </span>
          </div>
          <span class="ref-name" title="${escapeHtml(ref.name)}">${escapeHtml(ref.name)}</span>
          ${roleControl}
        </div>
      </div>`;
    })
    .join('');
  const addTile =
    refs.length < max
      ? `<button class="ref-add" type="button" data-ref-add ${state.addingRefs ? 'disabled' : ''} ${state.generating ? 'disabled' : ''}>
          ${icon('upload')}
          <span>${state.addingRefs ? 'Обрабатываю…' : 'Добавить'}</span>
          <small>${state.addingRefs ? 'сжимаю изображения' : 'или перетащите файл'}</small>
        </button>`
      : '';
  const notice = state.refsNotice
    ? `<div class="refs-notice">${icon('info')}<span>${escapeHtml(state.refsNotice)}</span></div>`
    : '';
  els.refsContent.innerHTML = `
    <div class="panel-head">
      <span class="eyebrow">04 / РЕФЕРЕНСЫ</span>
      <span class="field-hint">${escapeHtml(limits)}</span>
    </div>
    <p class="refs-lead">${refsLeadMarkup(task)}</p>
    ${notice}
    <div class="refs-grid">${cards}${addTile}</div>
    <p class="refs-note">${icon('info')}<span>${escapeHtml(promptModelLabel())} смотрит на референсы локально. В целевую модель прикрепите эти файлы отдельно — AllPrompt Studio пишет только текстовый промпт.</span></p>
  `;
  els.refsPanel.classList.remove('is-dragging');
  els.refsPanel.dataset.targetName = target?.name || '';
  renderPromptCheck();
}

function isRoleFixed(task, index) {
  if (!task) return false;
  if (task.id === 'edit' && index === 0) return true;
  if ((task.id === 'first-frame' || task.id === 'last-frame') && index === 0) return true;
  if (task.id === 'first-last') return true;
  return false;
}

function fillSelect(select, options, value) {
  select.innerHTML = options.map((option) => `<option value="${escapeHtml(option.id)}">${escapeHtml(option.label)}</option>`).join('');
  select.value = value;
}

function updateLanguageNote() {
  const target = currentTarget();
  if (!target) return;
  let text = '';
  if (target.forceEnglish) {
    text =
      target.languageNote ||
      'Промпт для этой модели пишется на английском. Текст в кадре, реплики и диалоги сохраняют язык оригинала.';
  } else if (state.outputLanguage === 'ru') {
    text = 'Совет: большинство моделей точнее понимают английский. Русский выбирайте осознанно — служебные метки и теги останутся английскими.';
  } else if (state.outputLanguage === 'brief') {
    text = 'Язык описания будет определён по вашему тексту. Английский обычно даёт более предсказуемый результат.';
  }
  els.languageNote.hidden = !text;
  els.languageNote.textContent = text;
}

function renderLook() {
  const target = currentTarget();
  const task = currentTask();
  if (!target || !task) return;
  const category = target.category;
  const aspects = target.aspects || ['1:1'];
  if (!aspects.includes(state.aspectRatio)) state.aspectRatio = target.defaultAspect || aspects[0];
  els.aspectRow.innerHTML = aspects
    .map((ratio) => {
      const [w, h] = ratio.split(':').map(Number);
      const numeric = w / h;
      const width = numeric >= 1 ? 14 : 14 * numeric;
      const height = numeric >= 1 ? 14 / numeric : 14;
      const hint = state.catalog.ratios.find((item) => item.id === ratio)?.hint || '';
      return `<button class="aspect-btn ${state.aspectRatio === ratio ? 'is-active' : ''}" type="button" data-aspect="${escapeHtml(ratio)}" aria-pressed="${state.aspectRatio === ratio}" title="${escapeHtml(hint)}"><span class="aspect-icon" style="width:${width.toFixed(1)}px;height:${height.toFixed(1)}px"></span>${escapeHtml(ratio)}</button>`;
    })
    .join('');

  if (category === 'video') {
    const durations = target.durations?.length ? target.durations : [4, 6, 8];
    if (!durations.includes(state.duration)) state.duration = target.defaultDuration ?? durations[0];
    els.durationBlock.hidden = false;
    els.durationLabel.textContent = `${state.duration} ${pluralRu(state.duration, ['секунда', 'секунды', 'секунд'])}`;
    els.durationRow.innerHTML = durations
      .map((value) => `<button class="chip-btn ${state.duration === value ? 'is-active' : ''}" type="button" data-duration="${value}" aria-pressed="${state.duration === value}">${value} сек</button>`)
      .join('');
  } else {
    state.duration = null;
    els.durationBlock.hidden = true;
    els.durationRow.innerHTML = '';
  }

  fillSelect(els.styleSelect, optionList('style', category), validOption('style', category, state.style));
  fillSelect(els.lightingSelect, optionList('lighting', category), validOption('lighting', category, state.lighting));
  fillSelect(els.cameraSelect, optionList('camera', category), validOption('camera', category, state.camera));
  els.cameraLabel.textContent = category === 'video' ? 'Камера' : 'Ракурс';

  if (target.forceEnglish) {
    els.languageSelect.value = 'en';
    els.languageSelect.disabled = true;
  } else {
    els.languageSelect.disabled = false;
    els.languageSelect.value = state.outputLanguage;
  }
  updateLanguageNote();
}

// ---------------------------------------------------------------------------
// Отрисовка: результат и управление генерацией
// ---------------------------------------------------------------------------

const charWordForms = ['знак', 'знака', 'знаков'];

function formatStats(stats, fallbackModel = '') {
  if (!stats) return fallbackModel || '';
  const parts = [];
  const elapsed = Number(stats.elapsedMs) || Number(stats.totalMs) || 0;
  if (elapsed > 0) parts.push(formatDurationMs(elapsed));
  if (stats.evalCount > 0 && stats.evalMs > 0) {
    const tps = stats.evalCount / (stats.evalMs / 1000);
    if (Number.isFinite(tps) && tps > 0) parts.push(`${Math.round(tps)} ток/с`);
  }
  const model = stats.model || fallbackModel;
  if (model) parts.push(model);
  return parts.join(' · ');
}

function autoGrow(textarea) {
  if (!textarea || textarea.offsetParent === null) return;
  textarea.style.height = 'auto';
  textarea.style.height = `${textarea.scrollHeight}px`;
}

function outputShowResult() {
  return Boolean(state.generating || state.prompt || state.negative);
}

function negativeShouldShow() {
  const meta = state.resultMeta || currentOutputMeta();
  if (!outputShowResult()) return false;
  if (state.negative) return true;
  if (state.generating) return false;
  return Boolean(meta?.supportsNegative);
}

function translationSourceKey(prompt = state.prompt, negative = state.negative) {
  return `${prompt}\u0000${negative}`;
}

function abortTranslationRequest() {
  translationRequestSeq += 1;
  if (translationAbort) {
    try {
      translationAbort.abort();
    } catch {
      /* уже остановлено */
    }
    translationAbort = null;
  }
}

function resetTranslation() {
  abortTranslationRequest();
  state.translation = '';
  state.translationNegative = '';
  state.translationStatus = 'idle';
  state.translationError = '';
  state.translationKey = '';
  state.translationOpen = true;
}

function translationHasText() {
  return Boolean(state.translation.trim() || state.translationNegative.trim());
}

function renderTranslation() {
  if (!els.translationStage) return;
  const show = Boolean(state.prompt.trim()) && !state.generating;
  els.translationStage.hidden = !show;
  if (!show) {
    els.translationBody.hidden = true;
    els.translationOutput.value = '';
    els.translationNegativeOutput.value = '';
    els.translationOutput.style.height = '';
    els.translationNegativeOutput.style.height = '';
    els.translationStatus.textContent = '';
    els.translationStatus.className = 'translation-status';
    return;
  }

  const key = translationSourceKey();
  const ownsCurrent = Boolean(state.translationKey) && state.translationKey === key;
  const hasText = translationHasText();
  let status = state.translationStatus;
  if (state.translationKey && !ownsCurrent) status = hasText ? 'stale' : 'idle';
  if (status === 'loading' && !ownsCurrent) status = hasText ? 'stale' : 'idle';
  if (status === 'error' && !ownsCurrent) status = hasText ? 'stale' : 'idle';
  if (status === 'ready' && !hasText) status = 'idle';

  const open = state.translationOpen !== false;
  els.translationBody.hidden = !open;
  els.translationToggleBtn.textContent = open ? 'Скрыть' : 'Показать';
  els.translationToggleBtn.setAttribute('aria-expanded', String(open));
  const readable = hasText && (status === 'ready' || status === 'stale');
  els.translationOutput.value = readable ? state.translation : '';
  els.translationNegativeOutput.value = readable ? state.translationNegative : '';
  els.translationOutput.hidden = !readable || !state.translation.trim();
  els.translationNegativeWrap.hidden = !readable || !state.translationNegative.trim();
  els.translationOutput.style.height = '';
  els.translationNegativeOutput.style.height = '';
  if (readable && state.translation.trim()) autoGrow(els.translationOutput);
  if (readable && state.translationNegative.trim()) autoGrow(els.translationNegativeOutput);

  let statusText = '';
  let statusClass = 'translation-status';
  let showSpinner = false;
  if (status === 'loading') {
    statusText = 'Перевожу на русский…';
    showSpinner = true;
  } else if (status === 'error') {
    statusText = state.translationError || 'Не удалось перевести промпт.';
    statusClass += ' is-error';
  } else if (status === 'stale') {
    statusText = 'Промпт изменён — перевод устарел. Нажмите «Перевести заново».';
    statusClass += ' is-stale';
  } else if (status === 'idle') {
    statusText = 'Перевод ещё не готов.';
  }
  els.translationStatus.className = statusClass;
  els.translationStatus.hidden = !statusText;
  els.translationStatus.innerHTML = `${showSpinner ? '<span class="mini-spinner" aria-hidden="true"></span>' : ''}${
    statusText ? `<span>${escapeHtml(statusText)}</span>` : ''
  }`;

  els.copyTranslationBtn.hidden = !readable;
  els.copyTranslationBtn.disabled = !readable || state.generating;
  els.translateBtn.hidden = status === 'loading' || status === 'ready';
  els.translateBtn.disabled = state.generating;
  els.translateBtnLabel.textContent = status === 'stale' ? 'Перевести заново' : status === 'error' ? 'Повторить перевод' : 'Перевести';
}

async function translateCurrentPrompt({ force = false } = {}) {
  if (state.generating || !state.prompt.trim()) return;
  const prompt = state.prompt;
  const negative = state.negative;
  const key = translationSourceKey(prompt, negative);
  if (!force && state.translationStatus === 'ready' && state.translationKey === key && translationHasText()) return;
  if (state.translationStatus === 'loading' && state.translationKey === key) return;

  abortTranslationRequest();
  const seq = ++translationRequestSeq;
  const controller = new AbortController();
  translationAbort = controller;
  const meta = state.resultMeta || currentOutputMeta();
  state.translation = '';
  state.translationNegative = '';
  state.translationStatus = 'loading';
  state.translationError = '';
  state.translationKey = key;
  state.translationOpen = true;
  markModelInMemory();
  renderOutput();

  try {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        baseUrl: state.settings.baseUrl,
        model: meta?.model || state.genModel || state.settings.model,
        prompt,
        negative,
        targetName: meta?.name || currentTarget()?.name || '',
        taskLabel: meta?.taskLabel || currentTask()?.label || '',
        options: { numCtx: Number(state.settings.numCtx) },
      }),
      signal: controller.signal,
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      /* тело ошибки не JSON */
    }
    if (!response.ok || !data?.ok) {
      const info = data?.error;
      const message = (info && (info.message || (typeof info === 'string' ? info : ''))) || `Сервер вернул ошибку ${response.status}.`;
      throw new Error(message);
    }
    if (seq !== translationRequestSeq || translationSourceKey() !== key || state.generating) return;
    state.translation = str(data.prompt, 30000).trim();
    state.translationNegative = str(data.negative, 20000).trim();
    if (!translationHasText()) throw new Error('Перевод получился пустым. Попробуйте ещё раз.');
    state.translationStatus = 'ready';
    state.translationError = '';
    if (state.currentEntryId) {
      const entry = state.history.find((item) => item.id === state.currentEntryId);
      if (entry) {
        entry.translation = state.translation;
        entry.translationNegative = state.translationNegative;
        saveHistory();
      }
    }
    persistDraftNow();
    markModelInMemory();
    renderOutput();
    if (state.view === 'history' || state.view === 'favorites') renderLibrary();
  } catch (error) {
    if (error?.name === 'AbortError') return;
    if (seq !== translationRequestSeq) return;
    state.translationStatus = 'error';
    state.translationError = error?.message || 'Не удалось перевести промпт.';
    renderOutput();
  } finally {
    if (seq === translationRequestSeq) translationAbort = null;
  }
}

async function copyCurrentTranslation(button = els.copyTranslationBtn) {
  const readable = translationHasText() && (state.translationStatus === 'ready' || state.translationStatus === 'stale');
  if (!readable || state.generating) return;
  let text = state.translation;
  if (state.translationNegative) text += `\n\nNEGATIVE PROMPT · RU:\n${state.translationNegative}`;
  const ok = await copyText(text);
  if (ok) {
    flashCopied(button, button?.querySelector('span:last-child') || null, 'Скопировано');
    showToast('Русский перевод скопирован. Для модели используйте английский промпт.', { type: 'success', duration: 3200 });
  } else {
    showToast('Не удалось скопировать перевод. Выделите текст и нажмите Ctrl+C.', { type: 'error' });
  }
}

function syncOutputFields({ scrollToBottom = false } = {}) {
  const showResult = outputShowResult();
  if (!showResult) return;
  els.promptOutput.value = state.prompt;
  els.negativeOutput.value = state.negative;
  el_promptGrow();
  const showNegative = negativeShouldShow();
  els.negativeStage.hidden = !showNegative;
  if (showNegative) autoGrow(els.negativeOutput);
  els.negativeOutput.placeholder = 'Модель вернёт список того, что стоит исключить…';

  const meta = state.resultMeta || currentOutputMeta();
  if (meta) {
    const taskLabel = state.generating || state.resultMeta ? meta.taskLabel : currentTask()?.label || meta.taskLabel;
    els.resultTarget.innerHTML = `<span class="target-mark" style="--mark:${safeColor(meta.accent)}">${escapeHtml(meta.mark || 'AP')}</span><span>${escapeHtml(meta.name)}</span><span class="task-label">· ${escapeHtml(taskLabel || '')}</span>`;
  }
  const combined = `${state.prompt}${state.negative ? `\n${state.negative}` : ''}`;
  const words = countWords(combined);
  const chars = combined.length;
  els.resultCounts.textContent = `${words} ${wordForms(words)} · ${chars} ${pluralRu(chars, charWordForms)}`;
  els.outputUsage.textContent = formatStats(state.stats, meta?.model || state.genModel || state.settings.model);

  const entry = state.currentEntryId ? state.history.find((item) => item.id === state.currentEntryId) : null;
  const favorite = Boolean(entry?.favorite);
  setClass(els.favoriteBtn, 'is-favorite', favorite);
  els.favoriteLabel.textContent = favorite ? 'В избранном' : 'В избранное';
  els.favoriteBtn.title = favorite ? 'Убрать из избранного' : 'Добавить в избранное';

  renderTranslation();
  renderPromptCheck();
  if (scrollToBottom) {
    els.outputBody.scrollTop = els.outputBody.scrollHeight;
  }
}

function promptCheckSubject() {
  const meta = state.resultMeta || currentOutputMeta();
  if (!meta) return null;
  const target = findTarget(meta.targetId);
  if (!target) return null;
  const task = taskOf(target, meta.taskId);
  return task ? { target, task } : null;
}

function hidePromptCheck() {
  if (!els.promptCheck) return;
  els.promptCheck.hidden = true;
  promptCheckAutoOpenKey = '';
}

function renderPromptCheck() {
  if (!els.promptCheck) return;
  if (!outputShowResult() || state.generating) {
    hidePromptCheck();
    return;
  }
  const subject = promptCheckSubject();
  if (!subject) {
    hidePromptCheck();
    return;
  }
  const result = evaluatePrompt({
    target: subject.target,
    task: subject.task,
    prompt: state.prompt,
    negative: state.negative,
    referenceCount: state.refs.length,
    outputLanguage: state.outputLanguage,
  });
  els.promptCheck.hidden = false;
  els.promptCheck.className = `prompt-check is-${result.status}`;
  els.promptCheckSummary.textContent = result.summary;
  els.promptCheckList.innerHTML = result.checks
    .map(
      (check) =>
        `<li class="prompt-check-item is-${escapeHtml(check.level)}"><span class="prompt-check-dot" aria-hidden="true"></span><div class="prompt-check-copy"><strong>${escapeHtml(check.title)}</strong><span>${escapeHtml(check.detail)}</span></div></li>`,
    )
    .join('');
  const key = [
    state.currentEntryId || 'draft',
    subject.target.id,
    subject.task.id,
    state.refs.length,
    result.status,
    result.checks.map((check) => `${check.id}:${check.level}`).join('|'),
  ].join('~');
  if (key !== promptCheckAutoOpenKey) {
    promptCheckAutoOpenKey = key;
    els.promptCheckDetails.open = result.status !== 'ok';
  }
}

function el_promptGrow() {
  if (els.promptOutput.offsetParent !== null) autoGrow(els.promptOutput);
}

function renderOutput({ scrollToBottom = false } = {}) {
  const showResult = outputShowResult();
  els.emptyState.hidden = showResult;
  els.resultArea.hidden = !showResult;
  els.outputActions.hidden = !showResult;
  els.refinePanel.hidden = !showResult;
  if (!showResult) {
    els.negativeStage.hidden = true;
    els.promptOutput.value = '';
    els.negativeOutput.value = '';
    els.promptOutput.style.height = '';
    els.negativeOutput.style.height = '';
    renderTranslation();
    hidePromptCheck();
    renderModelMemory();
    return;
  }
  syncOutputFields({ scrollToBottom });
  renderModelMemory();
}

function setGenStatus(kind, text) {
  els.genStatus.hidden = false;
  els.genStatus.className = `gen-status${kind ? ` is-${kind}` : ''}`;
  els.genStatusText.textContent = text;
  els.genStatusSpinner.hidden = Boolean(kind);
}

function hideGenStatus() {
  els.genStatus.hidden = true;
  els.genStatus.className = 'gen-status';
  els.genStatusText.textContent = '';
  els.genStatusSpinner.hidden = false;
}

function updateStreamOverlay() {
  const visible = state.generating && state.genStage !== 'streaming';
  els.streamOverlay.hidden = !visible;
  els.promptOutput.readOnly = state.generating;
  els.negativeOutput.readOnly = state.generating;
  if (!visible) return;
  const waiting = state.genStage === 'waiting';
  const refine = state.genKind === 'refine';
  const writer = promptModelLabel(state.genModel || state.settings.model);
  if (state.genStage === 'thinking') {
    els.streamTitle.textContent = refine ? 'Улучшаю промпт…' : 'Размышляю над сценой…';
    els.streamSub.textContent = 'Модель обдумывает ответ — это может занять немного больше времени.';
  } else if (waiting) {
    els.streamTitle.textContent = refine ? 'Улучшаю промпт…' : `${writer} пишет…`;
    els.streamSub.textContent =
      Date.now() - state.genStartedAt > 12000
        ? 'Ollama всё ещё загружает модель в память. Первый запуск может занять несколько минут.'
        : 'Ollama загружает модель в память. Первый запуск может занять несколько минут.';
  } else {
    els.streamTitle.textContent = refine ? 'Улучшаю промпт…' : `${writer} пишет…`;
    els.streamSub.textContent = 'Осталось дождаться первых слов…';
  }
}

function renderGenerationControls() {
  const generating = state.generating;
  for (const panel of document.querySelectorAll('.composer-col [data-lock]')) panel.inert = generating;
  els.newPromptBtn.disabled = generating;
  els.sideTargetBtn.disabled = generating;
  els.generateBtn.classList.toggle('is-stop', generating);
  const use = els.generateBtn.querySelector('.generate-icon use');
  if (use) use.setAttribute('href', generating ? '#i-stop' : '#i-sparkles');
  els.generateLabel.textContent = generating ? 'Остановить' : 'Создать промпт';
  els.generateKbd.hidden = generating;
  els.generateModelName.textContent = state.settings.model;

  const showResult = outputShowResult();
  const hasPrompt = Boolean(state.prompt);
  const hasOutput = Boolean(state.prompt || state.negative);
  els.copyBtn.disabled = generating || !hasPrompt;
  els.copyTopBtn.disabled = generating || !hasPrompt;
  els.copyNegBtn.disabled = generating || !state.negative;
  els.downloadBtn.disabled = generating || !hasOutput;
  els.favoriteBtn.disabled = generating || !hasOutput;
  els.clearResultBtn.disabled = generating || !hasOutput;
  els.undoBtn.disabled = generating || !state.undoStack.length || !showResult;
  els.refineInput.disabled = generating || !hasPrompt;
  els.refineBtn.disabled = generating || !hasPrompt || !els.refineInput.value.trim();
  document.querySelectorAll('#refineQuick .refine-chip').forEach((chip) => {
    chip.disabled = generating || !hasPrompt;
  });
  els.promptOutput.readOnly = generating;
  els.negativeOutput.readOnly = generating;
  syncPromptModelLabels();
  renderModelMemory();
}

function renderAll() {
  renderChrome();
  renderSidebar();
  renderTarget();
  renderComposerValues();
  renderRefs();
  renderLook();
  renderOutput();
  renderGenerationControls();
  renderCurrentView();
}

function renderCurrentView() {
  if (!state.catalog) return;
  if (state.view === 'history' || state.view === 'favorites') renderLibrary();
  else if (state.view === 'templates') renderTemplates();
  else if (state.view === 'settings') renderSettings();
}

// ---------------------------------------------------------------------------
// Отрисовка: библиотека
// ---------------------------------------------------------------------------

function historyCardMarkup(entry) {
  const accent = safeColor(entry.target.accent);
  const words = countWords(`${entry.prompt}${entry.negative ? `\n${entry.negative}` : ''}`);
  const metaParts = [
    `<span>${escapeHtml(formatDate(entry.createdAt))}</span>`,
    `<span>${words} ${wordForms(words)}</span>`,
    entry.model ? `<span>${escapeHtml(entry.model)}</span>` : '',
  ].join('');
  const favoriteTitle = entry.favorite ? 'Убрать из избранного' : 'В избранное';
  return `<article class="history-card" style="--card-accent:${accent}" data-entry-card="${escapeHtml(entry.id)}">
    <div class="history-top">
      <span class="history-target"><span class="target-mark" style="--mark:${accent}">${escapeHtml(entry.target.mark)}</span>${escapeHtml(entry.target.name)}</span>
      <span class="history-task">${escapeHtml(entry.taskLabel)}</span>
    </div>
    <p class="history-prompt">${escapeHtml(entry.prompt.slice(0, 1100))}</p>
    <div class="history-foot">
      <div class="history-meta">${metaParts}</div>
      <div class="history-actions">
        <button class="icon-btn ${entry.favorite ? 'is-favorite' : ''}" type="button" data-history-action="favorite" data-entry-id="${escapeHtml(entry.id)}" title="${favoriteTitle}" aria-label="${favoriteTitle}">${icon('star')}</button>
        <button class="icon-btn" type="button" data-history-action="copy" data-entry-id="${escapeHtml(entry.id)}" title="Копировать промпт" aria-label="Копировать промпт">${icon('copy')}</button>
        <button class="icon-btn" type="button" data-history-action="delete" data-entry-id="${escapeHtml(entry.id)}" title="Удалить из истории" aria-label="Удалить из истории">${icon('trash')}</button>
        <button class="btn btn-quiet history-open" type="button" data-history-action="open" data-entry-id="${escapeHtml(entry.id)}">Открыть ${icon('arrow-right')}</button>
      </div>
    </div>
  </article>`;
}

function renderHistoryFilters() {
  const favoritesMode = state.view === 'favorites';
  const filteredByFavorite = favoritesMode ? state.history.filter((entry) => entry.favorite) : state.history;
  const counts = {
    all: filteredByFavorite.length,
    video: filteredByFavorite.filter((entry) => entry.target.category === 'video').length,
    image: filteredByFavorite.filter((entry) => entry.target.category === 'image').length,
  };
  const labels = { all: 'Все', video: 'Видео', image: 'Изображения' };
  els.historyFilters.innerHTML = ['all', 'video', 'image']
    .map(
      (id) =>
        `<button class="filter-pill ${state.libraryFilter === id ? 'is-active' : ''}" type="button" data-history-filter="${id}" aria-pressed="${state.libraryFilter === id}">${labels[id]} <span style="opacity:.55">${counts[id]}</span></button>`,
    )
    .join('');
}

function historyMatches(entry) {
  if (state.view === 'favorites' && !entry.favorite) return false;
  if (state.libraryFilter !== 'all' && entry.target.category !== state.libraryFilter) return false;
  const query = state.libraryQuery.trim().toLowerCase();
  if (!query) return true;
  const haystack = [
    entry.prompt,
    entry.negative,
    entry.fields.brief,
    entry.fields.extra,
    entry.target.name,
    entry.taskLabel,
    entry.model,
  ]
    .join('\n')
    .toLowerCase();
  return haystack.includes(query);
}

function emptyLibraryMarkup(kind) {
  if (kind === 'search') {
    return `<div class="library-empty">
      <span class="library-empty-icon">${icon('search')}</span>
      <h3>Ничего не найдено</h3>
      <p>Попробуйте изменить запрос или сбросить фильтр по типу.</p>
      <button class="btn btn-quiet" type="button" data-library-action="reset">Сбросить поиск</button>
    </div>`;
  }
  const favoritesMode = state.view === 'favorites';
  return `<div class="library-empty">
    <span class="library-empty-icon">${icon(favoritesMode ? 'star' : 'history')}</span>
    <h3>${favoritesMode ? 'В избранном пока пусто' : 'История пока пуста'}</h3>
    <p>${favoritesMode ? 'Нажмите на звёздочку у удачного промпта — он появится здесь и всегда будет под рукой.' : 'Создайте первый промпт в конструкторе. Каждая удачная версия автоматически сохранится здесь.'}</p>
    <button class="btn btn-quiet" type="button" data-library-action="studio">${icon('sparkles')} Открыть конструктор</button>
  </div>`;
}

function renderHistoryList() {
  const favoritesMode = state.view === 'favorites';
  const hasAny = favoritesMode ? state.history.some((entry) => entry.favorite) : state.history.length > 0;
  const entries = state.history.filter(historyMatches);
  if (!entries.length) {
    const searching = Boolean(state.libraryQuery.trim()) || state.libraryFilter !== 'all';
    els.historyList.innerHTML = emptyLibraryMarkup(searching ? 'search' : 'empty');
    return;
  }
  els.historyList.innerHTML = entries.map(historyCardMarkup).join('');
}

function renderLibrary() {
  const favoritesMode = state.view === 'favorites';
  els.libraryHeading.textContent = favoritesMode ? 'Избранное' : 'История';
  els.libraryLead.textContent = favoritesMode
    ? 'Промпты, к которым хочется вернуться. Нажмите на звёздочку, чтобы добавить или убрать запись.'
    : 'Все созданные и сохранённые промпты. Они остаются в этом браузере и не покидают компьютер.';
  els.libraryClearBtn.hidden = favoritesMode;
  els.historySearch.value = state.libraryQuery;
  els.historySearch.placeholder = favoritesMode ? 'Поиск по избранному…' : 'Поиск: идея, промпт, модель…';
  renderHistoryFilters();
  renderHistoryList();
}

// ---------------------------------------------------------------------------
// Отрисовка: шаблоны
// ---------------------------------------------------------------------------

function coverDecor(art) {
  switch (art) {
    case 'sunrise':
      return '<i class="sun"></i><i class="mist"></i><i class="ridge"></i>';
    case 'noir':
      return '<i class="noir-rain"></i><i class="noir-sign"></i><i class="noir-figure"></i><i class="noir-line"></i>';
    case 'amber':
      return '<i class="amber-halo"></i><i class="amber-shadow"></i><i class="amber-bottle"></i>';
    case 'sky':
      return '<i class="sky-cloud sky-c2"></i><i class="sky-cloud sky-c1"></i><i class="sky-trail"></i><i class="sky-glider"></i>';
    case 'cosmos':
      return '<i class="planet"></i><i class="ring"></i><i class="sat"></i>';
    case 'studio':
      return '<i class="studio-arch"></i><i class="studio-leaf"></i><i class="studio-podium"></i><i class="studio-flacon"></i>';
    case 'poster':
      return '<i class="poster-circle"></i><i class="poster-line"></i><i class="poster-bar"></i><span class="poster-type">FORM<br><em>26</em></span>';
    case 'coast':
      return '<i class="coast-sun"></i><i class="coast-hill"></i><i class="coast-house"></i><i class="coast-sea"></i><i class="coast-boat"></i>';
    case 'edit':
      return '<i class="edit-left"></i><i class="edit-right"></i><i class="edit-divider"></i><span class="edit-arrow">→</span>';
    case 'editorial':
      return '<i class="editorial-arch"></i><i class="editorial-portrait"></i>';
    case 'grid':
      return '<span class="grid-type">01<br><em>COFFEE</em></span><i class="grid-circle"></i><i class="grid-block"></i><i class="grid-line"></i>';
    default:
      return '';
  }
}

function templateNeedsImage(template) {
  const target = findTarget(template.targetId);
  const task = target ? taskOf(target, template.taskId) : null;
  return Boolean(task && Number(task.minImages) > 0);
}

function renderTemplates() {
  if (!state.catalog) return;
  const templates = state.catalog.templates || [];
  const filters = [
    { id: 'all', label: 'Все' },
    { id: 'video', label: 'Видео' },
    { id: 'image', label: 'Изображения' },
  ];
  if (!filters.some((item) => item.id === state.templateFilter)) state.templateFilter = 'all';
  els.templateFilters.innerHTML = filters
    .map((filter) => {
      const count = filter.id === 'all' ? templates.length : templates.filter((item) => item.category === filter.id).length;
      return `<button class="filter-pill ${state.templateFilter === filter.id ? 'is-active' : ''}" type="button" data-template-filter="${filter.id}" aria-pressed="${state.templateFilter === filter.id}">${filter.label} <span style="opacity:.55">${count}</span></button>`;
    })
    .join('');
  const list = templates.filter((item) => state.templateFilter === 'all' || item.category === state.templateFilter);
  els.templateGrid.innerHTML = list
    .map((template) => {
      const target = findTarget(template.targetId) || allTargets()[0];
      if (!target) return '';
      const category = target.category;
      const accent = safeColor(target.accent);
      const needsImage = templateNeedsImage(template);
      return `<article class="template-card">
        <div class="tcover tcover-${escapeHtml(template.art)}">${coverDecor(template.art)}<span class="tcover-kicker">${escapeHtml(template.kicker || 'ALLPROMPT STUDIO')}</span></div>
        <div class="template-body">
          <div class="template-top">
            <span class="template-category">${escapeHtml(categoryLabel(category))}</span>
            <span class="template-target"><span class="target-mark" style="--mark:${accent}">${escapeHtml(target.mark)}</span>${escapeHtml(target.name)}</span>
          </div>
          <h3>${escapeHtml(template.title)}</h3>
          <p class="template-desc">${escapeHtml(template.tagline)}</p>
          <div class="template-foot">
            ${needsImage ? `<span class="template-needs">${icon('image')} Нужен референс</span>` : '<span></span>'}
            <button class="btn btn-quiet template-open" type="button" data-template-id="${escapeHtml(template.id)}">Открыть ${icon('arrow-right')}</button>
          </div>
        </div>
      </article>`;
    })
    .join('');
}

// ---------------------------------------------------------------------------
// Отрисовка: настройки
// ---------------------------------------------------------------------------

function renderCustomTargetList() {
  if (!state.customTargets.length) {
    els.customTargetList.innerHTML = '<div class="custom-empty">Пока нет собственных моделей. Добавьте профиль, если нужной модели нет в каталоге, — она появится в общем списке целей.</div>';
    return;
  }
  els.customTargetList.innerHTML = state.customTargets
    .map(
      (target) => `<div class="custom-target-row">
        <span class="target-mark" style="--mark:${safeColor(target.accent)}">${escapeHtml(target.mark)}</span>
        <span class="custom-target-copy"><strong>${escapeHtml(target.name)}</strong><small>${escapeHtml(categoryLabel(target.category))} · ${target.tasks.length} ${pluralRu(target.tasks.length, ['режим', 'режима', 'режимов'])}${target.supportsNegative ? ' · negative prompt' : ''}</small></span>
        <span class="custom-target-actions">
          <button class="icon-btn" type="button" data-custom-action="edit" data-custom-id="${escapeHtml(target.id)}" title="Редактировать профиль" aria-label="Редактировать ${escapeHtml(target.name)}">${icon('edit')}</button>
          <button class="icon-btn" type="button" data-custom-action="delete" data-custom-id="${escapeHtml(target.id)}" title="Удалить профиль" aria-label="Удалить ${escapeHtml(target.name)}">${icon('trash')}</button>
        </span>
      </div>`,
    )
    .join('');
}

function renderSettings() {
  if (!state.catalog) return;
  els.ollamaUrlInput.value = state.settings.baseUrl;
  const info = state.ollama;
  const online = info.status === 'online';
  const offline = info.status === 'offline';
  const checking = info.status === 'checking';

  els.settingsConnectionBadge.className = `settings-status${online ? ' is-online' : offline ? ' is-offline' : ''}`;
  els.settingsConnectionBadge.textContent = online ? 'онлайн' : offline ? 'офлайн' : 'проверка…';
  els.settingsConnection.className = `conn-box${online ? ' is-online' : offline ? ' is-offline' : ''}`;
  if (online) {
    els.settingsConnection.innerHTML = `<span class="conn-icon">${icon('check')}</span><div class="conn-copy"><strong>Ollama на связи${info.version ? ` · v${escapeHtml(info.version)}` : ''}</strong><span>Найдено моделей: ${info.models.length}. Промпты пишет <b>${escapeHtml(state.settings.model)}</b>.</span></div>`;
  } else if (offline) {
    els.settingsConnection.innerHTML = `<span class="conn-icon">${icon('info')}</span><div class="conn-copy"><strong>Ollama недоступна</strong><span>${escapeHtml(info.error || 'Не удалось подключиться.')}</span><small>Запустите Ollama и нажмите «Проверить». Обычно она доступна по адресу http://127.0.0.1:11434.</small></div>`;
  } else {
    els.settingsConnection.innerHTML = `<span class="conn-icon">${icon('refresh')}</span><div class="conn-copy"><strong>Проверяю подключение…</strong><span>Запрашиваю список моделей у Ollama.</span></div>`;
  }

  els.settingsRefreshModels.disabled = checking;
  els.ollamaCheckBtn.disabled = checking;
  els.ollamaCheckBtn.textContent = checking ? 'Проверяю…' : 'Проверить';

  if (online) {
    if (!info.models.length) {
      els.settingsModels.innerHTML = '<div class="model-list-empty">Ollama работает, но в ней пока нет ни одной модели. Установите Gemma 4 командой ниже и нажмите «Обновить».</div>';
    } else {
      els.settingsModels.innerHTML = info.models
        .map((model) => {
          const active = model.name === state.settings.model;
          const details = [
            formatSize(model.size),
            model.details?.parameterSize || '',
            model.details?.quantization || '',
          ]
            .filter(Boolean)
            .join(' · ');
          return `<button class="model-row ${active ? 'is-active' : ''}" type="button" data-model-name="${escapeHtml(model.name)}" aria-pressed="${active}">
            <span class="model-radio" aria-hidden="true"></span>
            <span class="model-copy"><strong>${escapeHtml(model.name)}</strong><small>${escapeHtml(details)}</small></span>
            ${active ? '<span class="model-badge">пишет сейчас</span>' : ''}
          </button>`;
        })
        .join('');
    }
  } else if (offline) {
    els.settingsModels.innerHTML = '<div class="model-list-empty">Список появится, когда Ollama будет доступна. Проверьте адрес подключения выше.</div>';
  } else {
    els.settingsModels.innerHTML = '<div class="model-list-empty">Загружаю список установленных моделей…</div>';
  }

  const selectedInstalled = online && info.models.some((model) => model.name === state.settings.model);
  const showInstall = online && (!selectedInstalled || !info.models.length);
  els.installHint.hidden = !showInstall;
  if (showInstall) {
    els.installCommand.textContent = `ollama pull ${state.settings.model || 'gemma4:12b'}`;
  }

  els.temperatureRange.value = String(state.settings.temperature);
  els.temperatureValue.textContent = Number(state.settings.temperature).toFixed(2);
  els.contextSelect.value = String(state.settings.numCtx);
  els.thinkingToggle.checked = Boolean(state.settings.thinking);
  if (document.activeElement !== els.temperatureRange) {
    els.temperatureRange.value = String(state.settings.temperature);
  }

  renderCustomTargetList();
  applyTheme();

  const favorites = state.history.filter((entry) => entry.favorite).length;
  let storedBytes = 0;
  try {
    for (const key of Object.values(STORE)) storedBytes += (localStorage.getItem(key) || '').length * 2;
  } catch {
    storedBytes = 0;
  }
  els.dataStats.innerHTML = `
    <div class="data-stat"><strong>${state.history.length}</strong><span>в истории</span></div>
    <div class="data-stat"><strong>${favorites}</strong><span>в избранном</span></div>
    <div class="data-stat"><strong>${state.customTargets.length}</strong><span>своих моделей</span></div>
    <div class="data-stat"><strong>${formatSize(storedBytes)}</strong><span>занято в браузере</span></div>
  `;
  els.infoOllamaBase.textContent = state.settings.baseUrl;
  if (els.settingsModels) {
    // Ничего дополнительно: список уже отрисован выше.
  }
  renderModelMemory();
}

function markModelInMemory(model = state.settings.model) {
  if (!model || state.ollama.status !== 'online') return;
  const loaded = Array.isArray(state.ollama.loaded) ? state.ollama.loaded : [];
  if (!loaded.some((item) => item.name === model)) {
    loaded.push({ name: model, size: 0, sizeVram: 0, expiresAt: '' });
  }
  state.ollama.loaded = loaded;
  state.ollama.loadedSupported = true;
  renderModelMemory();
}

function renderModelMemory() {
  if (!els.modelMemoryStatus || !els.topUnloadBtn) return;
  const info = state.ollama || {};
  const loaded = Array.isArray(info.loaded) ? info.loaded : [];
  const loadedNames = loaded.map((item) => item.name).filter(Boolean);
  const selected = state.settings.model;
  const selectedLoaded = loadedNames.includes(selected);
  const generating = state.generating;
  const translationBusy = state.translationStatus === 'loading';
  let text = '';
  let canUnload = false;

  if (info.status === 'checking') {
    text = 'Проверяю, какие модели сейчас в памяти…';
  } else if (info.status !== 'online') {
    text = 'Ollama недоступна — выгрузка невозможна.';
  } else if (!info.loadedSupported) {
    text = 'Список загруженных моделей недоступен. Выгрузку выбранной модели можно выполнить принудительно.';
    canUnload = true;
  } else if (!loadedNames.length) {
    text = 'В памяти Ollama сейчас нет загруженных моделей.';
  } else if (!selectedLoaded) {
    text = `В памяти: ${loadedNames.join(', ')}. Выбранная модель ${selected} не загружена.`;
  } else {
    text = `В памяти: ${loadedNames.join(', ')}.`;
    canUnload = true;
  }

  if (generating && canUnload) {
    text += ' Дождитесь окончания генерации.';
  } else if (translationBusy && canUnload) {
    text += ' Идёт перевод: выгрузка прервёт его.';
  }
  els.modelMemoryStatus.textContent = text;

  els.topUnloadBtn.disabled = !canUnload || generating;
  els.topUnloadBtn.classList.toggle('is-ready', canUnload && !generating);
  if (!els.topUnloadBtn.classList.contains('is-busy')) {
    els.topUnloadBtn.title = !canUnload
      ? info.status === 'online'
        ? 'Модель не загружена в память Ollama'
        : 'Ollama недоступна'
      : translationBusy
        ? `Выгрузить ${selected} из памяти (перевод будет прерван)`
        : `Выгрузить ${selected} из памяти Ollama`;
    if (els.topUnloadLabel) els.topUnloadLabel.textContent = 'Выгрузить из памяти';
  }
}

async function unloadSelectedModel() {
  if (state.generating) {
    showToast('Сначала дождитесь окончания генерации.', { type: 'info' });
    return;
  }
  if (state.ollama.status !== 'online') {
    showToast('Ollama недоступна. Проверьте подключение и повторите попытку.', { type: 'error' });
    return;
  }
  if (els.topUnloadBtn.disabled) return;
  const model = state.settings.model;
  if (!model) return;

  let abortedTranslation = false;
  if (state.translationStatus === 'loading') {
    const ok = await confirmDialog({
      eyebrow: 'ВЫГРУЗКА МОДЕЛИ',
      title: 'Прервать перевод?',
      message:
        'Перевод ещё идёт. Если выгрузить модель сейчас, русский перевод прервётся, а английский промпт останется. Продолжить?',
      confirmLabel: 'Выгрузить модель',
    });
    if (!ok) return;
    if (state.translationStatus === 'loading') {
      abortTranslationRequest();
      state.translationStatus = 'idle';
      state.translationError = '';
      state.translationOpen = true;
      abortedTranslation = true;
      renderOutput();
      renderModelMemory();
    }
  }
  if (state.generating) {
    showToast('Генерация уже началась — дождитесь её окончания.', { type: 'info' });
    return;
  }

  const button = els.topUnloadBtn;
  button.classList.add('is-busy');
  button.disabled = true;
  if (els.topUnloadLabel) els.topUnloadLabel.textContent = 'Выгружаю…';
  try {
    const response = await fetch('/api/ollama/unload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseUrl: state.settings.baseUrl, model }),
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      /* тело ошибки не JSON */
    }
    if (!response.ok || !data?.ok) {
      const info = data?.error;
      const message = (info && (info.message || (typeof info === 'string' ? info : ''))) || `Сервер вернул ошибку ${response.status}.`;
      throw new Error(message);
    }
    showToast(
      abortedTranslation
        ? `Модель ${model} выгружена из памяти. Перевод прерван; английский промпт остался.`
        : `Модель ${model} выгружена из памяти. Следующий промпт загрузит её заново.`,
      { type: 'success', duration: 5200 },
    );
  } catch (error) {
    showToast(error?.message || 'Не удалось выгрузить модель из памяти.', { type: 'error', duration: 7000 });
  } finally {
    button.classList.remove('is-busy');
    if (els.topUnloadLabel) els.topUnloadLabel.textContent = 'Выгрузить из памяти';
    await refreshOllama({ notify: false });
  }
}

// ---------------------------------------------------------------------------
// Отрисовка: выбор целевой модели
// ---------------------------------------------------------------------------

const TARGET_FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'video', label: 'Видео' },
  { id: 'image', label: 'Изображения' },
  { id: 'edit', label: 'Редактирование' },
  { id: 'custom', label: 'Мои' },
];

function targetSupportsEdit(target) {
  return Array.isArray(target.tasks) && target.tasks.some((task) => task.id === 'edit');
}

function targetOptionMarkup(target) {
  const active = target.id === state.targetId;
  const accent = safeColor(target.accent);
  const tags = [
    target.isCustom ? 'своя' : '',
    targetSupportsEdit(target) ? 'edit' : '',
    target.supportsNegative ? 'negative prompt' : '',
    `${target.tasks.length} ${pluralRu(target.tasks.length, ['режим', 'режима', 'режимов'])}`,
  ]
    .filter(Boolean)
    .map((tag) => `<span class="mini-tag">${escapeHtml(tag)}</span>`)
    .join('');
  return `<button class="target-option ${active ? 'is-active' : ''}" type="button" data-target-id="${escapeHtml(target.id)}" aria-pressed="${active}">
    <span class="target-mark" style="--mark:${accent}">${escapeHtml(target.mark)}</span>
    <span class="target-option-copy">
      <span class="target-option-name">${escapeHtml(target.name)}</span>
      <span class="target-option-vendor">${escapeHtml(target.vendor)}</span>
      <span class="target-option-tagline">${escapeHtml(target.tagline)}</span>
      <span class="target-option-tags">${tags}</span>
    </span>
    ${active ? `<span class="target-option-check" aria-hidden="true">${icon('check')}</span>` : ''}
  </button>`;
}

function renderTargetDialogFilters() {
  els.targetFilters.innerHTML = TARGET_FILTERS.map(
    (filter) =>
      `<button class="filter-pill ${state.targetDialogFilter === filter.id ? 'is-active' : ''}" type="button" data-target-filter="${filter.id}" aria-pressed="${state.targetDialogFilter === filter.id}">${filter.label}</button>`,
  ).join('');
}

function renderTargetDialogBody() {
  const query = state.targetDialogQuery.trim().toLowerCase();
  const filter = state.targetDialogFilter;
  const matches = (target) =>
    !query || [target.name, target.vendor, target.tagline, target.description].some((text) => String(text || '').toLowerCase().includes(query));
  const groups = [];
  if (filter === 'all' || filter === 'video') {
    const items = state.catalog.targets.filter((target) => target.category === 'video' && matches(target));
    if (items.length) groups.push({ title: state.catalog.categories.video.plural, items });
  }
  if (filter === 'all' || filter === 'image') {
    const items = state.catalog.targets.filter((target) => target.category === 'image' && matches(target));
    if (items.length) groups.push({ title: state.catalog.categories.image.plural, items });
  }
  if (filter === 'edit') {
    const videoItems = state.catalog.targets.filter((target) => target.category === 'video' && targetSupportsEdit(target) && matches(target));
    const imageItems = state.catalog.targets.filter((target) => target.category === 'image' && targetSupportsEdit(target) && matches(target));
    if (videoItems.length) groups.push({ title: 'Видео · редактирование', items: videoItems });
    if (imageItems.length) groups.push({ title: 'Изображения · редактирование', items: imageItems });
    const customItems = state.customTargets.filter((target) => targetSupportsEdit(target) && matches(target));
    if (customItems.length) groups.push({ title: 'Мои модели · редактирование', items: customItems });
  }
  if (filter === 'all' || filter === 'custom') {
    const items = state.customTargets.filter(matches);
    if (items.length) groups.push({ title: 'Мои модели', items });
  }
  if (!groups.length) {
    els.targetList.innerHTML = `<div class="target-empty">${query ? 'По запросу ничего не нашлось. Попробуйте другое название или добавьте свою модель.' : filter === 'custom' ? 'У вас пока нет собственных моделей. Нажмите «Своя модель» ниже, чтобы добавить профиль.' : filter === 'edit' ? 'Нет моделей с режимом редактирования.' : 'Модели не найдены.'}</div>`;
    return;
  }
  els.targetList.innerHTML = groups
    .map(
      (group) =>
        `<section><h3 class="target-group-title">${escapeHtml(group.title)}</h3><div class="target-grid">${group.items.map(targetOptionMarkup).join('')}</div></section>`,
    )
    .join('');
}

function renderTargetDialog() {
  renderTargetDialogFilters();
  els.targetList.scrollTop = 0;
  renderTargetDialogBody();
}

// ---------------------------------------------------------------------------
// Генерация: подготовка, поток, успех, ошибка, остановка
// ---------------------------------------------------------------------------

const saveHistorySoon = debounce(() => saveHistory(), 350);

function dataUrlBase64(dataUrl) {
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
}

function buildRequest(kind, instruction) {
  const target = currentTarget();
  const task = currentTask();
  const request = {
    baseUrl: state.settings.baseUrl,
    model: state.settings.model,
    targetId: target.id,
    taskId: task.id,
    mode: kind === 'refine' ? 'refine' : 'generate',
    brief: state.brief,
    extra: state.extra,
    aspectRatio: state.aspectRatio,
    duration: state.duration,
    style: state.style,
    lighting: state.lighting,
    camera: state.camera,
    outputLanguage: target.forceEnglish ? 'en' : state.outputLanguage,
    references: activeRefsForTask(task).map((ref, index) => ({
      name: ref.name,
      mime: ref.mime || 'image/jpeg',
      role: effectiveRoleId(task, index, ref),
      data: dataUrlBase64(ref.dataUrl),
    })),
    options: {
      temperature: Number(state.settings.temperature),
      numCtx: Number(state.settings.numCtx),
      thinking: Boolean(state.settings.thinking),
    },
  };
  if (target.isCustom) {
    request.customTarget = {
      name: target.name,
      category: target.category,
      tagline: target.tagline,
      guide: target.guide,
      supportsNegative: Boolean(target.supportsNegative),
    };
  }
  if (kind === 'refine') {
    request.instruction = instruction;
    request.currentPrompt = state.prompt;
    request.currentNegative = state.negative;
  }
  return request;
}

function parseOutput(raw, supportsNegative) {
  const text = String(raw ?? '').replace(/\r\n/g, '\n');
  if (!supportsNegative) return { prompt: text, negative: '' };
  const lines = text.split('\n');
  const negativeLabel = /^NEGATIVE(?:\s+PROMPT)?\s*:\s*(.*)$/i;
  const positiveLabel = /^(?:PROMPT|POSITIVE(?:\s+PROMPT)?)\s*:\s*(.*)$/i;
  let section = null;
  let foundPositive = false;
  let foundNegative = false;
  const preamble = [];
  const promptLines = [];
  const negativeLines = [];
  for (const line of lines) {
    const labelLine = line.replace(/\*\*/g, '').replace(/^#{1,6}\s*/, '').trim();
    const negativeMatch = labelLine.match(negativeLabel);
    if (negativeMatch) {
      section = 'negative';
      foundNegative = true;
      if (negativeMatch[1]) negativeLines.push(negativeMatch[1]);
      continue;
    }
    const positiveMatch = labelLine.match(positiveLabel);
    if (positiveMatch) {
      section = 'positive';
      foundPositive = true;
      if (positiveMatch[1]) promptLines.push(positiveMatch[1]);
      continue;
    }
    if (section === 'positive') promptLines.push(line);
    else if (section === 'negative') negativeLines.push(line);
    else preamble.push(line);
  }
  if (!foundPositive && !foundNegative) return { prompt: text, negative: '' };
  if (!foundPositive && foundNegative) {
    return { prompt: preamble.join('\n'), negative: negativeLines.join('\n') };
  }
  return { prompt: promptLines.join('\n'), negative: negativeLines.join('\n') };
}

function stripOuterFence(text) {
  let value = String(text ?? '').trim();
  if (value.startsWith('```')) {
    value = value.replace(/^```[^\n]*\n?/, '');
    if (value.endsWith('```')) value = value.replace(/\n?```\s*$/, '');
  }
  return value.trim();
}

function cleanModelText(text, supportsNegative) {
  let value = stripOuterFence(text);
  if (!supportsNegative) {
    value = value.replace(/^(?:\*\*)?PROMPT(?:\*\*)?\s*:\s*/i, '');
  }
  return value.trim();
}

const H3_BASE_TASKS = ['text-to-video', 'first-frame', 'last-frame', 'first-last'];
const H3_FIELD = 'integrated_multimodal_description:';

function applyOutputRepair(prompt, meta, final = false) {
  let text = String(prompt ?? '');
  if (!text || !meta) return text;
  if (meta.targetId === 'minimax-h3' && H3_BASE_TASKS.includes(meta.taskId)) {
    const shotMatch = /(^|\n)[ \t]*\[Shot 1\]/.exec(text);
    if (shotMatch) {
      const shotIndex = shotMatch.index + shotMatch[1].length;
      const prefix = text.slice(0, shotIndex);
      if (!/integrated_multimodal_description\s*:/.test(prefix)) {
        text = `${prefix}${H3_FIELD} ${text.slice(shotIndex)}`;
      }
    }
  }
  if (final && meta.targetId === 'midjourney' && text && !/--ar\s+\d+:\d+/i.test(text)) {
    text = `${text.replace(/\s+$/, '')} --ar ${state.aspectRatio || '1:1'}`;
  }
  return text;
}

function snapshotForUndo() {
  return {
    prompt: state.prompt,
    negative: state.negative,
    translation: state.translation,
    translationNegative: state.translationNegative,
    translationStatus: state.translationStatus,
    translationError: state.translationError,
    translationKey: state.translationKey,
    translationOpen: state.translationOpen !== false,
    currentEntryId: state.currentEntryId,
    stats: state.stats,
    resultMeta: state.resultMeta,
  };
}

function restoreUndoSnapshot(snapshot) {
  if (!snapshot) return;
  state.prompt = snapshot.prompt || '';
  state.negative = snapshot.negative || '';
  state.translation = snapshot.translation || '';
  state.translationNegative = snapshot.translationNegative || '';
  state.translationStatus = snapshot.translationStatus || (state.translation || state.translationNegative ? 'ready' : 'idle');
  if (state.translationStatus === 'loading') {
    state.translationStatus = state.translation || state.translationNegative ? 'ready' : 'idle';
  }
  state.translationError = snapshot.translationError || '';
  state.translationKey = snapshot.translationKey || '';
  state.translationOpen = snapshot.translationOpen !== false;
  state.currentEntryId = snapshot.currentEntryId || null;
  state.stats = snapshot.stats || null;
  state.resultMeta = snapshot.resultMeta || null;
}

function stageStatusText() {
  const elapsed = Math.max(0, Date.now() - state.genStartedAt);
  let base = 'Загружаю модель';
  if (state.genStage === 'thinking') base = 'Размышляю';
  else if (state.genStage === 'streaming') base = state.genKind === 'refine' ? 'Улучшаю промпт' : 'Пишу промпт';
  else if (state.genKind === 'refine') base = 'Загружаю модель';
  return elapsed >= 1000 ? `${base} · ${Math.floor(elapsed / 1000)} с` : base;
}

function updateGenerationTicker() {
  if (!state.generating) return;
  setGenStatus(null, stageStatusText());
  if (state.genStage === 'waiting' && Date.now() - state.genStartedAt > 12000) updateStreamOverlay();
}

function startGenerationTicker() {
  stopGenerationTicker();
  updateGenerationTicker();
  generationTimer = setInterval(updateGenerationTicker, 1000);
}

function stopGenerationTicker() {
  if (generationTimer) {
    clearInterval(generationTimer);
    generationTimer = null;
  }
}

function stopGeneration() {
  if (!state.generating) return;
  try {
    state.abort?.abort();
  } catch {
    /* уже остановлено */
  }
}

async function startGeneration(kind = 'generate', instruction = '') {
  if (state.generating || !state.catalog) return;
  const target = currentTarget();
  const task = currentTask();
  if (!target || !task) return;
  const refine = kind === 'refine';
  const instructionText = String(instruction || '').trim();

  if (refine) {
    if (!state.prompt.trim()) {
      showToast('Сначала создайте промпт — потом его можно будет доработать.', { type: 'info' });
      return;
    }
    if (!instructionText) {
      showToast('Напишите, что именно изменить в промпте.', { type: 'info' });
      els.refineInput.focus();
      return;
    }
  } else {
    if (!state.brief.trim()) {
      showToast('Опишите идею хотя бы одним предложением.', { type: 'info' });
      if (state.view === 'studio') els.briefInput.focus();
      return;
    }
    const have = activeRefsForTask(task).length;
    const need = Number(task.minImages) || 0;
    if (have < need) {
      showToast(
        need === 1 ? 'Для этого режима прикрепите изображение.' : `Для этого режима прикрепите ${need} ${imageWordForms(need)}.`,
        { type: 'info' },
      );
      if (state.view === 'studio' && !els.refsPanel.hidden) {
        els.refsPanel.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      return;
    }
  }

  if (state.ollama.status === 'offline') {
    showToast('Ollama недоступна. Проверьте подключение и запустите её.', {
      type: 'error',
      actionLabel: 'Настройки',
      onAction: () => setView('settings'),
    });
    return;
  }
  if (state.ollama.status === 'online' && !state.ollama.models.some((model) => model.name === state.settings.model)) {
    showToast(
      state.ollama.models.length
        ? `Модель «${state.settings.model}» не найдена в Ollama. Выберите установленную модель.`
        : 'В Ollama пока нет моделей. Установите Gemma 4 и повторите.',
      { type: 'error', actionLabel: 'Настройки', onAction: () => setView('settings') },
    );
    return;
  }

  // Запрос собирается до очистки: для доработки нужен текущий текст.
  const requestBody = buildRequest(kind, instructionText);
  const previous = state.prompt || state.negative ? snapshotForUndo() : null;
  if (previous) {
    state.undoStack.push(previous);
    if (state.undoStack.length > 20) state.undoStack.shift();
  }

  state.generating = true;
  state.genKind = kind;
  state.abort = new AbortController();
  state.genStartedAt = Date.now();
  state.rawOutput = '';
  state.genStage = 'waiting';
  state.genModel = state.settings.model;
  state.genSupportsNegative = Boolean(target.supportsNegative);
  state.resultMeta = metaFromTarget(target, task);
  state.prompt = '';
  state.negative = '';
  resetTranslation();
  state.currentEntryId = null;
  state.stats = null;

  els.outputBody.scrollTop = 0;
  els.negativeStage.hidden = true;
  els.streamOverlay.hidden = false;
  setGenStatus(null, 'Загружаю модель');
  renderOutput();
  renderGenerationControls();
  updateStreamOverlay();
  startGenerationTicker();

  let resultStats = null;
  let resultFinalText = null;
  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal: state.abort.signal,
    });
    if (!response.ok) {
      let info = null;
      try {
        const data = await response.json();
        info = data?.error;
      } catch {
        /* тело ошибки не JSON */
      }
      const message = (info && (info.message || (typeof info === 'string' ? info : ''))) || `Сервер вернул ошибку ${response.status}.`;
      throw new Error(message);
    }
    if (!response.body) throw new Error('Пустой ответ сервера. Попробуйте ещё раз.');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const handleEvent = (event) => {
      if (!event || typeof event !== 'object') return;
      if (event.type === 'thinking') {
        if (state.genStage === 'waiting') {
          state.genStage = 'thinking';
          updateStreamOverlay();
        }
      } else if (event.type === 'delta') {
        if (state.genStage !== 'streaming') {
          state.genStage = 'streaming';
          updateStreamOverlay();
        }
        state.rawOutput += String(event.delta || '');
        const parsed = parseOutput(state.rawOutput, state.genSupportsNegative);
        state.prompt = applyOutputRepair(parsed.prompt, state.resultMeta, false);
        state.negative = parsed.negative;
        syncOutputFields({ scrollToBottom: true });
      } else if (event.type === 'final') {
        resultFinalText = String(event.text || '');
      } else if (event.type === 'done') {
        resultStats = event.stats || null;
      } else if (event.type === 'error') {
        throw new Error(event.message || 'Ollama вернула ошибку.');
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newlineIndex;
      while ((newlineIndex = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);
        if (!line.trim()) continue;
        let event;
        try {
          event = JSON.parse(line);
        } catch {
          continue;
        }
        handleEvent(event);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) {
      let event = null;
      try {
        event = JSON.parse(buffer);
      } catch {
        /* оборванная строка */
      }
      if (event) handleEvent(event);
    }

    const finalRaw = resultFinalText ?? state.rawOutput;
    const parsed = parseOutput(finalRaw, state.genSupportsNegative);
    let finalPrompt = cleanModelText(parsed.prompt, state.genSupportsNegative);
    finalPrompt = applyOutputRepair(finalPrompt, state.resultMeta, true);
    const finalNegative = cleanModelText(parsed.negative, true);
    if (!finalPrompt) throw new Error('Модель вернула пустой промпт. Попробуйте сформулировать идею иначе.');
    state.prompt = finalPrompt;
    state.negative = finalNegative;
    finishGenerationSuccess({ kind, stats: resultStats });
    void translateCurrentPrompt();
  } catch (error) {
    if (error && error.name === 'AbortError') handleGenerationStopped(previous);
    else handleGenerationFailure(error, previous);
  }
}

function handleGenerationStopped(previous) {
  stopGenerationTicker();
  const wasRefine = state.genKind === 'refine';
  state.generating = false;
  state.abort = null;
  state.genKind = null;
  state.genStage = 'stopped';
  const parsed = parseOutput(state.rawOutput, state.genSupportsNegative);
  const partialPrompt = cleanModelText(parsed.prompt, state.genSupportsNegative);
  const partialNegative = cleanModelText(parsed.negative, true);
  if (partialPrompt || partialNegative) {
    state.prompt = partialPrompt;
    state.negative = partialNegative;
    state.currentEntryId = null;
    state.stats = null;
  } else if (previous) {
    const index = state.undoStack.lastIndexOf(previous);
    if (index >= 0) state.undoStack.splice(index, 1);
    restoreUndoSnapshot(previous);
  } else {
    state.prompt = '';
    state.negative = '';
    state.currentEntryId = null;
    state.stats = null;
    state.resultMeta = null;
  }
  setGenStatus('stopped', 'Остановлено');
  updateStreamOverlay();
  renderSidebar();
  renderOutput();
  renderGenerationControls();
  persistDraftNow();
  showToast(
    partialPrompt || partialNegative
      ? 'Генерация остановлена. Частичный текст остался в редакторе.'
      : wasRefine
        ? 'Доработка остановлена — промпт остался прежним.'
        : 'Генерация остановлена.',
    { type: 'info' },
  );
}

function handleGenerationFailure(error, previous) {
  stopGenerationTicker();
  state.generating = false;
  state.abort = null;
  state.genKind = null;
  state.genStage = 'error';
  const parsed = parseOutput(state.rawOutput, state.genSupportsNegative);
  const partialPrompt = cleanModelText(parsed.prompt, state.genSupportsNegative);
  const partialNegative = cleanModelText(parsed.negative, true);
  const hasPartial = Boolean(partialPrompt || partialNegative);
  if (hasPartial) {
    state.prompt = partialPrompt;
    state.negative = partialNegative;
    state.currentEntryId = null;
    state.stats = null;
  } else if (previous) {
    const index = state.undoStack.lastIndexOf(previous);
    if (index >= 0) state.undoStack.splice(index, 1);
    restoreUndoSnapshot(previous);
  } else {
    state.prompt = '';
    state.negative = '';
    state.currentEntryId = null;
    state.stats = null;
    state.resultMeta = null;
  }
  setGenStatus('error', hasPartial ? 'Ошибка · есть часть ответа' : previous ? 'Ошибка · прошлый вариант сохранён' : 'Ошибка');
  updateStreamOverlay();
  renderSidebar();
  renderOutput();
  renderGenerationControls();
  persistDraftNow();
  const message = error?.message || 'Не удалось создать промпт. Попробуйте ещё раз.';
  showToast(message, { type: 'error', duration: 9000 });
}

function finishGenerationSuccess({ kind, stats }) {
  stopGenerationTicker();
  const elapsedMs = Math.max(0, Date.now() - state.genStartedAt);
  state.genKind = null;
  state.genStage = 'done';
  state.generating = false;
  state.abort = null;
  const normalized = normalizeStats({ ...(stats || {}), elapsedMs, model: state.genModel }) || {
    elapsedMs,
    model: state.genModel,
  };
  state.stats = normalized;
  if (state.resultMeta) state.resultMeta.model = state.genModel;
  markModelInMemory();

  const entry = createHistoryEntry({ favorite: false });
  if (entry) {
    addHistoryEntry(entry);
    state.currentEntryId = entry.id;
  }
  state.rawOutput = '';
  if (kind === 'refine') els.refineInput.value = '';
  setGenStatus('done', 'Готово');
  updateStreamOverlay();
  renderSidebar();
  renderOutput();
  renderGenerationControls();
  if (state.view === 'history' || state.view === 'favorites') renderLibrary();
  if (state.view === 'studio') {
    els.outputBody.scrollTop = 0;
  } else if (entry) {
    showToast('Промпт готов и сохранён в истории.', {
      type: 'success',
      actionLabel: 'Открыть',
      onAction: () => useHistoryEntry(entry.id),
    });
  }
  persistDraftNow();
}

function addHistoryEntry(entry) {
  state.history.unshift(entry);
  while (state.history.length > 120) {
    let removed = false;
    for (let index = state.history.length - 1; index >= 0; index -= 1) {
      if (!state.history[index].favorite) {
        state.history.splice(index, 1);
        removed = true;
        break;
      }
    }
    if (!removed) break;
  }
  saveHistory();
}

function createHistoryEntry({ favorite = false, prompt = state.prompt, negative = state.negative, stats = state.stats } = {}) {
  const meta = currentOutputMeta();
  if (!meta) return null;
  const target = findTarget(meta.targetId);
  const task = target ? taskOf(target, meta.taskId) : currentTask();
  const targetMeta = {
    id: meta.targetId,
    name: meta.name || target?.name || 'Модель',
    vendor: meta.vendor || target?.vendor || '',
    category: meta.category === 'image' ? 'image' : 'video',
    accent: safeColor(meta.accent, target?.accent || '#ff7a45'),
    mark: meta.mark || target?.mark || 'AP',
    isCustom: Boolean(meta.isCustom ?? target?.isCustom),
  };
  let targetSnapshot = null;
  if (targetMeta.isCustom && target?.isCustom) {
    targetSnapshot = {
      id: target.id,
      name: target.name,
      category: target.category,
      tagline: target.tagline,
      guide: target.guide,
      supportsNegative: Boolean(target.supportsNegative),
    };
  } else if (targetMeta.isCustom && meta.targetSnapshot) {
    targetSnapshot = meta.targetSnapshot;
  }
  const refsMeta = task
    ? activeRefsForTask(task).map((ref, index) => ({ name: ref.name, role: effectiveRoleId(task, index, ref) }))
    : [];
  const translationCurrent =
    state.translationKey === translationSourceKey(String(prompt ?? '').trim(), String(negative ?? '').trim());
  return {
    id: nowId('p'),
    createdAt: Date.now(),
    favorite: Boolean(favorite),
    target: targetMeta,
    targetSnapshot,
    taskId: meta.taskId || task?.id || '',
    taskLabel: meta.taskLabel || task?.label || 'Промпт',
    fields: {
      brief: state.brief,
      extra: state.extra,
      aspectRatio: state.aspectRatio,
      duration: state.duration,
      style: state.style,
      lighting: state.lighting,
      camera: state.camera,
      outputLanguage: state.outputLanguage,
    },
    refsMeta,
    prompt: String(prompt ?? '').trim(),
    negative: String(negative ?? '').trim(),
    translation: translationCurrent ? state.translation : '',
    translationNegative: translationCurrent ? state.translationNegative : '',
    model: meta.model || state.genModel || state.settings.model,
    stats: normalizeStats(stats),
  };
}

function archiveCurrentOutput() {
  if (!state.prompt.trim() && !state.negative.trim()) return null;
  if (state.currentEntryId) {
    const existing = state.history.find((entry) => entry.id === state.currentEntryId);
    if (existing) return existing;
  }
  const entry = createHistoryEntry({ favorite: false });
  if (!entry) return null;
  addHistoryEntry(entry);
  state.currentEntryId = entry.id;
  persistDraftSoon();
  return entry;
}

function clearResultState({ clearUndo = true, hideStatus = true } = {}) {
  state.prompt = '';
  state.negative = '';
  state.currentEntryId = null;
  state.stats = null;
  state.resultMeta = null;
  resetTranslation();
  if (clearUndo) state.undoStack = [];
  if (hideStatus) hideGenStatus();
}

function undoOutput() {
  if (state.generating) return;
  const snapshot = state.undoStack.pop();
  if (!snapshot) return;
  abortTranslationRequest();
  restoreUndoSnapshot(snapshot);
  if (!state.resultMeta) {
    const target = currentTarget();
    const task = currentTask();
    if (target && task) state.resultMeta = metaFromTarget(target, task);
  }
  hideGenStatus();
  renderSidebar();
  renderOutput();
  renderGenerationControls();
  if (state.view === 'history' || state.view === 'favorites') renderLibrary();
  persistDraftNow();
  showToast('Предыдущий вариант восстановлен.', { type: 'info' });
}

// ---------------------------------------------------------------------------
// Действия с результатом
// ---------------------------------------------------------------------------

async function copyText(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* попробуем запасной способ */
  }
  try {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.top = '-1000px';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand('copy');
    helper.remove();
    return ok;
  } catch {
    return false;
  }
}

let copyFlashTimer = null;
function flashCopied(button, labelElement, labelText = 'Скопировано') {
  if (!button) return;
  const use = button.querySelector('use');
  const originalHref = use?.getAttribute('href') || '';
  button.classList.add('is-copied');
  if (labelElement) labelElement.textContent = labelText;
  if (use) use.setAttribute('href', '#i-check');
  clearTimeout(copyFlashTimer);
  copyFlashTimer = setTimeout(() => {
    button.classList.remove('is-copied');
    if (labelElement) labelElement.textContent = button === els.copyBtn ? 'Копировать промпт' : 'Копировать';
    if (use && originalHref) use.setAttribute('href', originalHref);
  }, 1700);
}

async function copyCurrentPrompt(button = null, labelElement = null) {
  if (!state.prompt || state.generating) return;
  const ok = await copyText(state.prompt);
  if (ok) {
    if (button) flashCopied(button, labelElement, button === els.copyBtn ? 'Скопировано' : 'Скопировано');
    showToast('Промпт скопирован в буфер обмена.', { type: 'success', duration: 2600 });
  } else {
    showToast('Не удалось скопировать. Выделите текст промпта и нажмите Ctrl+C.', { type: 'error' });
  }
}

async function copyCurrentNegative(button = els.copyNegBtn) {
  if (!state.negative || state.generating) return;
  const ok = await copyText(state.negative);
  if (ok) {
    flashCopied(button, button?.querySelector('span:last-child') || null, 'Скопировано');
    showToast('Negative prompt скопирован.', { type: 'success', duration: 2600 });
  } else {
    showToast('Не удалось скопировать negative prompt.', { type: 'error' });
  }
}

function downloadTextFile(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadCurrentPrompt() {
  if (!state.prompt) return;
  const meta = currentOutputMeta();
  let content = state.prompt;
  if (state.negative) content += `\n\nNEGATIVE PROMPT:\n${state.negative}`;
  downloadTextFile(`allprompt-studio-${slugify(meta?.name || 'prompt')}-${timestampForFile()}.txt`, content);
  showToast('Файл с промптом скачан.', { type: 'success', duration: 2600 });
}

async function toggleFavoriteCurrent() {
  if (state.generating) return;
  if (!state.prompt.trim()) {
    showToast('Сначала создайте промпт, который можно сохранить.', { type: 'info' });
    return;
  }
  let entry = state.currentEntryId ? state.history.find((item) => item.id === state.currentEntryId) : null;
  if (!entry) {
    entry = createHistoryEntry({ favorite: true });
    if (!entry) return;
    addHistoryEntry(entry);
    state.currentEntryId = entry.id;
    persistDraftNow();
    syncOutputFields();
    renderSidebar();
    if (state.view === 'history' || state.view === 'favorites') renderLibrary();
    showToast('Промпт сохранён в избранное.', { type: 'success', duration: 2600 });
    return;
  }
  entry.favorite = !entry.favorite;
  saveHistory();
  syncOutputFields();
  renderSidebar();
  if (state.view === 'history' || state.view === 'favorites') renderLibrary();
  persistDraftNow();
  showToast(entry.favorite ? 'Добавлено в избранное.' : 'Убрано из избранного.', { type: 'info', duration: 2200 });
}

async function clearCurrentResult() {
  if (state.generating || (!state.prompt && !state.negative)) return;
  archiveCurrentOutput();
  const snapshot = snapshotForUndo();
  state.undoStack.push(snapshot);
  if (state.undoStack.length > 20) state.undoStack.shift();
  clearResultState({ clearUndo: false, hideStatus: true });
  renderSidebar();
  renderOutput();
  renderGenerationControls();
  if (state.view === 'history' || state.view === 'favorites') renderLibrary();
  persistDraftNow();
  showToast('Результат очищен. Промпт остался в истории.', {
    type: 'info',
    actionLabel: 'Вернуть',
    onAction: undoOutput,
  });
}

// ---------------------------------------------------------------------------
// Навигация и смена черновика
// ---------------------------------------------------------------------------

function openSidebar() {
  if (window.innerWidth > 1100) return;
  els.sidebar.classList.add('is-open');
  els.sidebarScrim.hidden = false;
  els.menuBtn.setAttribute('aria-expanded', 'true');
}

function closeSidebar() {
  els.sidebar.classList.remove('is-open');
  els.sidebarScrim.hidden = true;
  els.menuBtn.setAttribute('aria-expanded', 'false');
}

function viewFromHash() {
  const hash = location.hash.replace(/^#/, '');
  return ALLOWED_VIEWS.includes(hash) ? hash : 'studio';
}

function setView(view, { skipHash = false } = {}) {
  if (!ALLOWED_VIEWS.includes(view)) view = 'studio';
  const changed = state.view !== view;
  state.view = view;
  if (changed) {
    state.libraryQuery = '';
    state.libraryFilter = 'all';
  }
  els.viewStudio.hidden = view !== 'studio';
  els.viewLibrary.hidden = !(view === 'history' || view === 'favorites');
  els.viewTemplates.hidden = view !== 'templates';
  els.viewSettings.hidden = view !== 'settings';
  if (!skipHash) {
    const hash = `#${view}`;
    if (location.hash !== hash) {
      try {
        history.replaceState(null, '', hash);
      } catch {
        location.hash = hash;
      }
    }
  }
  closeSidebar();
  els.mainContent.scrollTop = 0;
  document.title = `${VIEW_META[view].title} — AllPrompt Studio`;
  renderChrome();
  renderSidebar();
  renderCurrentView();
  if (view === 'studio') {
    renderOutput();
    renderGenerationControls();
  }
  if (changed && view === 'settings') void refreshOllama({ notify: false });
}

async function replaceDraftGuard() {
  const hasOutput = Boolean(state.prompt.trim() || state.negative.trim());
  const hasBriefOnly = Boolean(state.brief.trim() || state.extra.trim() || state.refs.length) && !hasOutput;
  if (hasOutput) archiveCurrentOutput();
  if (hasBriefOnly) {
    return confirmDialog({
      eyebrow: 'ЧЕРНОВИК',
      title: 'Заменить черновик?',
      message:
        'В текущем черновике есть только описание идеи — после замены оно не сохранится. Готовый промпт, если он есть, остаётся в истории.',
      confirmLabel: 'Заменить',
    });
  }
  return true;
}

async function newPrompt() {
  if (state.generating) {
    showToast('Сначала остановите генерацию — затем можно будет начать новый промпт.', { type: 'info' });
    return;
  }
  const target = currentTarget();
  if (!target) return;
  const hasContent = Boolean(
    state.brief.trim() || state.extra.trim() || state.refs.length || state.prompt.trim() || state.negative.trim(),
  );
  if (hasContent) {
    const ok = await confirmDialog({
      eyebrow: 'НОВЫЙ ПРОМПТ',
      title: 'Начать новый промпт?',
      message:
        'Текущий черновик будет очищен. Готовый промпт сохранится в истории, а описание идеи — в его записи, если промпт уже был создан.',
      confirmLabel: 'Новый промпт',
    });
    if (!ok) return;
  }
  archiveCurrentOutput();
  clearResultState({ clearUndo: true, hideStatus: true });
  state.taskId = target.tasks[0].id;
  state.brief = '';
  state.extra = '';
  state.aspectRatio = target.defaultAspect;
  state.duration = target.category === 'video' ? (target.defaultDuration ?? target.durations[0] ?? null) : null;
  state.style = 'auto';
  state.lighting = 'auto';
  state.camera = 'auto';
  state.outputLanguage = 'en';
  state.refs = [];
  state.refsNotice = '';
  state.stats = null;
  state.resultMeta = null;
  state.undoStack = [];
  state.rawOutput = '';
  state.genStage = '';
  els.refInput.value = '';
  els.extraDetails.open = false;
  if (state.view !== 'studio') setView('studio');
  renderAll();
  persistDraftNow();
  setTimeout(() => {
    if (state.view === 'studio') els.briefInput.focus();
  }, 80);
  if (hasContent) showToast('Новый черновик готов.', { type: 'info', duration: 2200 });
}

async function useTarget(targetId, preferredTaskId = null) {
  if (state.generating) {
    showToast('Сначала остановите генерацию.', { type: 'info' });
    return;
  }
  const target = findTarget(targetId);
  if (!target) {
    showToast('Целевая модель не найдена.', { type: 'error' });
    return;
  }
  if (target.id === state.targetId) {
    if (preferredTaskId) await useTask(preferredTaskId);
    return;
  }
  const newTask = target.tasks.find((task) => task.id === preferredTaskId) || target.tasks.find((task) => task.id === state.taskId) || target.tasks[0];
  const before = state.refs.length;
  const after = Math.min(before, Math.max(0, newTask.maxImages || 0));
  if (after < before) {
    const limit = newTask.maxImages > 0 ? `не больше ${newTask.maxImages} ${imageWordForms(newTask.maxImages)}` : 'без референсов';
    const ok = await confirmDialog({
      eyebrow: 'СМЕНА МОДЕЛИ',
      title: `Сменить модель на ${target.name}?`,
      message: `В режиме «${newTask.label}» можно использовать ${limit}. Лишние референсы (${before - after}) будут удалены из черновика.`,
      confirmLabel: 'Продолжить',
    });
    if (!ok) return;
  }
  const hadPrompt = Boolean(state.prompt.trim() || state.negative.trim());
  const oldTargetName = currentTarget()?.name || 'прежней модели';
  if (hadPrompt) archiveCurrentOutput();
  state.targetId = target.id;
  state.taskId = newTask.id;
  state.refs = state.refs.slice(0, Math.max(0, newTask.maxImages || 0));
  state.refsNotice = '';
  if (!target.aspects.includes(state.aspectRatio)) state.aspectRatio = target.defaultAspect;
  if (target.category === 'video') {
    if (!target.durations.includes(state.duration)) state.duration = target.defaultDuration ?? target.durations[0];
  } else {
    state.duration = null;
  }
  state.style = validOption('style', target.category, state.style);
  state.lighting = validOption('lighting', target.category, state.lighting);
  state.camera = validOption('camera', target.category, state.camera);
  if (target.forceEnglish) state.outputLanguage = 'en';
  clearResultState({ clearUndo: true, hideStatus: true });
  state.rawOutput = '';
  state.genStage = '';
  renderAll();
  persistDraftNow();
  if (hadPrompt) {
    showToast(`Промпт для ${oldTargetName} сохранён в истории. Теперь можно создать промпт для ${target.name}.`, {
      type: 'success',
      duration: 5200,
    });
  } else {
    showToast(`Целевая модель: ${target.name}.`, { type: 'info', duration: 2000 });
  }
}

async function useTask(taskId) {
  if (state.generating) {
    showToast('Сначала остановите генерацию.', { type: 'info' });
    return;
  }
  const target = currentTarget();
  const task = target?.tasks.find((item) => item.id === taskId);
  if (!task || task.id === state.taskId) return;
  const before = state.refs.length;
  const after = Math.min(before, Math.max(0, task.maxImages || 0));
  if (after < before) {
    const limit = task.maxImages > 0 ? `не больше ${task.maxImages} ${imageWordForms(task.maxImages)}` : 'без референсов';
    const ok = await confirmDialog({
      eyebrow: 'СМЕНА РЕЖИМА',
      title: `Перейти в режим «${task.label}»?`,
      message: `В этом режиме можно использовать ${limit}. Лишние референсы (${before - after}) будут удалены из черновика.`,
      confirmLabel: 'Продолжить',
    });
    if (!ok) return;
  }
  const hadPrompt = Boolean(state.prompt.trim() || state.negative.trim());
  if (hadPrompt) archiveCurrentOutput();
  state.taskId = task.id;
  state.refs = state.refs.slice(0, Math.max(0, task.maxImages || 0));
  state.refsNotice = '';
  clearResultState({ clearUndo: true, hideStatus: true });
  state.rawOutput = '';
  state.genStage = '';
  renderAll();
  persistDraftNow();
  if (hadPrompt) showToast('Прежний промпт сохранён в истории. Новый режим готов к работе.', { type: 'success', duration: 4200 });
  else showToast(`Режим: ${task.label}.`, { type: 'info', duration: 1900 });
}

async function useTemplate(templateId) {
  if (state.generating) {
    showToast('Сначала остановите генерацию.', { type: 'info' });
    return;
  }
  const template = state.catalog.templates.find((item) => item.id === templateId);
  if (!template) return;
  const target = findTarget(template.targetId);
  if (!target) {
    showToast('Модель из шаблона не найдена в каталоге.', { type: 'error' });
    return;
  }
  const proceed = await replaceDraftGuard();
  if (!proceed) return;
  const task = taskOf(target, template.taskId);
  const fields = normalizeFields(template.fields);
  state.targetId = target.id;
  state.taskId = task.id;
  state.brief = fields.brief;
  state.extra = fields.extra;
  state.aspectRatio = target.aspects.includes(fields.aspectRatio) ? fields.aspectRatio : target.defaultAspect;
  if (target.category === 'video') {
    state.duration = target.durations.includes(fields.duration) ? fields.duration : (target.defaultDuration ?? target.durations[0]);
  } else {
    state.duration = null;
  }
  state.style = validOption('style', target.category, fields.style);
  state.lighting = validOption('lighting', target.category, fields.lighting);
  state.camera = validOption('camera', target.category, fields.camera);
  state.outputLanguage = target.forceEnglish ? 'en' : fields.outputLanguage;
  state.refs = [];
  state.refsNotice = Number(task.minImages) > 0 ? 'Для этого шаблона нужен исходный референс. Прикрепите изображение, чтобы создать промпт.' : '';
  state.stats = null;
  state.rawOutput = '';
  state.genStage = '';
  clearResultState({ clearUndo: true, hideStatus: true });
  els.refInput.value = '';
  setView('studio');
  renderAll();
  persistDraftNow();
  showToast(
    Number(task.minImages) > 0
      ? 'Шаблон открыт. Прикрепите исходный референс, чтобы создать промпт.'
      : 'Шаблон открыт — измените детали под себя и создавайте промпт.',
    { type: 'success', duration: 4200 },
  );
  setTimeout(() => {
    if (state.view === 'studio') els.briefInput.focus();
  }, 100);
}

async function useHistoryEntry(entryId) {
  if (state.generating) {
    showToast('Сначала остановите генерацию или дождитесь её окончания.', { type: 'info' });
    return;
  }
  const entry = state.history.find((item) => item.id === entryId);
  if (!entry) {
    showToast('Запись не найдена — возможно, она уже удалена.', { type: 'info' });
    return;
  }
  const proceed = await replaceDraftGuard();
  if (!proceed) return;

  let target = findTarget(entry.target.id);
  let restoredCustom = false;
  if (!target && entry.targetSnapshot?.guide) {
    try {
      target = buildClientCustomTarget({
        id: entry.target.id,
        name: entry.targetSnapshot.name || entry.target.name,
        category: entry.targetSnapshot.category || entry.target.category,
        tagline: entry.targetSnapshot.tagline || '',
        guide: entry.targetSnapshot.guide,
        supportsNegative: Boolean(entry.targetSnapshot.supportsNegative),
      });
      state.customTargets.push(target);
      saveCustomTargets();
      restoredCustom = true;
    } catch {
      target = null;
    }
  }
  if (!target) {
    target = findTarget(entry.target.category === 'image' ? 'universal-image' : 'universal-video') || allTargets()[0];
  }
  if (!target) {
    showToast('Не удалось восстановить целевую модель для этой записи.', { type: 'error' });
    return;
  }
  const task = taskOf(target, entry.taskId);
  const fields = normalizeFields(entry.fields);
  state.targetId = target.id;
  state.taskId = task.id;
  state.brief = fields.brief;
  state.extra = fields.extra;
  state.aspectRatio = target.aspects.includes(fields.aspectRatio) ? fields.aspectRatio : target.defaultAspect;
  if (target.category === 'video') {
    state.duration = target.durations.includes(fields.duration) ? fields.duration : (target.defaultDuration ?? target.durations[0]);
  } else {
    state.duration = null;
  }
  state.style = validOption('style', target.category, fields.style);
  state.lighting = validOption('lighting', target.category, fields.lighting);
  state.camera = validOption('camera', target.category, fields.camera);
  state.outputLanguage = target.forceEnglish ? 'en' : fields.outputLanguage;
  state.refs = [];
  state.refsNotice = entry.refsMeta?.length
    ? `В истории не сохраняются изображения. Прикрепите референсы заново, если хотите, чтобы ${promptModelLabel()} снова на них опиралась.`
    : '';
  state.stats = entry.stats || null;
  state.undoStack = [];
  state.rawOutput = '';
  state.genStage = '';
  state.generating = false;
  state.abort = null;
  state.genKind = null;
  stopGenerationTicker();
  hideGenStatus();
  state.prompt = entry.prompt;
  state.negative = entry.negative;
  abortTranslationRequest();
  state.translation = entry.translation || '';
  state.translationNegative = entry.translationNegative || '';
  state.translationKey = state.translation || state.translationNegative ? translationSourceKey(entry.prompt, entry.negative) : '';
  state.translationStatus = state.translation || state.translationNegative ? 'ready' : 'idle';
  state.translationError = '';
  state.translationOpen = true;
  state.currentEntryId = entry.id;
  state.resultMeta = {
    targetId: entry.target.id,
    name: entry.target.name,
    vendor: entry.target.vendor,
    category: entry.target.category,
    accent: entry.target.accent,
    mark: entry.target.mark,
    isCustom: entry.target.isCustom,
    taskId: entry.taskId,
    taskLabel: entry.taskLabel,
    supportsNegative: Boolean(target.supportsNegative || entry.negative),
    model: entry.model || state.settings.model,
  };
  setView('studio');
  renderAll();
  persistDraftNow();
  if (restoredCustom) showToast('Профиль модели восстановлен из истории и открыт вместе с промптом.', { type: 'success', duration: 4600 });
  else if (state.refsNotice) showToast('Промпт открыт. Референсы нужно прикрепить заново — в истории они не хранятся.', { type: 'info', duration: 5000 });
  else showToast('Промпт открыт в конструкторе.', { type: 'success', duration: 2200 });
}

// ---------------------------------------------------------------------------
// История: избранное, удаление, экспорт, импорт
// ---------------------------------------------------------------------------

function toggleFavoriteEntry(entryId) {
  const entry = state.history.find((item) => item.id === entryId);
  if (!entry) return;
  entry.favorite = !entry.favorite;
  saveHistory();
  if (state.currentEntryId === entry.id) syncOutputFields();
  renderSidebar();
  if (state.view === 'history' || state.view === 'favorites') {
    renderHistoryFilters();
    renderHistoryList();
  }
  persistDraftNow();
}

async function deleteHistoryEntry(entryId) {
  const entry = state.history.find((item) => item.id === entryId);
  if (!entry) return;
  const ok = await confirmDialog({
    eyebrow: 'ИСТОРИЯ',
    title: 'Удалить промпт из истории?',
    message: `Запись для ${entry.target.name} будет удалена без возможности восстановления. Текущий черновик в конструкторе не изменится.`,
    confirmLabel: 'Удалить',
    danger: true,
  });
  if (!ok) return;
  state.history = state.history.filter((item) => item.id !== entryId);
  if (state.currentEntryId === entryId) state.currentEntryId = null;
  saveHistory();
  renderSidebar();
  syncOutputFields();
  if (state.view === 'history' || state.view === 'favorites') renderLibrary();
  persistDraftNow();
  showToast('Запись удалена из истории.', { type: 'info', duration: 2400 });
}

async function clearAllHistory() {
  if (!state.history.length) {
    showToast('История уже пуста.', { type: 'info', duration: 2000 });
    return;
  }
  const ok = await confirmDialog({
    eyebrow: 'ИСТОРИЯ',
    title: 'Очистить всю историю?',
    message:
      'Будут удалены все записи истории и избранного. Текущий промпт в конструкторе и ваши собственные модели останутся. Это действие нельзя отменить.',
    confirmLabel: 'Очистить историю',
    danger: true,
  });
  if (!ok) return;
  state.history = [];
  state.currentEntryId = null;
  saveHistory();
  renderSidebar();
  syncOutputFields();
  if (state.view === 'history' || state.view === 'favorites') renderLibrary();
  if (state.view === 'settings') {
    els.dataStats.innerHTML = '';
    renderSettings();
  }
  persistDraftNow();
  showToast('История очищена. Текущий промпт остался в конструкторе.', { type: 'info', duration: 3600 });
}

function exportHistoryFile() {
  const payload = {
    app: 'AllPrompt Studio',
    version: 1,
    appVersion: state.catalog?.version || '',
    exportedAt: new Date().toISOString(),
    entries: state.history,
  };
  downloadTextFile(`allprompt-studio-history-${timestampForFile()}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  showToast(
    state.history.length ? `Экспортировано записей: ${state.history.length}.` : 'История пуста, но файл резервной копии создан.',
    { type: 'success', duration: 2800 },
  );
}

async function importHistoryFile(file) {
  if (!file) return;
  if (file.size > 15 * 1024 * 1024) {
    showToast('Файл слишком большой для импорта истории.', { type: 'error' });
    return;
  }
  let payload;
  try {
    payload = JSON.parse(await file.text());
  } catch {
    showToast('Не удалось прочитать JSON-файл истории.', { type: 'error' });
    return;
  }
  const rawEntries = Array.isArray(payload) ? payload : Array.isArray(payload?.entries) ? payload.entries : null;
  if (!rawEntries) {
    showToast('В файле не найден список записей AllPrompt Studio.', { type: 'error' });
    return;
  }
  const existing = new Set(state.history.map((entry) => entry.id));
  const additions = [];
  for (const raw of rawEntries) {
    const entry = normalizeHistoryEntry(raw);
    if (!entry) continue;
    if (existing.has(entry.id)) entry.id = nowId('p');
    existing.add(entry.id);
    additions.push(entry);
  }
  if (!additions.length) {
    showToast('В файле не оказалось подходящих записей.', { type: 'info' });
    return;
  }
  state.history = [...additions, ...state.history].sort((a, b) => b.createdAt - a.createdAt).slice(0, 120);
  saveHistory();
  renderSidebar();
  syncOutputFields();
  if (state.view === 'history' || state.view === 'favorites') renderLibrary();
  if (state.view === 'settings') renderSettings();
  persistDraftNow();
  showToast(`Импортировано записей: ${additions.length}.`, { type: 'success', duration: 3400 });
}

// ---------------------------------------------------------------------------
// Тосты, подтверждения, справка
// ---------------------------------------------------------------------------

function removeToast(toast) {
  if (!toast || !toast.isConnected) return;
  toast.classList.add('is-leaving');
  setTimeout(() => toast.remove(), 190);
}

function showToast(message, { type = 'info', actionLabel = '', onAction = null, duration = 4500 } = {}) {
  if (!els.toastStack) return;
  const toast = document.createElement('div');
  const toastType = ['info', 'success', 'error'].includes(type) ? type : 'info';
  toast.className = `toast toast-${toastType}`;
  toast.setAttribute('role', toastType === 'error' ? 'alert' : 'status');

  const iconBox = document.createElement('span');
  iconBox.className = 'toast-icon';
  iconBox.innerHTML = icon(toastType === 'success' ? 'check' : toastType === 'error' ? 'info' : 'info');
  const text = document.createElement('span');
  text.className = 'toast-text';
  text.textContent = String(message || '');
  toast.append(iconBox, text);

  let timer = null;
  const dismiss = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    removeToast(toast);
  };

  if (actionLabel) {
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'toast-action';
    action.textContent = actionLabel;
    action.addEventListener('click', () => {
      dismiss();
      if (typeof onAction === 'function') {
        Promise.resolve()
          .then(onAction)
          .catch(() => {});
      }
    });
    toast.append(action);
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast-close';
  close.setAttribute('aria-label', 'Закрыть уведомление');
  close.innerHTML = icon('x');
  close.addEventListener('click', dismiss);
  toast.append(close);

  els.toastStack.append(toast);
  while (els.toastStack.children.length > 4) els.toastStack.firstElementChild.remove();
  const ms = Number.isFinite(duration) ? duration : toastType === 'error' ? 8000 : 4500;
  timer = setTimeout(() => removeToast(toast), ms);
}

function resolveConfirm(value) {
  const pending = confirmState;
  if (!pending) return;
  confirmState = null;
  if (els.confirmDialog.open) els.confirmDialog.close();
  pending.resolve(Boolean(value));
}

function confirmDialog({
  eyebrow = 'ПОДТВЕРДИТЕ ДЕЙСТВИЕ',
  title = 'Точно продолжить?',
  message = '',
  confirmLabel = 'Продолжить',
  cancelLabel = 'Отмена',
  danger = false,
} = {}) {
  if (confirmState) return Promise.resolve(false);
  return new Promise((resolve) => {
    els.confirmEyebrow.textContent = eyebrow;
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmOkBtn.textContent = confirmLabel;
    els.confirmCancelBtn.textContent = cancelLabel;
    els.confirmOkBtn.className = `btn ${danger ? 'btn-danger' : 'btn-accent'}`;
    confirmState = { resolve };
    els.confirmDialog.showModal();
    setTimeout(() => els.confirmCancelBtn.focus(), 20);
  });
}

function openHelpDialog() {
  if (!els.helpDialog.open) els.helpDialog.showModal();
}

// ---------------------------------------------------------------------------
// Пошаговое обучение
// ---------------------------------------------------------------------------

function tutorialSeen() {
  const saved = storageGet(STORE.tutorial, null);
  return Boolean(saved && typeof saved === 'object' && saved.seen);
}

function markTutorialSeen() {
  storageSet(STORE.tutorial, { seen: true, at: Date.now() });
}

function tourTargetAvailable(element) {
  if (!element || !element.isConnected) return false;
  if (element.closest('[hidden]')) return false;
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const rect = element.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return false;
  // Сайдбар на узком экране уезжает за левый край: считаем его недоступным
  // и показываем вместо него кнопку меню.
  if (rect.right <= 0 || rect.left >= window.innerWidth) return false;
  return true;
}

function resolveTourTarget(step) {
  for (const selector of step?.targets || []) {
    const element = document.querySelector(selector);
    if (tourTargetAvailable(element)) return element;
  }
  return null;
}

function applyTourStepLayout(step) {
  if (!els.runtimeDetails) return;
  if (step?.id === 'runtime') els.runtimeDetails.open = true;
  else if (tourState) els.runtimeDetails.open = Boolean(tourState.runtimeWasOpen);
}

function positionTourCard(target) {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const rect = target ? target.getBoundingClientRect() : null;
  let hole = null;

  if (rect && rect.width > 0 && rect.height > 0) {
    const left = Math.max(6, rect.left - 7);
    const top = Math.max(6, rect.top - 7);
    const right = Math.min(viewportWidth - 6, rect.right + 7);
    const bottom = Math.min(viewportHeight - 6, rect.bottom + 7);
    if (right - left > 4 && bottom - top > 4) hole = { left, top, right, bottom };
  }

  if (hole) {
    els.tourSpotlight.hidden = false;
    els.tourSpotlight.style.left = `${Math.round(hole.left)}px`;
    els.tourSpotlight.style.top = `${Math.round(hole.top)}px`;
    els.tourSpotlight.style.width = `${Math.round(hole.right - hole.left)}px`;
    els.tourSpotlight.style.height = `${Math.round(hole.bottom - hole.top)}px`;
    els.tour.classList.add('has-target');
  } else {
    els.tourSpotlight.hidden = true;
    els.tour.classList.remove('has-target');
  }

  const cardWidth = els.tourCard.offsetWidth || 410;
  const cardHeight = els.tourCard.offsetHeight || 420;
  const gap = 18;
  const topbarBottom = document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0;
  const topInset = Math.max(10, topbarBottom + 10);
  let left = (viewportWidth - cardWidth) / 2;
  let top = (viewportHeight - cardHeight) / 2;
  let placement = 'center';

  if (hole) {
    if (hole.right + gap + cardWidth <= viewportWidth - 10) {
      placement = 'right';
      left = hole.right + gap;
      top = clamp(hole.top + (hole.bottom - hole.top) / 2 - cardHeight / 2, topInset, viewportHeight - cardHeight - 10);
    } else if (hole.left - gap - cardWidth >= 10) {
      placement = 'left';
      left = hole.left - gap - cardWidth;
      top = clamp(hole.top + (hole.bottom - hole.top) / 2 - cardHeight / 2, topInset, viewportHeight - cardHeight - 10);
    } else if (hole.bottom + gap + cardHeight <= viewportHeight - 10) {
      placement = 'bottom';
      top = hole.bottom + gap;
      left = clamp(hole.left + (hole.right - hole.left) / 2 - cardWidth / 2, 10, viewportWidth - cardWidth - 10);
    } else if (hole.top - gap - cardHeight >= 10) {
      placement = 'top';
      top = hole.top - gap - cardHeight;
      left = clamp(hole.left + (hole.right - hole.left) / 2 - cardWidth / 2, 10, viewportWidth - cardWidth - 10);
    }
  }

  left = clamp(left, 10, Math.max(10, viewportWidth - cardWidth - 10));
  top = clamp(top, topInset, Math.max(topInset, viewportHeight - cardHeight - 10));
  els.tourCard.style.left = `${Math.round(left)}px`;
  els.tourCard.style.top = `${Math.round(top)}px`;
  els.tourCard.dataset.placement = placement;
  els.tour.classList.add('is-ready');
}

function renderTourStep() {
  if (!tourState) return;
  const { steps, index } = tourState;
  const step = steps[index];
  if (!step) {
    finishTour('skipped');
    return;
  }

  applyTourStepLayout(step);
  const isFirst = index === 0;
  const isLast = index === steps.length - 1;
  els.tourProgress.textContent = tourProgressLabel(index, steps.length);
  els.tourProgressFill.style.width = `${tourProgressPercent(index, steps.length)}%`;
  els.tourEyebrow.textContent = step.eyebrow;
  els.tourTitle.textContent = step.title;
  els.tourText.textContent = step.lead;
  els.tourTips.innerHTML = step.tips
    .map(
      (tip) =>
        `<div class="tour-tip"><span class="tour-tip-label">${escapeHtml(tip.label)}</span><span class="tour-tip-text">${escapeHtml(tip.text)}</span></div>`,
    )
    .join('');
  els.tourPrevBtn.disabled = isFirst;
  els.tourNextBtn.textContent = isLast ? 'Готово' : isFirst ? 'Начать' : 'Далее';
  els.tourSkipBtn.hidden = isLast;

  const target = resolveTourTarget(step);
  if (target) {
    try {
      target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
    } catch {
      /* старые браузеры без параметров scrollIntoView */
    }
  }
  positionTourCard(target);
  try {
    els.tourCard.focus({ preventScroll: true });
  } catch {
    els.tourCard.focus();
  }
}

function handleTourViewportChange() {
  if (!tourState) return;
  const step = tourState.steps[tourState.index];
  positionTourCard(resolveTourTarget(step));
}

function goTour(delta) {
  if (!tourState) return;
  const { steps, index } = tourState;
  if (delta > 0 && index >= steps.length - 1) {
    finishTour('completed');
    return;
  }
  const nextIndex = moveTourIndex(index, delta, steps.length);
  if (nextIndex === index) return;
  tourState.index = nextIndex;
  renderTourStep();
}

function handleTourKeydown(event) {
  if (!tourState) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    finishTour('skipped');
    return;
  }
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    goTour(1);
    return;
  }
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    goTour(-1);
    return;
  }
  if (
    event.key === 'Enter' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    document.activeElement === els.tourCard
  ) {
    event.preventDefault();
    goTour(1);
    return;
  }
  if (event.key === 'Tab') {
    const buttons = [...els.tour.querySelectorAll('button:not([disabled]):not([hidden])')].filter(
      (button) => button.offsetParent !== null,
    );
    if (!buttons.length) {
      event.preventDefault();
      return;
    }
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    const current = document.activeElement;
    if (event.shiftKey) {
      if (current === first || current === els.tourCard || !els.tour.contains(current)) {
        event.preventDefault();
        last.focus();
      }
    } else if (current === last) {
      event.preventDefault();
      first.focus();
    }
  }
}

function startTour({ auto = false, returnFocus = null } = {}) {
  if (!state.catalog || tourState) return false;
  if (state.generating) {
    showToast('Дождитесь окончания генерации — затем запустите обучение.', { type: 'info', duration: 3200 });
    return false;
  }

  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  if (state.view !== 'studio') setView('studio');

  const target = currentTarget();
  const task = currentTask();
  const runtime = target?.runtime;
  const steps = buildTourSteps({
    targetName: target?.name,
    hasRuntime: Boolean(runtime?.items?.length) && Boolean(els.runtimeDetails) && !els.runtimeDetails.hidden,
    runtimeSummary: runtime?.summary || '',
    hasRefs: Boolean(els.refsPanel) && !els.refsPanel.hidden,
    hasResult: Boolean(state.prompt || state.negative),
    needsRefs: Number(task?.minImages) > 0,
    refsReady: state.refs.length >= (Number(task?.minImages) || 0),
  });
  if (!steps.length) return false;

  tourState = {
    steps,
    index: 0,
    runtimeWasOpen: Boolean(els.runtimeDetails?.open),
    appWasInert: Boolean(els.app?.inert),
    toastWasInert: Boolean(els.toastStack?.inert),
    mainScroll: els.mainContent?.scrollTop || 0,
    outputScroll: els.outputBody?.scrollTop || 0,
    returnFocus: returnFocus || els.tourBtn,
    auto,
  };
  markTutorialSeen();
  els.tour.hidden = false;
  els.tour.classList.remove('is-ready', 'has-target');
  if (els.app) els.app.inert = true;
  if (els.toastStack) els.toastStack.inert = true;
  document.body.classList.add('tour-open');
  window.addEventListener('resize', handleTourViewportChange);
  els.mainContent?.addEventListener('scroll', handleTourViewportChange, { passive: true });
  els.outputBody?.addEventListener('scroll', handleTourViewportChange, { passive: true });
  document.addEventListener('keydown', handleTourKeydown);
  renderTourStep();
  return true;
}

function finishTour(result = 'skipped') {
  if (!tourState) return;
  const finished = tourState;
  tourState = null;
  window.removeEventListener('resize', handleTourViewportChange);
  els.mainContent?.removeEventListener('scroll', handleTourViewportChange);
  els.outputBody?.removeEventListener('scroll', handleTourViewportChange);
  document.removeEventListener('keydown', handleTourKeydown);
  els.tour.hidden = true;
  els.tour.classList.remove('has-target', 'is-ready');
  els.tourSpotlight.hidden = true;
  document.body.classList.remove('tour-open');
  if (els.app) els.app.inert = finished.appWasInert;
  if (els.toastStack) els.toastStack.inert = finished.toastWasInert;
  if (els.runtimeDetails) els.runtimeDetails.open = Boolean(finished.runtimeWasOpen);
  if (els.mainContent) els.mainContent.scrollTop = finished.mainScroll;
  if (els.outputBody) els.outputBody.scrollTop = finished.outputScroll;
  const focusTarget = finished.returnFocus;
  if (focusTarget && focusTarget.isConnected && !focusTarget.closest('[hidden]')) {
    try {
      focusTarget.focus({ preventScroll: true });
    } catch {
      focusTarget.focus();
    }
  }
  if (result === 'completed') {
    showToast('Обучение завершено. Запустить снова — кнопка «Обучение» вверху.', { type: 'success', duration: 4400 });
  }
}

function maybeAutoStartTour() {
  if (state.view !== 'studio' || tutorialSeen() || tourState || state.generating) return;
  if (document.querySelector('dialog[open]')) return;
  startTour({ auto: true, returnFocus: els.tourBtn });
}

function openTargetDialog() {
  if (state.generating) {
    showToast('Сначала остановите генерацию.', { type: 'info' });
    return;
  }
  state.targetDialogFilter = 'all';
  state.targetDialogQuery = '';
  els.targetSearch.value = '';
  renderTargetDialog();
  if (!els.targetDialog.open) els.targetDialog.showModal();
  setTimeout(() => els.targetSearch.focus(), 30);
}

// ---------------------------------------------------------------------------
// Ollama
// ---------------------------------------------------------------------------

async function refreshOllama({ notify = false } = {}) {
  ollamaRequestSeq += 1;
  const seq = ollamaRequestSeq;
  const baseUrl = state.settings.baseUrl;
  state.ollama = { status: 'checking', models: [], loaded: [], loadedSupported: false, version: '', error: '', baseUrl };
  renderOllamaChrome();
  renderGenerationControls();
  if (state.view === 'settings') renderSettings();

  let data = null;
  try {
    const response = await fetch(`/api/ollama/models?base=${encodeURIComponent(baseUrl)}`, { headers: { Accept: 'application/json' } });
    data = await response.json();
  } catch {
    data = { ok: false, error: 'Не удалось связаться с локальным сервером AllPrompt Studio. Проверьте, что приложение запущено.' };
  }
  if (seq !== ollamaRequestSeq) return;

  if (!data || !data.ok) {
    state.ollama = {
      status: 'offline',
      models: [],
      loaded: [],
      loadedSupported: false,
      version: '',
      error: data?.error || 'Ollama недоступна.',
      baseUrl,
    };
    renderSidebar();
    renderGenerationControls();
    if (state.view === 'settings') renderSettings();
    if (notify) showToast(state.ollama.error, { type: 'error', duration: 7500 });
    return;
  }

  const models = Array.isArray(data.models) ? data.models : [];
  const normalizedBase = typeof data.baseUrl === 'string' && data.baseUrl ? data.baseUrl : baseUrl;
  if (normalizedBase !== state.settings.baseUrl) {
    state.settings.baseUrl = normalizedBase;
    saveSettings();
  }
  let chosenModel = state.settings.model;
  let switched = false;
  if (models.length) {
    const names = models.map((model) => model.name);
    if (!names.includes(chosenModel)) {
      chosenModel =
        names.find((name) => name === 'gemma4:12b') ||
        names.find((name) => /^gemma4(?::|$)/i.test(name)) ||
        names[0];
      state.settings.model = chosenModel;
      saveSettings();
      switched = true;
    }
  }
  state.ollama = {
    status: 'online',
    models,
    loaded: Array.isArray(data.loaded) ? data.loaded : [],
    loadedSupported: Boolean(data.loadedSupported),
    version: data.version || '',
    error: '',
    baseUrl: normalizedBase,
  };
  renderSidebar();
  renderGenerationControls();
  if (state.view === 'settings') renderSettings();
  if (notify) {
    if (!models.length) {
      showToast('Ollama на связи, но в ней нет установленных моделей. Установите Gemma 4 командой ниже.', {
        type: 'info',
        duration: 6000,
      });
    } else if (switched) {
      showToast(`Ollama на связи. Прежняя модель не найдена — выбрана ${chosenModel}.`, { type: 'success', duration: 4800 });
    } else {
      showToast(`Ollama на связи. Доступно моделей: ${models.length}.`, { type: 'success', duration: 3000 });
    }
  }
}

async function submitOllamaUrl(event) {
  event.preventDefault();
  const raw = els.ollamaUrlInput.value.trim();
  if (!/^https?:\/\//i.test(raw)) {
    showToast('Адрес должен начинаться с http:// или https://. Например: http://127.0.0.1:11434', {
      type: 'error',
      duration: 5000,
    });
    els.ollamaUrlInput.focus();
    return;
  }
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('protocol');
  } catch {
    showToast('Некорректный адрес Ollama. Пример: http://127.0.0.1:11434', { type: 'error', duration: 5000 });
    els.ollamaUrlInput.focus();
    return;
  }
  state.settings.baseUrl = raw.replace(/\/+$/, '');
  saveSettings();
  await refreshOllama({ notify: true });
}

async function selectOllamaModel(name) {
  if (!name || name === state.settings.model) return;
  state.settings.model = name;
  saveSettings();
  renderSidebar();
  renderGenerationControls();
  if (state.view === 'settings') renderSettings();
  persistDraftSoon();
  showToast(`Промпты будет писать ${name}.`, { type: 'info', duration: 2600 });
}

// ---------------------------------------------------------------------------
// Свои целевые модели
// ---------------------------------------------------------------------------

function openCustomDialog(existingId = null, returnTo = 'settings') {
  if (state.generating) {
    showToast('Сначала остановите генерацию.', { type: 'info' });
    return;
  }
  const existing = existingId ? state.customTargets.find((target) => target.id === existingId) : null;
  customDialogContext = { returnTo };
  customDialogJustSaved = false;
  state.editingCustomId = existing?.id || null;
  els.customDialogTitle.textContent = existing ? 'Редактировать целевую модель' : 'Добавить целевую модель';
  els.customName.value = existing?.name || '';
  els.customCategory.value = existing?.category || 'video';
  els.customTagline.value = existing?.tagline || '';
  els.customGuide.value = existing?.guide || '';
  els.customSupportsNegative.checked = Boolean(existing?.supportsNegative);
  els.customError.hidden = true;
  els.customError.textContent = '';
  if (returnTo === 'target' && els.targetDialog.open) els.targetDialog.close();
  els.customTargetDialog.showModal();
  setTimeout(() => els.customName.focus(), 30);
}

function closeCustomDialog() {
  if (els.customTargetDialog.open) els.customTargetDialog.close();
}

function showCustomError(message, focusElement = null) {
  els.customError.textContent = message;
  els.customError.hidden = false;
  if (focusElement) focusElement.focus();
}

async function submitCustomForm(event) {
  event.preventDefault();
  const context = customDialogContext || { returnTo: 'settings' };
  const name = els.customName.value.trim();
  const guide = els.customGuide.value.trim();
  const category = els.customCategory.value === 'image' ? 'image' : 'video';
  if (!name) {
    showCustomError('Укажите название модели — оно будет видно в списке целей.', els.customName);
    return;
  }
  if (name.length > 48) {
    showCustomError('Название не должно быть длиннее 48 символов.', els.customName);
    return;
  }
  if (!guide) {
    showCustomError(`Опишите правила письма для этой модели — без них ${promptModelLabel()} не сможет следовать профилю.`, els.customGuide);
    return;
  }
  const editing = state.editingCustomId
    ? state.customTargets.find((target) => target.id === state.editingCustomId) || null
    : null;
  let target;
  try {
    target = buildClientCustomTarget({
      id: editing?.id || nowId('custom'),
      name,
      category,
      tagline: els.customTagline.value.trim().slice(0, 140),
      guide,
      supportsNegative: els.customSupportsNegative.checked,
    });
  } catch (error) {
    showCustomError(error?.message || 'Не удалось создать профиль.', els.customName);
    return;
  }
  if (editing) {
    const index = state.customTargets.findIndex((item) => item.id === editing.id);
    if (index >= 0) state.customTargets[index] = target;
  } else {
    state.customTargets.push(target);
  }
  saveCustomTargets();

  const wasCurrent = state.targetId === target.id;
  const fromTarget = context.returnTo === 'target';
  customDialogJustSaved = true;
  closeCustomDialog();

  if (fromTarget) {
    await useTarget(target.id);
    return;
  }

  if (wasCurrent) {
    if (!target.tasks.some((task) => task.id === state.taskId)) {
      if (state.prompt || state.negative) {
        archiveCurrentOutput();
        clearResultState({ clearUndo: true, hideStatus: true });
      }
      state.taskId = target.tasks[0].id;
    }
    const task = currentTask();
    state.refs = state.refs.slice(0, Math.max(0, task.maxImages || 0));
    if (!state.refs.length) state.refsNotice = '';
    if (!target.aspects.includes(state.aspectRatio)) state.aspectRatio = target.defaultAspect;
    if (target.category === 'video') {
      if (!target.durations.includes(state.duration)) state.duration = target.defaultDuration ?? target.durations[0];
    } else {
      state.duration = null;
    }
    state.style = validOption('style', target.category, state.style);
    state.lighting = validOption('lighting', target.category, state.lighting);
    state.camera = validOption('camera', target.category, state.camera);
    if (target.forceEnglish) state.outputLanguage = 'en';
    if (state.resultMeta) {
      state.resultMeta.name = target.name;
      state.resultMeta.vendor = target.vendor;
      state.resultMeta.accent = target.accent;
      state.resultMeta.mark = target.mark;
      state.resultMeta.taskId = task.id;
      state.resultMeta.taskLabel = task.label;
      state.resultMeta.supportsNegative = Boolean(target.supportsNegative);
    }
  }
  renderAll();
  persistDraftNow();
  showToast(
    editing ? 'Профиль модели обновлён.' : 'Модель добавлена. Она появится в списке целевых моделей.',
    { type: 'success', duration: 3600 },
  );
}

async function deleteCustomTarget(id) {
  const target = state.customTargets.find((item) => item.id === id);
  if (!target) return;
  const isCurrent = state.targetId === id;
  const ok = await confirmDialog({
    eyebrow: 'СВОЯ МОДЕЛЬ',
    title: `Удалить профиль «${target.name}»?`,
    message: isCurrent
      ? 'Профиль исчезнет из списка целей. Текущий промпт, если он есть, сохранится в истории, а конструктор переключится на подходящую встроенную модель. Записи истории останутся.'
      : 'Профиль исчезнет из списка целей. Записи истории с этой моделью останутся и сохранят снимок её правил.',
    confirmLabel: 'Удалить профиль',
    danger: true,
  });
  if (!ok) return;
  const hadOutput = Boolean(state.prompt.trim() || state.negative.trim());
  if (isCurrent && hadOutput) archiveCurrentOutput();
  state.customTargets = state.customTargets.filter((item) => item.id !== id);
  saveCustomTargets();
  if (!isCurrent) {
    renderSettings();
    renderSidebar();
    persistDraftNow();
    showToast('Профиль модели удалён.', { type: 'info', duration: 2600 });
    return;
  }
  clearResultState({ clearUndo: true, hideStatus: true });
  let fallback;
  let preferredTaskId;
  if (target.category === 'video') {
    fallback = findTarget('minimax-h3') || allTargets()[0];
    preferredTaskId = state.refs.length ? 'reference' : 'text-to-video';
  } else {
    fallback = findTarget('universal-image') || allTargets()[0];
    preferredTaskId = state.refs.length ? 'edit' : 'create';
  }
  if (fallback) {
    const task = taskOf(fallback, preferredTaskId);
    state.targetId = fallback.id;
    state.taskId = task.id;
    state.refs = state.refs.slice(0, Math.max(0, task.maxImages || 0));
    state.refsNotice = '';
    if (!fallback.aspects.includes(state.aspectRatio)) state.aspectRatio = fallback.defaultAspect;
    if (fallback.category === 'video') {
      if (!fallback.durations.includes(state.duration)) state.duration = fallback.defaultDuration ?? fallback.durations[0];
    } else {
      state.duration = null;
    }
    state.style = validOption('style', fallback.category, state.style);
    state.lighting = validOption('lighting', fallback.category, state.lighting);
    state.camera = validOption('camera', fallback.category, state.camera);
    if (fallback.forceEnglish) state.outputLanguage = 'en';
  }
  renderAll();
  persistDraftNow();
  showToast(
    hadOutput
      ? 'Профиль удалён, промпт сохранён в истории. Открыта встроенная модель.'
      : 'Профиль удалён. Открыта встроенная модель.',
    { type: 'info', duration: 4200 },
  );
}

// ---------------------------------------------------------------------------
// Референсы
// ---------------------------------------------------------------------------

function isSupportedImage(file) {
  return ['image/jpeg', 'image/png', 'image/webp'].includes(file?.type);
}

function loadImageSource(file) {
  if ('createImageBitmap' in window) {
    return createImageBitmap(file).catch(() => loadImageElement(file));
  }
  return loadImageElement(file);
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Не удалось открыть изображение.'));
    };
    image.src = url;
  });
}

async function compressImage(file) {
  const source = await loadImageSource(file);
  const width = source.width || source.naturalWidth || 0;
  const height = source.height || source.naturalHeight || 0;
  if (!width || !height) {
    if (typeof source.close === 'function') source.close();
    throw new Error('У изображения не удалось определить размер.');
  }
  const scale = Math.min(1, 1280 / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext('2d');
  if (!context) {
    if (typeof source.close === 'function') source.close();
    throw new Error('Браузер не смог подготовить изображение.');
  }
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, targetWidth, targetHeight);
  context.drawImage(source, 0, 0, targetWidth, targetHeight);
  if (typeof source.close === 'function') source.close();
  const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
  if (!dataUrl.startsWith('data:image/jpeg;base64,')) throw new Error('Не удалось сжать изображение.');
  return { dataUrl, width: targetWidth, height: targetHeight, mime: 'image/jpeg' };
}

async function addReferenceFiles(fileList) {
  if (state.generating || state.addingRefs) return;
  const task = currentTask();
  const target = currentTarget();
  if (!task || !target) return;
  const maxImages = Math.max(0, task.maxImages || 0);
  if (maxImages === 0) {
    showToast('В этом режиме референсы не используются.', { type: 'info', duration: 2800 });
    return;
  }
  const allFiles = Array.from(fileList || []);
  if (!allFiles.length) return;
  const imageFiles = allFiles.filter(isSupportedImage);
  const rejected = allFiles.length - imageFiles.length;
  if (rejected > 0) {
    showToast(`Поддерживаются JPEG, PNG и WebP. Пропущено файлов: ${rejected}.`, { type: 'info', duration: 3600 });
  }
  const remaining = maxImages - state.refs.length;
  if (remaining <= 0) {
    showToast(`В режиме «${task.label}» уже используется максимум референсов (${maxImages}).`, { type: 'info', duration: 3200 });
    return;
  }
  if (imageFiles.length > remaining) {
    showToast(`Можно добавить ещё ${remaining} ${imageWordForms(remaining)}. Лишние файлы пропущены.`, { type: 'info', duration: 3600 });
  }
  const accepted = imageFiles.slice(0, remaining);
  if (!accepted.length) return;

  state.addingRefs = true;
  const taskAtStart = task.id;
  const targetAtStart = target.id;
  renderRefs();
  try {
    for (const file of accepted) {
      if (file.size > 22 * 1024 * 1024) {
        showToast(`Файл «${file.name}» больше 22 МБ и был пропущен.`, { type: 'error', duration: 4200 });
        continue;
      }
      const currentTaskNow = currentTask();
      if (!currentTaskNow || currentTaskNow.id !== taskAtStart || state.targetId !== targetAtStart) break;
      if (state.refs.length >= Math.max(0, currentTaskNow.maxImages || 0)) break;
      try {
        const prepared = await compressImage(file);
        if (state.generating) break;
        const taskAfter = currentTask();
        if (!taskAfter || taskAfter.id !== taskAtStart || state.targetId !== targetAtStart) break;
        if (state.refs.length >= Math.max(0, taskAfter.maxImages || 0)) break;
        state.refs.push({
          id: nowId('ref'),
          name: file.name,
          mime: 'image/jpeg',
          dataUrl: prepared.dataUrl,
          width: prepared.width,
          height: prepared.height,
          role: 'auto',
        });
      } catch (error) {
        showToast(`Не удалось добавить «${file.name}»: ${error?.message || 'неизвестная ошибка'}`, { type: 'error', duration: 4600 });
      }
    }
  } finally {
    state.addingRefs = false;
    els.refInput.value = '';
    if (state.refs.length) state.refsNotice = '';
    renderRefs();
    renderGenerationControls();
    persistDraftNow();
  }
}

function isFileDrag(event) {
  const types = event.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes('Files');
}

// ---------------------------------------------------------------------------
// Локальные действия конструктора
// ---------------------------------------------------------------------------

function setTheme(choice) {
  if (!['dark', 'light', 'system'].includes(choice)) return;
  state.settings.theme = choice;
  saveSettings();
  applyTheme();
}

// ---------------------------------------------------------------------------
// Случайная идея по словам
// ---------------------------------------------------------------------------

function randomTaskMode(task) {
  return Number(task?.minImages) > 0 ? 'edit' : 'create';
}

function randomRefsReady(task) {
  return state.refs.length >= (Number(task?.minImages) || 0);
}

function renderRandomPresets() {
  els.randomPresets.innerHTML = RANDOM_SEED_SETS.map(
    (set) =>
      `<button class="seed-chip" type="button" data-seed-preset="${escapeHtml(set.join(', '))}">${escapeHtml(set.join(' · '))}</button>`,
  ).join('');
}

function activeRandomLocks(mode = randomTaskMode(currentTask())) {
  const available = new Set(randomLocksForMode(mode).map((lock) => lock.id));
  return [...randomLockIds].filter((id) => available.has(id));
}

function renderRandomLocks() {
  if (!els.randomLockChips) return;
  const task = currentTask();
  if (!task) return;
  const mode = randomTaskMode(task);
  const options = randomLocksForMode(mode);
  const selected = options.filter((lock) => randomLockIds.has(lock.id));
  els.randomLockChips.innerHTML = options
    .map((lock) => {
      const active = randomLockIds.has(lock.id);
      return `<button class="lock-chip ${active ? 'is-active' : ''}" type="button" data-random-lock="${escapeHtml(lock.id)}" aria-pressed="${active}" title="${escapeHtml(lock.hint)}">${icon('lock')}<span>${escapeHtml(lock.label)}</span></button>`;
    })
    .join('');
  els.randomLocksReset.hidden = !selected.length;
  if (!selected.length) {
    els.randomLocksHint.textContent = 'Закрепите то, что нравится: «Ещё вариант» изменит только остальные части.';
  } else if (selected.length === options.length) {
    els.randomLocksHint.textContent = 'Все части закреплены — «Ещё вариант» сохранит сцену.';
  } else {
    els.randomLocksHint.textContent = `Закреплено: ${selected.map((lock) => lock.label).join(', ')}. Остальные части переигрываются.`;
  }
}

function refreshRandomPreview({ allowFill = false } = {}) {
  clearTimeout(randomPreviewTimer);
  randomPreviewTimer = null;
  const task = currentTask();
  if (!task) return;
  const mode = randomTaskMode(task);
  const locks = activeRandomLocks(mode);
  const previous = locks.length && lastRandomIdea?.mode === mode ? lastRandomIdea : null;
  let raw = els.randomWords.value.trim();
  let words = parseSeedWords(raw);
  if (!words.length) {
    if (!allowFill) {
      randomIdeaState = { mode, rawWords: raw, idea: null };
      els.randomPreviewText.textContent = 'Введите слова или нажмите «Ещё вариант» — сцена появится здесь.';
      return;
    }
    words = locks.includes('subject') && previous?.words?.length ? previous.words.slice() : pickRandomSeedWords();
    raw = words.join(', ');
    els.randomWords.value = raw;
  }
  const idea = generateIdea({ mode, words, locks, previous });
  randomIdeaState = { mode, rawWords: raw, idea };
  lastRandomIdea = idea;
  lastRandomWords = raw;
  els.randomPreviewText.textContent = idea.brief;
  els.randomError.hidden = true;
}

function updateRandomDialogMode() {
  const target = currentTarget();
  const task = currentTask();
  if (!target || !task) return;
  const mode = randomTaskMode(task);
  const needsRefs = Number(task.minImages) > 0;
  const ready = randomRefsReady(task);
  els.randomDialogTitle.textContent = mode === 'edit' ? 'Случайная правка' : 'Случайный промпт';
  els.randomDialogDesc.textContent =
    mode === 'edit'
      ? `Введите одно или несколько слов — соберу случайное изменение для референса, а ${promptModelLabel()} напишет промпт под выбранную модель.`
      : `Введите одно или несколько слов — соберу случайную сцену, а ${promptModelLabel()} напишет промпт под выбранную модель.`;
  els.randomPreviewLabel.textContent = mode === 'edit' ? 'Случайная правка' : 'Случайная идея';
  els.randomFillBtn.textContent = mode === 'edit' ? 'Вставить правку' : 'Вставить идею';
  els.randomGenerateBtn.hidden = needsRefs && !ready;
  els.randomModeHint.textContent =
    mode === 'edit'
      ? ready
        ? `${target.name} · ${task.label}. Референсы готовы — можно сразу создать промпт.`
        : `${target.name} · ${task.label}. Сначала прикрепите референс; идею можно вставить и сейчас.`
      : `${target.name} · ${task.label}.`;
  if (mode === 'edit') randomLockIds.delete('camera');
  renderRandomLocks();
  els.randomError.hidden = true;
}

function openRandomDialog() {
  if (state.generating) {
    showToast('Сначала остановите генерацию.', { type: 'info' });
    return;
  }
  const target = currentTarget();
  const task = currentTask();
  if (!target || !task) return;
  if (target.category !== 'image') {
    showToast('Рандом доступен для моделей изображений.', { type: 'info' });
    return;
  }
  updateRandomDialogMode();
  renderRandomPresets();
  randomIdeaState = { mode: randomTaskMode(task), rawWords: '', idea: null };
  els.randomWords.value = lastRandomWords || pickRandomSeedWords().join(', ');
  refreshRandomPreview({ allowFill: true });
  if (!els.randomDialog.open) els.randomDialog.showModal();
  setTimeout(() => {
    els.randomWords.focus();
    els.randomWords.select();
  }, 30);
}

function closeRandomDialog() {
  clearTimeout(randomPreviewTimer);
  randomPreviewTimer = null;
  if (els.randomDialog?.open) els.randomDialog.close();
}

function applyRandomIdea({ autoGenerate = false } = {}) {
  if (state.generating) {
    closeRandomDialog();
    showToast('Сначала остановите генерацию.', { type: 'info' });
    return;
  }
  const target = currentTarget();
  const task = currentTask();
  if (!target || !task || target.category !== 'image') return;
  const mode = randomTaskMode(task);
  const raw = els.randomWords.value.trim();
  if (!randomIdeaState.idea || randomIdeaState.mode !== mode || randomIdeaState.rawWords !== raw) {
    refreshRandomPreview({ allowFill: true });
  }
  const idea = randomIdeaState.idea;
  if (!idea) return;
  const needsRefs = Number(task.minImages) > 0;
  const ready = randomRefsReady(task);
  const canGenerate = autoGenerate && (!needsRefs || ready);
  const refsBlocked = autoGenerate && needsRefs && !ready;
  const previous = { brief: state.brief, extra: state.extra };
  state.brief = idea.brief;
  state.extra = '';
  lastRandomWords = raw || idea.words.join(', ');
  closeRandomDialog();
  els.briefInput.value = state.brief;
  els.extraInput.value = '';
  updateBriefCounter();
  updateExtraState();
  persistDraftNow();
  const replaced = Boolean((previous.brief.trim() && previous.brief.trim() !== state.brief.trim()) || previous.extra.trim());
  if (canGenerate) {
    els.briefInput.focus();
    els.briefInput.scrollTop = 0;
    void startGeneration('generate');
    return;
  }
  const message = refsBlocked
    ? 'Случайная идея вставлена. Прикрепите референс и нажмите «Создать промпт».'
    : replaced
      ? 'Случайная идея вставлена. Прежний текст можно вернуть.'
      : 'Случайная идея вставлена — можно создавать промпт.';
  showToast(message, {
    type: 'info',
    duration: replaced || refsBlocked ? 5200 : 2800,
    ...(replaced
      ? {
          actionLabel: 'Вернуть',
          onAction: () => {
            if (state.generating) return;
            state.brief = previous.brief;
            state.extra = previous.extra;
            els.briefInput.value = previous.brief;
            els.extraInput.value = previous.extra;
            updateBriefCounter();
            updateExtraState();
            if (previous.extra.trim()) els.extraDetails.open = true;
            persistDraftNow();
          },
        }
      : {}),
  });
  els.briefInput.focus();
  try {
    els.briefInput.setSelectionRange(0, 0);
  } catch {
    /* поле могло быть не в фокусе */
  }
  els.briefInput.scrollTop = 0;
}

function fillExample() {
  if (state.generating) return;
  const target = currentTarget();
  const task = currentTask();
  if (!target || !task) return;
  const generic = state.catalog.taskExamples?.[task.id] || '';
  const targetExample = target.examples?.[0] || '';
  const example = task.example || (Number(task.minImages) > 0 ? generic || targetExample : targetExample || generic);
  if (!example) {
    showToast('Для этой модели пока нет готового примера — просто опишите идею своими словами.', { type: 'info' });
    return;
  }
  const previous = { brief: state.brief, extra: state.extra };
  state.brief = example;
  state.extra = '';
  els.briefInput.value = example;
  els.extraInput.value = '';
  updateBriefCounter();
  updateExtraState();
  persistDraftNow();
  const replaced = Boolean((previous.brief.trim() && previous.brief.trim() !== example.trim()) || previous.extra.trim());
  showToast(
    replaced ? 'Пример вставлен. Прежний текст можно вернуть.' : 'Пример идеи вставлен — измените его под себя.',
    {
      type: 'info',
      duration: replaced ? 5200 : 2800,
      ...(replaced
        ? {
            actionLabel: 'Вернуть',
            onAction: () => {
              state.brief = previous.brief;
              state.extra = previous.extra;
              els.briefInput.value = previous.brief;
              els.extraInput.value = previous.extra;
              updateBriefCounter();
              updateExtraState();
              if (previous.extra.trim()) els.extraDetails.open = true;
              persistDraftNow();
            },
          }
        : {}),
    },
  );
  els.briefInput.focus();
  try {
    els.briefInput.setSelectionRange(example.length, example.length);
  } catch {
    /* поле могло быть не в фокусе */
  }
}

function handleRefAction(action, index) {
  if (state.generating || state.addingRefs) return;
  const task = currentTask();
  if (!task) return;
  const max = Math.max(0, task.maxImages || 0);
  const refs = state.refs.slice(0, max);
  if (!Number.isInteger(index) || index < 0 || index >= refs.length) return;
  if (action === 'remove') {
    state.refs.splice(index, 1);
    state.refsNotice = '';
  } else if (action === 'left' && index > 0) {
    [state.refs[index - 1], state.refs[index]] = [state.refs[index], state.refs[index - 1]];
  } else if (action === 'right' && index < refs.length - 1) {
    [state.refs[index + 1], state.refs[index]] = [state.refs[index], state.refs[index + 1]];
  } else {
    return;
  }
  renderRefs();
  renderGenerationControls();
  persistDraftNow();
}

function handleResultEdit() {
  if (state.generating) return;
  abortTranslationRequest();
  const hasAny = Boolean(state.prompt.trim() || state.negative.trim());
  if (!hasAny) {
    state.currentEntryId = null;
    state.stats = null;
    state.resultMeta = null;
    resetTranslation();
  } else if (state.currentEntryId) {
    const entry = state.history.find((item) => item.id === state.currentEntryId);
    if (entry) {
      entry.prompt = state.prompt;
      entry.negative = state.negative;
      delete entry.translation;
      delete entry.translationNegative;
      saveHistorySoon();
    }
  }
  if (!hasAny) {
    renderSidebar();
    renderOutput();
    renderGenerationControls();
  } else {
    syncOutputFields();
    renderGenerationControls();
  }
  persistDraftSoon();
}

function isEditableTarget(target) {
  return Boolean(target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]'));
}

// ---------------------------------------------------------------------------
// События
// ---------------------------------------------------------------------------

function bindEvents() {
  // Навигация и сайдбар
  document.querySelector('.brand')?.addEventListener('click', (event) => {
    event.preventDefault();
    setView('studio');
  });
  els.sidebar.addEventListener('click', (event) => {
    const nav = event.target.closest('[data-view]');
    if (nav) {
      event.preventDefault();
      setView(nav.dataset.view);
      return;
    }
    const recent = event.target.closest('[data-recent-id]');
    if (recent) {
      event.preventDefault();
      closeSidebar();
      void useHistoryEntry(recent.dataset.recentId);
    }
  });
  els.menuBtn.addEventListener('click', () => (els.sidebar.classList.contains('is-open') ? closeSidebar() : openSidebar()));
  els.sidebarScrim.addEventListener('click', closeSidebar);
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1100) closeSidebar();
  });
  els.newPromptBtn.addEventListener('click', () => {
    void newPrompt();
  });
  els.ollamaCardBtn.addEventListener('click', () => setView('settings'));
  els.topOllamaBtn.addEventListener('click', () => setView('settings'));
  els.themeBtn.addEventListener('click', () => setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark'));
  els.helpBtn.addEventListener('click', openHelpDialog);
  els.tourBtn.addEventListener('click', () => startTour({ returnFocus: els.tourBtn }));
  lightSchemeQuery?.addEventListener?.('change', () => {
    if (state.settings.theme === 'system') applyTheme();
  });

  // Целевая модель и режим
  els.changeTargetBtn.addEventListener('click', openTargetDialog);
  els.sideTargetBtn.addEventListener('click', openTargetDialog);
  els.taskPills.addEventListener('click', (event) => {
    const button = event.target.closest('[data-task-id]');
    if (button) void useTask(button.dataset.taskId);
  });

  // Идея и детали
  els.exampleBtn.addEventListener('click', fillExample);
  els.randomIdeaBtn.addEventListener('click', openRandomDialog);
  els.randomCloseBtn.addEventListener('click', closeRandomDialog);
  els.randomCancelBtn.addEventListener('click', closeRandomDialog);
  els.randomDialog.addEventListener('click', (event) => {
    if (event.target === els.randomDialog) closeRandomDialog();
  });
  els.randomDialog.addEventListener('close', () => {
    clearTimeout(randomPreviewTimer);
    randomPreviewTimer = null;
  });
  els.randomForm.addEventListener('submit', (event) => {
    event.preventDefault();
    applyRandomIdea({ autoGenerate: true });
  });
  els.randomFillBtn.addEventListener('click', () => applyRandomIdea({ autoGenerate: false }));
  els.randomShuffleBtn.addEventListener('click', () => refreshRandomPreview({ allowFill: true }));
  els.randomWords.addEventListener('input', () => {
    clearTimeout(randomPreviewTimer);
    randomPreviewTimer = setTimeout(() => {
      randomPreviewTimer = null;
      refreshRandomPreview({ allowFill: false });
    }, 220);
  });
  els.randomPresets.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-seed-preset]');
    if (!chip) return;
    els.randomWords.value = chip.dataset.seedPreset;
    refreshRandomPreview({ allowFill: false });
    els.randomWords.focus();
  });
  els.randomLockChips.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-random-lock]');
    if (!chip || state.generating) return;
    const id = chip.dataset.randomLock;
    if (randomLockIds.has(id)) randomLockIds.delete(id);
    else randomLockIds.add(id);
    renderRandomLocks();
  });
  els.randomLocksReset.addEventListener('click', () => {
    randomLockIds.clear();
    renderRandomLocks();
  });
  els.briefInput.addEventListener('input', () => {
    state.brief = els.briefInput.value;
    updateBriefCounter();
    persistDraftSoon();
  });
  els.extraInput.addEventListener('input', () => {
    state.extra = els.extraInput.value;
    updateExtraState();
    persistDraftSoon();
  });
  els.extraDetails.addEventListener('toggle', () => {
    // Ничего не сохраняем: открытое состояние — только удобство интерфейса.
  });

  // Референсы
  els.refsContent.addEventListener('click', (event) => {
    const add = event.target.closest('[data-ref-add]');
    if (add) {
      if (state.generating || state.addingRefs) return;
      els.refInput.click();
      return;
    }
    const action = event.target.closest('[data-ref-action]');
    if (action) {
      handleRefAction(action.dataset.refAction, Number(action.dataset.refIndex));
    }
  });
  els.refsContent.addEventListener('change', (event) => {
    const select = event.target.closest('[data-ref-role]');
    if (!select || state.generating) return;
    const index = Number(select.dataset.refRole);
    if (Number.isInteger(index) && state.refs[index]) {
      state.refs[index].role = select.value;
      persistDraftNow();
    }
  });
  els.refInput.addEventListener('change', () => {
    void addReferenceFiles(els.refInput.files);
  });
  els.refsPanel.addEventListener('dragenter', (event) => {
    if (!isFileDrag(event) || state.generating || state.addingRefs) return;
    dragDepth += 1;
    els.refsPanel.classList.add('is-dragging');
  });
  els.refsPanel.addEventListener('dragover', (event) => {
    if (!isFileDrag(event) || state.generating || state.addingRefs) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  });
  els.refsPanel.addEventListener('dragleave', (event) => {
    if (!isFileDrag(event)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) els.refsPanel.classList.remove('is-dragging');
  });
  els.refsPanel.addEventListener('drop', (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepth = 0;
    els.refsPanel.classList.remove('is-dragging');
    if (state.generating || state.addingRefs) return;
    void addReferenceFiles(event.dataTransfer?.files);
  });

  // Кадр и стиль
  els.aspectRow.addEventListener('click', (event) => {
    const button = event.target.closest('[data-aspect]');
    if (!button || state.generating) return;
    state.aspectRatio = button.dataset.aspect;
    renderLook();
    renderGenerationControls();
    persistDraftNow();
  });
  els.durationRow.addEventListener('click', (event) => {
    const button = event.target.closest('[data-duration]');
    if (!button || state.generating) return;
    state.duration = Number(button.dataset.duration);
    renderLook();
    renderGenerationControls();
    persistDraftNow();
  });
  for (const [select, key] of [
    [els.styleSelect, 'style'],
    [els.lightingSelect, 'lighting'],
    [els.cameraSelect, 'camera'],
  ]) {
    select.addEventListener('change', () => {
      if (state.generating) return;
      const category = currentTarget()?.category || 'video';
      if (optionList(key, category).some((option) => option.id === select.value)) state[key] = select.value;
      persistDraftNow();
    });
  }
  els.languageSelect.addEventListener('change', () => {
    if (state.generating || currentTarget()?.forceEnglish) return;
    if (['en', 'ru', 'brief'].includes(els.languageSelect.value)) {
      state.outputLanguage = els.languageSelect.value;
      updateLanguageNote();
      persistDraftNow();
    }
  });

  // Генерация
  els.generateBtn.addEventListener('click', () => {
    if (state.generating) stopGeneration();
    else void startGeneration('generate');
  });
  document.addEventListener('keydown', (event) => {
    if (tourState) return;
    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && event.key === 'Enter') {
      if (document.querySelector('dialog[open]')) return;
      if (state.view !== 'studio') return;
      event.preventDefault();
      if (state.generating) {
        stopGeneration();
        return;
      }
      if (event.target === els.refineInput && els.refineInput.value.trim() && state.prompt.trim()) {
        void startGeneration('refine', els.refineInput.value.trim());
      } else {
        void startGeneration('generate');
      }
      return;
    }
    if (event.key === 'Escape' && els.sidebar.classList.contains('is-open')) {
      closeSidebar();
      return;
    }
    if (!modifier && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'n') {
      if (document.querySelector('dialog[open]') || isEditableTarget(event.target)) return;
      event.preventDefault();
      void newPrompt();
    }
  });

  // Результат
  els.copyBtn.addEventListener('click', () => void copyCurrentPrompt(els.copyBtn, els.copyLabel));
  els.copyTopBtn.addEventListener('click', () => void copyCurrentPrompt(els.copyTopBtn, els.copyTopBtn.querySelector('span:last-child')));
  els.copyNegBtn.addEventListener('click', () => void copyCurrentNegative(els.copyNegBtn));
  els.copyTranslationBtn.addEventListener('click', () => void copyCurrentTranslation(els.copyTranslationBtn));
  els.translateBtn.addEventListener('click', () => void translateCurrentPrompt({ force: true }));
  els.translationToggleBtn.addEventListener('click', () => {
    state.translationOpen = state.translationOpen === false;
    renderTranslation();
    persistDraftSoon();
  });
  els.favoriteBtn.addEventListener('click', () => void toggleFavoriteCurrent());
  els.downloadBtn.addEventListener('click', downloadCurrentPrompt);
  els.clearResultBtn.addEventListener('click', () => void clearCurrentResult());
  els.undoBtn.addEventListener('click', undoOutput);
  els.promptOutput.addEventListener('input', () => {
    if (state.generating) return;
    state.prompt = els.promptOutput.value;
    handleResultEdit();
  });
  els.negativeOutput.addEventListener('input', () => {
    if (state.generating) return;
    state.negative = els.negativeOutput.value;
    handleResultEdit();
  });
  els.refineInput.addEventListener('input', () => {
    els.refineBtn.disabled = state.generating || !state.prompt.trim() || !els.refineInput.value.trim();
  });
  els.refineForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (state.generating) return;
    const instruction = els.refineInput.value.trim();
    if (!instruction) {
      els.refineInput.focus();
      return;
    }
    void startGeneration('refine', instruction);
  });
  els.refineQuick.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-refine]');
    if (!chip || state.generating || !state.prompt.trim()) return;
    els.refineInput.value = chip.dataset.refine;
    void startGeneration('refine', chip.dataset.refine);
  });

  // Библиотека
  els.libraryExportBtn.addEventListener('click', exportHistoryFile);
  els.libraryClearBtn.addEventListener('click', () => void clearAllHistory());
  els.exportHistoryBtn.addEventListener('click', exportHistoryFile);
  els.clearAllHistoryBtn.addEventListener('click', () => void clearAllHistory());
  els.importHistoryBtn.addEventListener('click', () => els.importHistoryInput.click());
  els.importHistoryInput.addEventListener('change', () => {
    const file = els.importHistoryInput.files?.[0];
    els.importHistoryInput.value = '';
    if (file) void importHistoryFile(file);
  });
  els.historySearch.addEventListener('input', () => {
    state.libraryQuery = els.historySearch.value;
    renderHistoryList();
  });
  els.historyFilters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-history-filter]');
    if (!button) return;
    state.libraryFilter = button.dataset.historyFilter;
    renderHistoryFilters();
    renderHistoryList();
  });
  els.historyList.addEventListener('click', (event) => {
    const libraryAction = event.target.closest('[data-library-action]');
    if (libraryAction) {
      const action = libraryAction.dataset.libraryAction;
      if (action === 'studio') setView('studio');
      else if (action === 'reset') {
        state.libraryQuery = '';
        state.libraryFilter = 'all';
        els.historySearch.value = '';
        renderHistoryFilters();
        renderHistoryList();
      }
      return;
    }
    const button = event.target.closest('[data-history-action]');
    if (!button) return;
    const entryId = button.dataset.entryId;
    const action = button.dataset.historyAction;
    const entry = state.history.find((item) => item.id === entryId);
    if (!entry) return;
    if (action === 'favorite') toggleFavoriteEntry(entryId);
    else if (action === 'copy') {
      void copyText(entry.prompt).then((ok) => {
        showToast(ok ? 'Промпт скопирован в буфер обмена.' : 'Не удалось скопировать промпт.', {
          type: ok ? 'success' : 'error',
          duration: 2600,
        });
      });
    } else if (action === 'open') void useHistoryEntry(entryId);
    else if (action === 'delete') void deleteHistoryEntry(entryId);
  });

  // Шаблоны
  els.templateFilters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-template-filter]');
    if (!button) return;
    state.templateFilter = button.dataset.templateFilter;
    renderTemplates();
  });
  els.templateGrid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-template-id]');
    if (button) void useTemplate(button.dataset.templateId);
  });

  // Настройки
  els.ollamaUrlForm.addEventListener('submit', (event) => void submitOllamaUrl(event));
  els.settingsRefreshModels.addEventListener('click', () => void refreshOllama({ notify: true }));
  els.topUnloadBtn.addEventListener('click', () => void unloadSelectedModel());
  els.settingsModels.addEventListener('click', (event) => {
    const row = event.target.closest('[data-model-name]');
    if (row) void selectOllamaModel(row.dataset.modelName);
  });
  els.copyInstallBtn.addEventListener('click', () => {
    const command = els.installCommand.textContent;
    void copyText(command).then((ok) => {
      showToast(ok ? 'Команда установки скопирована.' : 'Не удалось скопировать команду.', {
        type: ok ? 'success' : 'error',
        duration: 2400,
      });
    });
  });
  els.temperatureRange.addEventListener('input', () => {
    const value = clamp(Number(els.temperatureRange.value), 0.2, 1);
    state.settings.temperature = value;
    els.temperatureValue.textContent = value.toFixed(2);
    saveSettings();
  });
  els.contextSelect.addEventListener('change', () => {
    const value = Number(els.contextSelect.value);
    if (ALLOWED_CONTEXTS.includes(value)) {
      state.settings.numCtx = value;
      saveSettings();
    }
  });
  els.thinkingToggle.addEventListener('change', () => {
    state.settings.thinking = els.thinkingToggle.checked;
    saveSettings();
  });
  els.themeOptions.addEventListener('click', (event) => {
    const button = event.target.closest('[data-theme-choice]');
    if (button) setTheme(button.dataset.themeChoice);
  });
  els.addCustomBtn2.addEventListener('click', () => openCustomDialog(null, 'settings'));
  els.customTargetList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-custom-action]');
    if (!button) return;
    const id = button.dataset.customId;
    if (button.dataset.customAction === 'edit') openCustomDialog(id, 'settings');
    else if (button.dataset.customAction === 'delete') void deleteCustomTarget(id);
  });

  // Выбор целевой модели
  els.closeTargetBtn.addEventListener('click', () => els.targetDialog.close());
  els.targetDialog.addEventListener('click', (event) => {
    if (event.target === els.targetDialog) {
      els.targetDialog.close();
      return;
    }
    const filter = event.target.closest('[data-target-filter]');
    if (filter) {
      state.targetDialogFilter = filter.dataset.targetFilter;
      renderTargetDialogFilters();
      renderTargetDialogBody();
      return;
    }
    const option = event.target.closest('[data-target-id]');
    if (option) {
      els.targetDialog.close();
      void useTarget(option.dataset.targetId);
    }
  });
  els.targetSearch.addEventListener('input', () => {
    state.targetDialogQuery = els.targetSearch.value;
    renderTargetDialogBody();
  });
  els.targetAddCustomBtn.addEventListener('click', () => {
    els.targetDialog.close();
    openCustomDialog(null, 'target');
  });

  // Своя модель
  els.customForm.addEventListener('submit', (event) => void submitCustomForm(event));
  els.customCloseBtn.addEventListener('click', closeCustomDialog);
  els.customCancelBtn.addEventListener('click', closeCustomDialog);
  els.customTargetDialog.addEventListener('click', (event) => {
    if (event.target === els.customTargetDialog) closeCustomDialog();
  });
  els.customTargetDialog.addEventListener('close', () => {
    const context = customDialogContext;
    const justSaved = customDialogJustSaved;
    customDialogContext = null;
    customDialogJustSaved = false;
    state.editingCustomId = null;
    if (context && context.returnTo === 'target' && !justSaved) {
      setTimeout(() => {
        if (!els.targetDialog.open && !state.generating) openTargetDialog();
      }, 0);
    }
  });

  // Подтверждение
  els.confirmOkBtn.addEventListener('click', () => resolveConfirm(true));
  els.confirmCancelBtn.addEventListener('click', () => resolveConfirm(false));
  els.confirmDialog.addEventListener('click', (event) => {
    if (event.target === els.confirmDialog) resolveConfirm(false);
  });
  els.confirmDialog.addEventListener('close', () => {
    if (confirmState) {
      const pending = confirmState;
      confirmState = null;
      pending.resolve(false);
    }
  });

  // Справка
  els.closeHelpBtn.addEventListener('click', () => els.helpDialog.close());
  els.helpDoneBtn.addEventListener('click', () => els.helpDialog.close());
  els.helpTourBtn.addEventListener('click', () => startTour({ returnFocus: els.tourBtn }));
  els.helpDialog.addEventListener('click', (event) => {
    if (event.target === els.helpDialog) els.helpDialog.close();
  });
  els.tourPrevBtn.addEventListener('click', () => goTour(-1));
  els.tourNextBtn.addEventListener('click', () => goTour(1));
  els.tourSkipBtn.addEventListener('click', () => finishTour('skipped'));
  els.tourCloseBtn.addEventListener('click', () => finishTour('skipped'));

  window.addEventListener('hashchange', () => {
    if (!state.catalog) return;
    const view = viewFromHash();
    if (view !== state.view) setView(view, { skipHash: true });
  });
  window.addEventListener('beforeunload', () => {
    if (state.catalog) persistDraftNow();
  });
}

// ---------------------------------------------------------------------------
// Инициализация
// ---------------------------------------------------------------------------

function cacheElements() {
  const ids = {
    sidebar: 'sidebar',
    sidebarScrim: 'sidebarScrim',
    menuBtn: 'menuBtn',
    newPromptBtn: 'newPromptBtn',
    sideTargetBtn: 'sideTargetBtn',
    sideTargetMark: 'sideTargetMark',
    sideTargetName: 'sideTargetName',
    sideTargetMeta: 'sideTargetMeta',
    sideRecent: 'sideRecent',
    appVersion: 'appVersion',
    ollamaCardBtn: 'ollamaCardBtn',
    ollamaCardDot: 'ollamaCardDot',
    ollamaCardState: 'ollamaCardState',
    ollamaCardModel: 'ollamaCardModel',
    navHistoryCount: 'navHistoryCount',
    navFavoritesCount: 'navFavoritesCount',
    pageEyebrow: 'pageEyebrow',
    pageTitle: 'pageTitle',
    topOllamaBtn: 'topOllamaBtn',
    topOllamaDot: 'topOllamaDot',
    topOllamaText: 'topOllamaText',
    themeBtn: 'themeBtn',
    themeIcon: 'themeIcon',
    helpBtn: 'helpBtn',
    tourBtn: 'tourBtn',
    mainContent: 'mainContent',
    app: 'app',
    viewStudio: 'view-studio',
    viewLibrary: 'view-library',
    viewTemplates: 'view-templates',
    viewSettings: 'view-settings',
    targetPanel: 'targetPanel',
    changeTargetBtn: 'changeTargetBtn',
    targetMark: 'targetMark',
    targetName: 'targetName',
    targetVendor: 'targetVendor',
    targetCategory: 'targetCategory',
    targetTagline: 'targetTagline',
    taskHint: 'taskHint',
    taskPills: 'taskPills',
    ideaPanel: 'ideaPanel',
    generateBar: 'generateBar',
    runtimeDetails: 'runtimeDetails',
    runtimeSummary: 'runtimeSummary',
    runtimeList: 'runtimeList',
    runtimeNote: 'runtimeNote',
    exampleBtn: 'exampleBtn',
    randomIdeaBtn: 'randomIdeaBtn',
    randomDialog: 'randomDialog',
    randomForm: 'randomForm',
    randomCloseBtn: 'randomCloseBtn',
    randomCancelBtn: 'randomCancelBtn',
    randomWords: 'randomWords',
    randomPresets: 'randomPresets',
    randomLocksReset: 'randomLocksReset',
    randomLockChips: 'randomLockChips',
    randomLocksHint: 'randomLocksHint',
    randomPreview: 'randomPreview',
    randomPreviewLabel: 'randomPreviewLabel',
    randomPreviewText: 'randomPreviewText',
    randomShuffleBtn: 'randomShuffleBtn',
    randomFillBtn: 'randomFillBtn',
    randomGenerateBtn: 'randomGenerateBtn',
    randomModeHint: 'randomModeHint',
    randomError: 'randomError',
    randomDialogTitle: 'randomDialogTitle',
    randomDialogDesc: 'randomDialogDesc',
    briefInput: 'briefInput',
    briefCount: 'briefCount',
    extraDetails: 'extraDetails',
    extraInput: 'extraInput',
    extraState: 'extraState',
    refsPanel: 'refsPanel',
    refsContent: 'refsContent',
    lookPanel: 'lookPanel',
    aspectRow: 'aspectRow',
    durationBlock: 'durationBlock',
    durationLabel: 'durationLabel',
    durationRow: 'durationRow',
    styleSelect: 'styleSelect',
    lightingSelect: 'lightingSelect',
    cameraSelect: 'cameraSelect',
    cameraLabel: 'cameraLabel',
    languageSelect: 'languageSelect',
    languageNote: 'languageNote',
    generateBtn: 'generateBtn',
    generateLabel: 'generateLabel',
    generateKbd: 'generateKbd',
    generateModelName: 'generateModelName',
    ideaModelName: 'ideaModelName',
    emptyState: 'emptyState',
    emptyModelName: 'emptyModelName',
    emptyTargetName: 'emptyTargetName',
    emptyTargetName2: 'emptyTargetName2',
    skeletonChips: 'skeletonChips',
    genStatus: 'genStatus',
    genStatusText: 'genStatusText',
    genStatusSpinner: 'genStatusSpinner',
    outputBody: 'outputBody',
    resultArea: 'resultArea',
    outputTargetPill: 'outputTargetPill',
    resultTarget: 'resultTarget',
    resultCounts: 'resultCounts',
    undoBtn: 'undoBtn',
    promptOutput: 'promptOutput',
    streamOverlay: 'streamOverlay',
    streamTitle: 'streamTitle',
    streamSub: 'streamSub',
    negativeStage: 'negativeStage',
    negativeOutput: 'negativeOutput',
    promptCheck: 'promptCheck',
    promptCheckDetails: 'promptCheckDetails',
    promptCheckSummary: 'promptCheckSummary',
    promptCheckList: 'promptCheckList',
    translationStage: 'translationStage',
    translationBody: 'translationBody',
    translationStatus: 'translationStatus',
    translationOutput: 'translationOutput',
    translationNegativeWrap: 'translationNegativeWrap',
    translationNegativeOutput: 'translationNegativeOutput',
    copyTranslationBtn: 'copyTranslationBtn',
    translateBtn: 'translateBtn',
    translateBtnLabel: 'translateBtnLabel',
    translationToggleBtn: 'translationToggleBtn',
    copyTopBtn: 'copyTopBtn',
    copyNegBtn: 'copyNegBtn',
    outputActions: 'outputActions',
    copyBtn: 'copyBtn',
    copyLabel: 'copyLabel',
    favoriteBtn: 'favoriteBtn',
    favoriteLabel: 'favoriteLabel',
    downloadBtn: 'downloadBtn',
    clearResultBtn: 'clearResultBtn',
    outputUsage: 'outputUsage',
    refinePanel: 'refinePanel',
    refineQuick: 'refineQuick',
    refineForm: 'refineForm',
    refineInput: 'refineInput',
    refineBtn: 'refineBtn',
    libraryHeading: 'libraryHeading',
    libraryLead: 'libraryLead',
    libraryExportBtn: 'libraryExportBtn',
    libraryClearBtn: 'libraryClearBtn',
    historySearch: 'historySearch',
    historyFilters: 'historyFilters',
    historyList: 'historyList',
    templateFilters: 'templateFilters',
    templateGrid: 'templateGrid',
    settingsConnectionBadge: 'settingsConnectionBadge',
    settingsConnection: 'settingsConnection',
    ollamaUrlForm: 'ollamaUrlForm',
    ollamaUrlInput: 'ollamaUrlInput',
    ollamaCheckBtn: 'ollamaCheckBtn',
    settingsRefreshModels: 'settingsRefreshModels',
    settingsModels: 'settingsModels',
    modelMemoryStatus: 'modelMemoryStatus',
    topUnloadBtn: 'topUnloadBtn',
    topUnloadLabel: 'topUnloadLabel',
    installHint: 'installHint',
    installCommand: 'installCommand',
    copyInstallBtn: 'copyInstallBtn',
    temperatureRange: 'temperatureRange',
    temperatureValue: 'temperatureValue',
    contextSelect: 'contextSelect',
    thinkingToggle: 'thinkingToggle',
    addCustomBtn2: 'addCustomBtn2',
    customTargetList: 'customTargetList',
    themeOptions: 'themeOptions',
    dataStats: 'dataStats',
    exportHistoryBtn: 'exportHistoryBtn',
    importHistoryBtn: 'importHistoryBtn',
    importHistoryInput: 'importHistoryInput',
    clearAllHistoryBtn: 'clearAllHistoryBtn',
    infoOllamaBase: 'infoOllamaBase',
    infoModelName: 'infoModelName',
    refInput: 'refInput',
    toastStack: 'toastStack',
    targetDialog: 'targetDialog',
    closeTargetBtn: 'closeTargetBtn',
    targetSearch: 'targetSearch',
    targetFilters: 'targetFilters',
    targetList: 'targetList',
    targetAddCustomBtn: 'targetAddCustomBtn',
    customTargetDialog: 'customTargetDialog',
    customForm: 'customForm',
    customDialogTitle: 'customDialogTitle',
    customDialogModelName: 'customDialogModelName',
    customCloseBtn: 'customCloseBtn',
    customName: 'customName',
    customCategory: 'customCategory',
    customTagline: 'customTagline',
    customGuide: 'customGuide',
    customGuideModelName: 'customGuideModelName',
    customSupportsNegative: 'customSupportsNegative',
    customError: 'customError',
    customCancelBtn: 'customCancelBtn',
    customSubmitBtn: 'customSubmitBtn',
    confirmDialog: 'confirmDialog',
    confirmEyebrow: 'confirmEyebrow',
    confirmTitle: 'confirmTitle',
    confirmMessage: 'confirmMessage',
    confirmCancelBtn: 'confirmCancelBtn',
    confirmOkBtn: 'confirmOkBtn',
    helpDialog: 'helpDialog',
    helpIdeaModelName: 'helpIdeaModelName',
    helpRefsModelName: 'helpRefsModelName',
    helpFirstRunModelName: 'helpFirstRunModelName',
    helpTourBtn: 'helpTourBtn',
    closeHelpBtn: 'closeHelpBtn',
    helpDoneBtn: 'helpDoneBtn',
    tour: 'tour',
    tourSpotlight: 'tourSpotlight',
    tourCard: 'tourCard',
    tourProgress: 'tourProgress',
    tourProgressFill: 'tourProgressFill',
    tourEyebrow: 'tourEyebrow',
    tourTitle: 'tourTitle',
    tourText: 'tourText',
    tourTips: 'tourTips',
    tourPrevBtn: 'tourPrevBtn',
    tourNextBtn: 'tourNextBtn',
    tourSkipBtn: 'tourSkipBtn',
    tourCloseBtn: 'tourCloseBtn',
  };
  els = {};
  for (const [key, id] of Object.entries(ids)) {
    const node = document.getElementById(id);
    if (!node) console.warn(`[AllPrompt Studio] Не найден элемент #${id}`);
    els[key] = node;
  }
}

function showFatalError(message) {
  if (!els.mainContent) return;
  els.mainContent.innerHTML = `<div class="library-empty" style="margin-top:24px"><span class="library-empty-icon">${icon('info')}</span><h3>Не удалось запустить интерфейс</h3><p>${escapeHtml(message)}</p></div>`;
}

async function init() {
  cacheElements();
  applyTheme();
  bindEvents();
  if (els.generateBtn) els.generateBtn.disabled = true;

  try {
    const response = await fetch('/api/catalog', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Сервер вернул код ${response.status}.`);
    state.catalog = await response.json();
  } catch (error) {
    showFatalError(`Каталог моделей не загрузился. ${error?.message || 'Проверьте, что локальный сервер AllPrompt Studio запущен.'}`);
    return;
  }

  state.customTargets = state.customTargetsRaw
    .map((core) => {
      try {
        return buildClientCustomTarget(core);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  saveCustomTargets();

  applyDraftToState();
  state.view = viewFromHash();
  renderAll();
  setView(state.view, { skipHash: true });
  els.generateBtn.disabled = false;
  els.menuBtn.setAttribute('aria-expanded', 'false');
  void refreshOllama({ notify: false });
  if (!tutorialSeen()) {
    window.setTimeout(() => {
      maybeAutoStartTour();
    }, 600);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => void init(), { once: true });
} else {
  void init();
}
