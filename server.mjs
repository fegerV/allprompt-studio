#!/usr/bin/env node
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { getPublicCatalog } from './lib/catalog.mjs';
import { TEMPLATES } from './lib/templates.mjs';
import { prepareGeneration, buildOllamaChat, normalizeFinalOutput } from './lib/prompt-builder.mjs';
import { buildTranslationChat, parseTranslationOutput } from './lib/translation.mjs';

const APP_NAME = 'allprompt';
const APP_DISPLAY_NAME = 'AllPrompt Studio';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readAppVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
    return String(pkg.version || '0.0.0');
  } catch {
    return '0.0.0';
  }
}

const APP_VERSION = readAppVersion();
const PUBLIC_DIR = path.join(__dirname, 'public');
const DEFAULT_PORT = 8787;
const DEFAULT_OLLAMA = 'http://127.0.0.1:11434';
const MAX_BODY_BYTES = 30 * 1024 * 1024;
const CHAT_BODY_LIMIT = MAX_BODY_BYTES;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "connect-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

function httpError(message, status = 400, code = 'BAD_REQUEST') {
  return Object.assign(new Error(message), { status, code });
}

function normalizeBaseUrl(raw) {
  let value = String(raw ?? '').trim() || DEFAULT_OLLAMA;
  if (!/^https?:\/\//i.test(value)) {
    throw httpError('Адрес Ollama должен начинаться с http:// или https://. Например: http://127.0.0.1:11434');
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    throw httpError('Некорректный адрес Ollama. Пример: http://127.0.0.1:11434');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw httpError('Поддерживаются только http:// и https:// адреса.');
  if (url.username || url.password) throw httpError('Адрес Ollama не должен содержать логин и пароль.');
  const pathname = url.pathname.replace(/\/+$/, '');
  return `${url.origin}${pathname}`;
}

function joinApi(baseUrl, apiPath) {
  return `${baseUrl}/${apiPath.replace(/^\/+/, '')}`;
}

function jsonRequest(url, { method = 'GET', body = null, timeoutMs = 8000, signal = null, maxBytes = 6 * 1024 * 1024 } = {}) {
  return new Promise((resolve, reject) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      reject(httpError('Некорректный URL.'));
      return;
    }
    const lib = parsedUrl.protocol === 'https:' ? https : http;
    const payload = body === null ? null : Buffer.from(JSON.stringify(body), 'utf8');
    const headers = { Accept: 'application/json' };
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = payload.length;
    }
    const request = lib.request(parsedUrl, { method, headers }, (response) => {
      const chunks = [];
      let size = 0;
      response.on('data', (chunk) => {
        size += chunk.length;
        if (size > maxBytes) {
          request.destroy(new Error('response_too_large'));
          return;
        }
        chunks.push(chunk);
      });
      response.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let data = null;
        try {
          data = text ? JSON.parse(text) : {};
        } catch {
          data = null;
        }
        resolve({ status: response.statusCode || 0, text, data });
      });
      response.on('error', reject);
    });
    let timer = null;
    if (timeoutMs) {
      timer = setTimeout(() => request.destroy(new Error('timeout')), timeoutMs);
    }
    const clear = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
    request.on('close', clear);
    request.on('error', (error) => {
      clear();
      reject(error);
    });
    if (signal) {
      if (signal.aborted) request.destroy(new Error('aborted'));
      else signal.addEventListener('abort', () => request.destroy(new Error('aborted')), { once: true });
    }
    if (payload) request.write(payload);
    request.end();
  });
}

function openChatStream(url, body, signal) {
  return new Promise((resolve, reject) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      reject(httpError('Некорректный адрес Ollama.'));
      return;
    }
    const lib = parsedUrl.protocol === 'https:' ? https : http;
    const payload = Buffer.from(JSON.stringify(body), 'utf8');
    const request = lib.request(
      parsedUrl,
      {
        method: 'POST',
        headers: {
          Accept: 'application/x-ndjson',
          'Content-Type': 'application/json',
          'Content-Length': payload.length,
        },
      },
      (response) => resolve({ request, response }),
    );
    request.on('error', reject);
    signal.addEventListener('abort', () => request.destroy(new Error('aborted')), { once: true });
    request.end(payload);
  });
}

function nsToMs(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric / 1_000_000) : 0;
}

function compactOllamaError(text) {
  if (!text) return '';
  try {
    const parsed = JSON.parse(text);
    return String(parsed.error || parsed.message || text);
  } catch {
    return String(text);
  }
}

function friendlyOllamaError(status, text, model) {
  const detail = compactOllamaError(text).slice(0, 500);
  const lower = detail.toLowerCase();
  if (status === 404 || lower.includes('not found') || lower.includes('try pulling')) {
    return {
      status: 404,
      code: 'OLLAMA_MODEL_NOT_FOUND',
      message: `Модель «${model}» не найдена в Ollama. Установите её командой ollama pull ${model} или выберите установленную модель в настройках.`,
      detail,
    };
  }
  if (lower.includes('memory') || lower.includes('vram') || lower.includes('out of memory')) {
    return {
      status: 507,
      code: 'OLLAMA_MEMORY',
      message:
        'Ollama не смогла загрузить модель: не хватает памяти. Закройте другие GPU-приложения или уменьшите размер контекста в настройках AllPrompt Studio.',
      detail,
    };
  }
  if (lower.includes('context length') || lower.includes('context window') || lower.includes('exceeds')) {
    return {
      status: 400,
      code: 'OLLAMA_CONTEXT',
      message: 'Запрос не помещается в контекст модели. Увеличьте контекст в настройках или сократите описание и число референсов.',
      detail,
    };
  }
  return {
    status: 502,
    code: 'OLLAMA_ERROR',
    message: `Ollama вернула ошибку${status ? ` (${status})` : ''}: ${detail || 'неизвестная ошибка'}`,
    detail,
  };
}

function sendJson(res, status, payload) {
  if (res.writableEnded) return;
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendError(res, error) {
  const status = Number(error?.status) || 500;
  const code = error?.code || 'INTERNAL_ERROR';
  const message = error?.message || 'Внутренняя ошибка сервера.';
  sendJson(res, status, { error: { code, message, ...(error?.detail ? { detail: error.detail } : {}) } });
}

function readJsonBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > limit) {
        settled = true;
        reject(httpError('Слишком большой запрос. Уменьшите размер референсов.', 413, 'BODY_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text.trim()) {
        reject(httpError('Пустой запрос.'));
        return;
      }
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(httpError('Некорректный JSON в запросе.'));
      }
    });
    req.on('error', (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const host = req.headers.host;
    return parsed.host === host && ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(parsed.hostname);
  } catch {
    return false;
  }
}

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

async function serveStatic(req, res, pathname) {
  if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
    sendJson(res, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: 'Метод не поддерживается.' } });
    return;
  }
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    sendError(res, httpError('Некорректный путь.', 400));
    return;
  }
  if (relative === '/' || relative === '') relative = '/index.html';
  const normalized = path.normalize(relative).replace(/^([/\\])+/, '');
  const absolute = path.resolve(PUBLIC_DIR, normalized);
  if (!absolute.startsWith(PUBLIC_DIR + path.sep)) {
    sendError(res, httpError('Доступ запрещён.', 403));
    return;
  }
  let stat;
  try {
    stat = await fs.promises.stat(absolute);
  } catch {
    sendError(res, httpError('Файл не найден.', 404));
    return;
  }
  if (!stat.isFile()) {
    sendError(res, httpError('Файл не найден.', 404));
    return;
  }
  const type = MIME_TYPES[path.extname(absolute).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': type.startsWith('text/html') || type.includes('javascript') || type.includes('css') ? 'no-cache' : 'public, max-age=300',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(absolute).on('error', () => res.destroy()).pipe(res);
}

async function handleOllamaModels(req, res, url) {
  let baseUrl;
  try {
    baseUrl = normalizeBaseUrl(url.searchParams.get('base'));
  } catch (error) {
    sendJson(res, 200, { ok: false, code: 'INVALID_URL', error: error.message, baseUrl: String(url.searchParams.get('base') || '') });
    return;
  }
  const signal = AbortSignal.timeout(9000);
  try {
    const [tags, version, ps] = await Promise.all([
      jsonRequest(joinApi(baseUrl, '/api/tags'), { timeoutMs: 8000, signal }),
      jsonRequest(joinApi(baseUrl, '/api/version'), { timeoutMs: 8000, signal }).catch(() => null),
      jsonRequest(joinApi(baseUrl, '/api/ps'), { timeoutMs: 8000, signal }).catch(() => null),
    ]);
    if (tags.status < 200 || tags.status >= 300 || !tags.data) {
      const detail = compactOllamaError(tags.text);
      sendJson(res, 200, {
        ok: false,
        code: 'OLLAMA_HTTP',
        baseUrl,
        error: `Ollama ответила кодом ${tags.status}. ${detail}`.trim(),
      });
      return;
    }
    const rawModels = Array.isArray(tags.data.models) ? tags.data.models : [];
    const models = rawModels
      .map((item) => ({
        name: String(item.name || item.model || ''),
        size: Number(item.size) || 0,
        modifiedAt: item.modified_at || '',
        details: {
          family: item.details?.family || '',
          parameterSize: item.details?.parameter_size || '',
          quantization: item.details?.quantization_level || '',
        },
      }))
      .filter((item) => item.name);
    const loadedSupported = Boolean(ps && ps.status >= 200 && ps.status < 300 && ps.data);
    const loaded = loadedSupported && Array.isArray(ps.data.models)
      ? ps.data.models
          .map((item) => ({
            name: String(item.name || item.model || ''),
            size: Number(item.size) || 0,
            sizeVram: Number(item.size_vram) || 0,
            expiresAt: item.expires_at || '',
          }))
          .filter((item) => item.name)
      : [];
    sendJson(res, 200, {
      ok: true,
      baseUrl,
      version: version?.data?.version || '',
      models,
      loaded,
      loadedSupported,
    });
  } catch (error) {
    const timedOut = error?.message === 'timeout' || error?.name === 'TimeoutError' || error?.name === 'AbortError';
    sendJson(res, 200, {
      ok: false,
      code: timedOut ? 'OLLAMA_TIMEOUT' : 'OLLAMA_UNREACHABLE',
      baseUrl,
      error: timedOut
        ? `Ollama не ответила вовремя по адресу ${baseUrl}.`
        : `Не удалось подключиться к Ollama по адресу ${baseUrl}. Проверьте, что Ollama запущена, и повторите попытку.`,
    });
  }
}

async function handleTranslate(req, res) {
  if (!isSameOrigin(req)) {
    sendError(res, httpError('Запрос отклонён: недопустимый источник.', 403, 'ORIGIN_DENIED'));
    return;
  }
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendError(res, httpError('Ожидается Content-Type: application/json.', 415, 'UNSUPPORTED_MEDIA_TYPE'));
    return;
  }
  let payload;
  try {
    payload = await readJsonBody(req, 2 * 1024 * 1024);
  } catch (error) {
    sendError(res, error);
    return;
  }
  let baseUrl;
  let chatBody;
  let hasNegative = false;
  try {
    baseUrl = normalizeBaseUrl(payload.baseUrl);
    const negative = String(payload.negative ?? '').trim().slice(0, 20000);
    hasNegative = Boolean(negative);
    const requestedCtx = Number(payload.options?.numCtx);
    const numCtx = [4096, 8192, 12288, 16384, 32768].includes(requestedCtx) ? requestedCtx : 8192;
    chatBody = buildTranslationChat({
      prompt: payload.prompt,
      negative,
      targetName: String(payload.targetName ?? '').trim().slice(0, 120),
      taskLabel: String(payload.taskLabel ?? '').trim().slice(0, 120),
      model: payload.model,
      numCtx,
    });
  } catch (error) {
    sendError(res, error);
    return;
  }

  const abort = new AbortController();
  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      abort.abort();
    }
  });

  try {
    const response = await jsonRequest(joinApi(baseUrl, '/api/chat'), {
      method: 'POST',
      body: chatBody,
      timeoutMs: 300000,
      signal: abort.signal,
      maxBytes: 8 * 1024 * 1024,
    });
    if (clientClosed || abort.signal.aborted) return;
    if (response.status < 200 || response.status >= 300) {
      const friendly = friendlyOllamaError(response.status, response.text, chatBody.model);
      sendError(res, Object.assign(httpError(friendly.message, friendly.status, friendly.code), { detail: friendly.detail }));
      return;
    }
    if (response.data?.error) {
      const friendly = friendlyOllamaError(200, JSON.stringify({ error: response.data.error }), chatBody.model);
      sendError(res, Object.assign(httpError(friendly.message, friendly.status, friendly.code), { detail: friendly.detail }));
      return;
    }
    const content = String(response.data?.message?.content ?? response.data?.response ?? '');
    const translation = parseTranslationOutput(content, { hasNegative });
    if (!translation.prompt) {
      sendError(res, httpError('Ollama вернула пустой перевод. Попробуйте ещё раз.', 502, 'TRANSLATION_EMPTY'));
      return;
    }
    sendJson(res, 200, { ok: true, prompt: translation.prompt, negative: translation.negative });
  } catch (error) {
    if (clientClosed || abort.signal.aborted) return;
    const timedOut = error?.message === 'timeout';
    sendError(
      res,
      httpError(
        timedOut
          ? 'Перевод не успел завершиться. Попробуйте ещё раз.'
          : `Не удалось подключиться к Ollama по адресу ${baseUrl}. Проверьте, что она запущена, и повторите попытку.`,
        timedOut ? 504 : 502,
        timedOut ? 'OLLAMA_TIMEOUT' : 'OLLAMA_UNREACHABLE',
      ),
    );
  }
}

async function handleOllamaUnload(req, res) {
  if (!isSameOrigin(req)) {
    sendError(res, httpError('Запрос отклонён: недопустимый источник.', 403, 'ORIGIN_DENIED'));
    return;
  }
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendError(res, httpError('Ожидается Content-Type: application/json.', 415, 'UNSUPPORTED_MEDIA_TYPE'));
    return;
  }
  let baseUrl;
  let model;
  try {
    const payload = await readJsonBody(req, 64 * 1024);
    baseUrl = normalizeBaseUrl(payload.baseUrl);
    model = String(payload.model ?? '').trim();
    if (!model) throw httpError('Не выбрана модель Ollama.', 400, 'MODEL_EMPTY');
  } catch (error) {
    sendError(res, error);
    return;
  }

  const abort = new AbortController();
  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      abort.abort();
    }
  });

  try {
    const response = await jsonRequest(joinApi(baseUrl, '/api/generate'), {
      method: 'POST',
      body: { model, keep_alive: 0, stream: false },
      timeoutMs: 60000,
      signal: abort.signal,
      maxBytes: 2 * 1024 * 1024,
    });
    if (clientClosed || abort.signal.aborted) return;
    if (response.status < 200 || response.status >= 300) {
      const friendly = friendlyOllamaError(response.status, response.text, model);
      sendError(res, Object.assign(httpError(friendly.message, friendly.status, friendly.code), { detail: friendly.detail }));
      return;
    }
    if (response.data?.error) {
      const friendly = friendlyOllamaError(200, JSON.stringify({ error: response.data.error }), model);
      sendError(res, Object.assign(httpError(friendly.message, friendly.status, friendly.code), { detail: friendly.detail }));
      return;
    }
    sendJson(res, 200, { ok: true, model, unloaded: true });
  } catch (error) {
    if (clientClosed || abort.signal.aborted) return;
    const timedOut = error?.message === 'timeout';
    sendError(
      res,
      httpError(
        timedOut
          ? 'Ollama не ответила вовремя при выгрузке модели. Попробуйте ещё раз.'
          : `Не удалось подключиться к Ollama по адресу ${baseUrl}. Проверьте, что она запущена, и повторите попытку.`,
        timedOut ? 504 : 502,
        timedOut ? 'OLLAMA_TIMEOUT' : 'OLLAMA_UNREACHABLE',
      ),
    );
  }
}

async function handleGenerate(req, res) {
  if (!isSameOrigin(req)) {
    sendError(res, httpError('Запрос отклонён: недопустимый источник.', 403, 'ORIGIN_DENIED'));
    return;
  }
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendError(res, httpError('Ожидается Content-Type: application/json.', 415, 'UNSUPPORTED_MEDIA_TYPE'));
    return;
  }
  let payload;
  try {
    payload = await readJsonBody(req, CHAT_BODY_LIMIT);
  } catch (error) {
    sendError(res, error);
    return;
  }
  let baseUrl;
  let prepared;
  let chatBody;
  try {
    baseUrl = normalizeBaseUrl(payload.baseUrl);
    prepared = prepareGeneration(payload);
    chatBody = buildOllamaChat(prepared);
  } catch (error) {
    sendError(res, error);
    return;
  }

  const model = chatBody.model;
  const abort = new AbortController();
  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      abort.abort();
    }
  });

  let upstream;
  try {
    upstream = await openChatStream(joinApi(baseUrl, '/api/chat'), chatBody, abort.signal);
  } catch (error) {
    if (clientClosed || abort.signal.aborted) return;
    const timedOut = error?.message === 'timeout';
    sendError(
      res,
      httpError(
        timedOut
          ? 'Ollama не ответила вовремя. Попробуйте ещё раз.'
          : `Не удалось подключиться к Ollama по адресу ${baseUrl}. Проверьте, что она запущена, и повторите попытку.`,
        timedOut ? 504 : 502,
        timedOut ? 'OLLAMA_TIMEOUT' : 'OLLAMA_UNREACHABLE',
      ),
    );
    return;
  }

  if ((upstream.response.statusCode || 0) < 200 || (upstream.response.statusCode || 0) >= 300) {
    const chunks = [];
    for await (const chunk of upstream.response) chunks.push(chunk);
    if (clientClosed) return;
    const text = Buffer.concat(chunks).toString('utf8');
    const friendly = friendlyOllamaError(upstream.response.statusCode || 0, text, model);
    sendError(res, Object.assign(httpError(friendly.message, friendly.status, friendly.code), { detail: friendly.detail }));
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, no-transform',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();

  const writeEvent = (event) => {
    if (clientClosed || res.writableEnded || res.destroyed) return;
    try {
      res.write(`${JSON.stringify(event)}\n`);
    } catch {
      /* клиент уже отключился */
    }
  };

  writeEvent({ type: 'start', targetName: prepared.meta.targetName, model });

  const decoder = new TextDecoder();
  let buffer = '';
  let finalSent = false;
  let thinkingAnnounced = false;
  let streamError = null;
  let rawContent = '';

  const processLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed || finalSent) return;
    let event;
    try {
      event = JSON.parse(trimmed);
    } catch {
      return;
    }
    if (event.error) {
      const friendly = friendlyOllamaError(200, JSON.stringify({ error: event.error }), model);
      streamError = friendly;
      writeEvent({ type: 'error', code: friendly.code, message: friendly.message });
      finalSent = true;
      return;
    }
    const thinking = event.message?.thinking;
    const content = event.message?.content;
    if (thinking && !thinkingAnnounced) {
      thinkingAnnounced = true;
      writeEvent({ type: 'thinking' });
    }
    if (typeof content === 'string' && content.length > 0) {
      rawContent += content;
      writeEvent({ type: 'delta', delta: content });
    }
    if (event.done) {
      writeEvent({
        type: 'final',
        text: normalizeFinalOutput(prepared.target, prepared.task, rawContent, prepared.meta),
      });
      writeEvent({
        type: 'done',
        stats: {
          totalMs: nsToMs(event.total_duration),
          loadMs: nsToMs(event.load_duration),
          promptEvalMs: nsToMs(event.prompt_eval_duration),
          promptEvalCount: Number(event.prompt_eval_count) || 0,
          evalMs: nsToMs(event.eval_duration),
          evalCount: Number(event.eval_count) || 0,
          doneReason: event.done_reason || '',
        },
      });
      finalSent = true;
    }
  };

  try {
    for await (const chunk of upstream.response) {
      if (clientClosed) break;
      buffer += decoder.decode(chunk, { stream: true });
      let newlineIndex;
      while ((newlineIndex = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);
        processLine(line);
        if (finalSent) break;
      }
      if (finalSent) break;
    }
    buffer += decoder.decode();
    if (buffer.trim() && !finalSent) processLine(buffer);
    if (!finalSent && !clientClosed && !streamError) {
      writeEvent({
        type: 'final',
        text: normalizeFinalOutput(prepared.target, prepared.task, rawContent, prepared.meta),
      });
      writeEvent({ type: 'done', stats: null, incomplete: true });
    }
  } catch (error) {
    if (!clientClosed && !abort.signal.aborted && !finalSent) {
      writeEvent({
        type: 'error',
        code: 'STREAM_INTERRUPTED',
        message: 'Соединение с Ollama прервалось. Попробуйте повторить генерацию.',
      });
    }
  } finally {
    if (!upstream.response.destroyed) upstream.response.destroy();
    if (!upstream.request.destroyed) upstream.request.destroy();
    if (!res.writableEnded) res.end();
  }
}

async function handleApi(req, res, url, pathname) {
  if (pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, app: APP_NAME, name: APP_DISPLAY_NAME, version: APP_VERSION });
    return true;
  }
  if (pathname === '/api/catalog' && req.method === 'GET') {
    sendJson(res, 200, { ...getPublicCatalog(TEMPLATES), appName: APP_DISPLAY_NAME, version: APP_VERSION });
    return true;
  }
  if (pathname === '/api/ollama/models' && req.method === 'GET') {
    await handleOllamaModels(req, res, url);
    return true;
  }
  if (pathname === '/api/generate' && req.method === 'POST') {
    await handleGenerate(req, res);
    return true;
  }
  if (pathname === '/api/translate' && req.method === 'POST') {
    await handleTranslate(req, res);
    return true;
  }
  if (pathname === '/api/ollama/unload' && req.method === 'POST') {
    await handleOllamaUnload(req, res);
    return true;
  }
  if (pathname.startsWith('/api/')) {
    sendError(res, httpError('API-метод не найден.', 404, 'NOT_FOUND'));
    return true;
  }
  return false;
}

const server = http.createServer(async (req, res) => {
  applySecurityHeaders(res);
  let url;
  try {
    url = new URL(req.url || '/', 'http://127.0.0.1');
  } catch {
    sendError(res, httpError('Некорректный запрос.', 400));
    return;
  }
  try {
    if (await handleApi(req, res, url, url.pathname)) return;
    if (req.method === 'GET' || req.method === 'HEAD') {
      await serveStatic(req, res, url.pathname);
      return;
    }
    sendError(res, httpError('Метод не поддерживается.', 405, 'METHOD_NOT_ALLOWED'));
  } catch (error) {
    console.error('[AllPrompt Studio] Ошибка запроса:', error?.message || error);
    if (!res.headersSent) sendError(res, httpError('Внутренняя ошибка сервера.', 500, 'INTERNAL_ERROR'));
    else if (!res.writableEnded) res.end();
  }
});

function parseArgs(argv) {
  const args = { port: null, open: true, forceNew: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i];
    if (item === '--no-open') args.open = false;
    else if (item === '--new') args.forceNew = true;
    else if (item === '--help' || item === '-h') args.help = true;
    else if (item === '--port') {
      const value = Number(argv[i + 1]);
      if (!Number.isInteger(value) || value < 0 || value > 65535) throw new Error('Порт должен быть целым числом от 0 до 65535.');
      args.port = value;
      i += 1;
    } else if (item.startsWith('--port=')) {
      const value = Number(item.slice('--port='.length));
      if (!Number.isInteger(value) || value < 0 || value > 65535) throw new Error('Порт должен быть целым числом от 0 до 65535.');
      args.port = value;
    } else if (item === '--version') {
      console.log(APP_VERSION);
      process.exit(0);
    } else {
      throw new Error(`Неизвестный аргумент: ${item}. Используйте --help.`);
    }
  }
  return args;
}

function printHelp() {
  console.log(`${APP_DISPLAY_NAME} ${APP_VERSION} — локальная студия промптов.

Использование:
  node server.mjs [--port 8787] [--no-open] [--new]

  --port N     предпочитаемый порт (если занят, берётся следующий свободный)
  --no-open    не открывать браузер автоматически
  --new        запустить новый экземпляр, даже если AllPrompt Studio уже открыт
  --help       эта справка`);
}

function getPortFromArgs(args) {
  if (args.port !== null) return args.port;
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort >= 0 && envPort <= 65535) return envPort;
  return DEFAULT_PORT;
}

async function findExistingInstance(port) {
  if (!Number.isInteger(port) || port <= 0) return null;
  try {
    const response = await jsonRequest(`http://127.0.0.1:${port}/api/health`, { timeoutMs: 1200 });
    if (response.status === 200 && response.data?.app === APP_NAME) {
      return `http://127.0.0.1:${port}/`;
    }
  } catch {
    /* порт свободен или занят другим приложением */
  }
  return null;
}

function listen(serverInstance, port) {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      serverInstance.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      serverInstance.off('error', onError);
      resolve(serverInstance.address().port);
    };
    serverInstance.once('error', onError);
    serverInstance.once('listening', onListening);
    serverInstance.listen(port, '127.0.0.1');
  });
}

async function listenWithFallback(serverInstance, preferred) {
  if (preferred === 0) return listen(serverInstance, 0);
  let lastError = null;
  for (let offset = 0; offset < 20; offset += 1) {
    try {
      return await listen(serverInstance, preferred + offset);
    } catch (error) {
      lastError = error;
      if (error.code !== 'EADDRINUSE') throw error;
    }
  }
  throw lastError || new Error('Не удалось найти свободный порт.');
}

function openBrowser(url) {
  try {
    let child;
    if (process.platform === 'win32') {
      child = spawn('cmd.exe', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true });
    } else if (process.platform === 'darwin') {
      child = spawn('open', [url], { detached: true, stdio: 'ignore' });
    } else {
      child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
    }
    child.on('error', () => {});
    child.unref();
  } catch {
    /* браузер можно открыть вручную */
  }
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
    return;
  }
  if (args.help) {
    printHelp();
    return;
  }
  const preferred = getPortFromArgs(args);
  if (!args.forceNew && preferred !== 0) {
    const existing = await findExistingInstance(preferred);
    if (existing) {
      console.log(`${APP_DISPLAY_NAME} уже запущен: ${existing}`);
      if (args.open) openBrowser(existing);
      return;
    }
  }

  let port;
  try {
    port = await listenWithFallback(server, preferred);
  } catch (error) {
    console.error(`Не удалось запустить локальный сервер: ${error.message}`);
    process.exit(1);
    return;
  }
  const url = `http://127.0.0.1:${port}/`;
  console.log('');
  console.log(`  ${APP_DISPLAY_NAME} ${APP_VERSION}`);
  console.log('  ─────────────────────────────────────────');
  console.log(`  Приложение:  ${url}`);
  console.log('  Ollama:      http://127.0.0.1:11434 (по умолчанию)');
  console.log('  Остановка:   Ctrl+C в этом окне');
  console.log('');
  if (!args.open) return;
  setTimeout(() => openBrowser(url), 450);
}

const shutdown = () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error('Критическая ошибка запуска:', error);
    process.exit(1);
  });
}

export { server };
