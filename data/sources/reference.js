import { providers } from './career-ops/index.js';
import { parseRetryAfterMs } from './career-ops/_http.js';
import { URL } from './url.js';
import { canonical, normalise } from '../../logic/search.js';

export { providers };
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_REQUESTS = 14;

export function publicEndpoint(value) {
  try {
    const url = new URL(value);
    const host = url.hostname;
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(host) && !/^\d+(?:\.\d+)+$/.test(host)
      && !/\.(?:localhost|local|internal|lan|test|invalid)$/i.test(host);
  } catch {
    return false;
  }
}

export function detectReference(entry) {
  if (entry.provider) return Object.prototype.hasOwnProperty.call(providers, entry.provider) ? entry.provider : '';
  for (const [id, provider] of Object.entries(providers)) {
    try {
      if (provider.detect?.(entry)) return id;
    } catch {
      // A detector only owns a subset of the URL shapes.
    }
  }
  return '';
}

export function referenceSource(entry, label = entry?.name) {
  if (!entry?.name || [entry.careers_url, entry.api, entry.url, entry.feed_url]
    .some(url => url && !publicEndpoint(url))) return null;
  const type = detectReference(entry);
  if (!type) return null;
  const address = entry.careers_url || entry.api || entry.url || '';
  const identity = address ? address.replace(/\/$/, '') : entry.channel || entry.name;
  return { type, key: 'career-ops:' + type + ':' + identity, label, company: entry.name,
    url: address, entry: { ...entry, provider: type } };
}

function aborted(message) {
  const error = new Error(message);
  error.name = 'AbortError';
  return error;
}

function wait(ms, signal) {
  signal?.throwIfAborted?.();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('Stopped'));
    const abort = () => {
      clearTimeout(timer);
      reject(new Error('Stopped'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', abort, { once: true });
  });
}

export function createTransport(signal, send = globalThis.fetch) {
  let requests = 0;
  const deadline = Date.now() + 30000;
  async function fetchResponse(url, options = {}) {
    if (signal?.aborted) throw new Error('Stopped');
    if (!publicEndpoint(url)) throw new Error('Invalid public HTTPS endpoint');
    if (Date.now() >= deadline) throw aborted('Source deadline reached');
    if (++requests > MAX_REQUESTS) throw aborted('Request limit reached for this refresh');
    const controller = new AbortController();
    const stop = () => controller.abort();
    const timer = setTimeout(stop, Math.min(options.timeoutMs || 12000, 15000, deadline - Date.now()));
    signal?.addEventListener('abort', stop, { once: true });
    try {
      const headers = { ...options.headers };
      for (const key of Object.keys(headers)) {
        if (/^(user-agent|accept-encoding|host)$/i.test(key)) delete headers[key];
      }
      const response = await send(url, {
        method: options.method || (options.body != null ? 'POST' : 'GET'),
        headers, body: options.body, signal: controller.signal, redirect: options.redirect || 'error',
      });
      if (response.type === 'opaqueredirect' || response.redirected && options.redirect !== 'follow') {
        const error = new Error('Unexpected redirect');
        error.code = 'REDIRECT';
        throw error;
      }
      if (response.url && !publicEndpoint(response.url)) throw new Error('Invalid response origin');
      if (!response.ok && !(options.redirect === 'manual' && response.status >= 300 && response.status < 400)) {
        const error = new Error('HTTP ' + response.status);
        error.status = response.status;
        error.retryAfterMs = parseRetryAfterMs(response.headers?.get('retry-after'));
        throw error;
      }
      if (Number(response.headers?.get('content-length')) > MAX_BYTES) throw new Error('Response exceeds app limit');
      const text = await response.text();
      if (text.length > MAX_BYTES) throw new Error('Response exceeds app limit');
      return { status: response.status, ok: response.ok, headers: response.headers,
        url: response.url, text: async () => text, json: async () => JSON.parse(text) };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
    }
  }
  async function fetchBody(url, options) {
    const response = await fetchResponse(url, options);
    if (!response.ok) {
      const error = new Error('HTTP ' + response.status);
      error.status = response.status;
      error.location = response.headers?.get('location');
      throw error;
    }
    return response;
  }
  return {
    signal,
    fetchResponse,
    fetchText: async (url, options) => (await fetchBody(url, options)).text(),
    fetchJson: async (url, options) => (await fetchBody(url, options)).json(),
    sleep: async ms => {
      const remaining = deadline - Date.now();
      if (ms >= remaining) throw aborted('Source deadline reached during retry');
      await wait(ms, signal);
    },
    maxPages: 3,
    includeUndated: true,
    normalizePostingUrl: canonical,
  };
}

const keywordsFor = preferences => {
  const terms = [preferences?.query, ...(preferences?.tags || [])].filter(term => term?.trim() && !term.startsWith('-'));
  return Array.from(new Set(terms)).slice(0, 2);
};

function configure(entry, preferences) {
  const keywords = keywordsFor(preferences);
  if (!keywords.length) return entry;
  const { provider } = entry;
  if (['arbeitsagentur', 'vdab', 'gupy', 'jobbankca', 'mycareersfuture', 'platsbanken'].includes(provider)) {
    return { ...entry, [provider]: { ...entry[provider], keywords } };
  }
  if (provider === 'wttj') return { ...entry, wttj: { ...entry.wttj, queries: keywords } };
  if (['builtin', 'occ'].includes(provider)) return { ...entry, queries: keywords };
  return entry;
}

export async function fetchReferenceJobs(source, signal, now, preferences, transport = createTransport(signal)) {
  const entry = configure(source.entry, preferences);
  const rows = await providers[entry.provider].fetch(entry, transport);
  if (!Array.isArray(rows)) throw new Error('Unexpected provider response');
  const jobs = rows.map(row => normalise(source, {
    title: row.title, url: row.url, applyUrl: row.applyUrl, id: row.externalId ?? row.listingIdentity?.posting_id,
    company: row.company, location: row.location, description: row.description, date: row.postedAt,
    arrangement: row.workplaceType, schedule: row.employmentType,
  }, now)).filter(Boolean);
  if (rows.length && !jobs.length) throw new Error('Invalid job records');
  // These scans can be paginated or search-limited. They cannot remove cached jobs.
  return { jobs, complete: false };
}
