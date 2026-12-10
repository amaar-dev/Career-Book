// Keep title matching independent of the network. Changing a tag never starts a scan.
const fold = value => String(value ?? '').normalize('NFKC').toLowerCase()
  .replace(/[‐‑‒–—_/,:()\[\]{}-]+/g, ' ').replace(/\s+/g, ' ').trim();

export function titleMatches(title, term) {
  const text = fold(title);
  const word = fold(term);
  if (!word) return true;
  if (word === 'machine learning' || word === 'ml') {
    return text.includes('machine learning') || /\bml\b/.test(text);
  }
  if (word.length < 3) return text.split(/[^a-z0-9+#]+/).includes(word);
  return text.includes(word);
}

export function filterJobs(jobs, { tags = [], query = '', all = false, onlyNew = false, days = 0 } = {}, now = Date.now()) {
  const include = tags.filter(tag => !tag.startsWith('-'));
  const exclude = tags.filter(tag => tag.startsWith('-')).map(tag => tag.slice(1));
  return jobs.filter(job => {
    if (job.expiresAt && job.expiresAt <= now) return false;
    if (days && (!job.publishedAt || job.publishedAt < now - days * 86400000 || job.publishedAt > now)) return false;
    if (onlyNew && !job.isNew) return false;
    if (!titleMatches(job.title, query) || exclude.some(tag => titleMatches(job.title, tag))) return false;
    const matches = tag => titleMatches(job.title, tag);
    return !include.length || (all ? include.every(matches) : include.some(matches));
  });
}

export function publicLink(value) {
  const url = typeof value === 'string' ? value.trim() : '';
  return /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#][^\s\\]*)?$/i.test(url) ? url : '';
}

export function canonical(url) {
  // Preserve real query identifiers such as ?jobId=42.
  const [path, query = ''] = url.split('#')[0].split('?');
  const params = query.split('&').filter(p => p && !/^(utm_\w+|gh_src|lever-source|ref|source)=/i.test(p)).sort();
  return path.replace(/\/$/, '').replace(/^https:\/\/[^/]+/i, host => host.toLowerCase())
    + (params.length ? '?' + params.join('&') : '');
}

export function cleanText(raw) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', ndash: '–', mdash: '—' };
  return String(raw ?? '').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code) => {
    if (code[0] !== '#') return entities[code] ?? entity;
    const n = code[1] === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
  }).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function normalise(source, row, at) {
  const title = cleanText(row.title);
  const sourceUrl = publicLink(row.url);
  if (!title || !sourceUrl) return null;
  const sourceJobId = String(row.id ?? '').trim();
  const date = typeof row.date === 'number' ? row.date * (row.date < 1e11 ? 1000 : 1) : Date.parse(row.date);
  return {
    id: sourceJobId ? source.key + ':' + sourceJobId : canonical(sourceUrl),
    sourceId: source.key, sourceJobId, source: source.label, sourceUrl,
    applyUrl: publicLink(row.applyUrl), title, company: cleanText(row.company || source.company) || 'Employer unspecified',
    location: cleanText(row.location), arrangement: cleanText(row.arrangement), schedule: cleanText(row.schedule),
    description: cleanText(row.description).slice(0, 2400), fetchedAt: at,
    publishedAt: Number.isFinite(date) ? date : null,
    ...(Number.isFinite(row.expiresAt) ? { expiresAt: row.expiresAt } : {}),
  };
}

export const CACHE_LIMIT = 1500;
const HISTORY_LIMIT = 6000;
const MAX_AGE = 30 * 86400000;
const keysOf = job => [job.id, canonical(job.sourceUrl)];

// Within a scan, protect the original first-seen time even if a second feed repeats the job.
export function createIndex(cache, now) {
  const records = new Map();
  const byUrl = new Map();
  const history = new Map(cache.history || []);
  const previous = new Set(history.keys());
  for (const old of cache.jobs || []) for (const key of keysOf(old)) previous.add(key);
  function remove(job) {
    records.delete(job.id);
    byUrl.delete(canonical(job.sourceUrl));
  }
  function put(job) {
    const url = canonical(job.sourceUrl);
    const sameId = records.get(job.id);
    const sameLink = byUrl.get(url);
    const old = sameId || sameLink;
    const firstSeen = old?.firstSeen || history.get(job.id) || history.get(url) || now;
    if (sameId) remove(sameId);
    if (sameLink) remove(sameLink);
    const record = { ...job, firstSeen, isNew: old?.isNew ?? (!previous.has(job.id) && !previous.has(url)) };
    if (old && !record.description) record.description = old.description;
    records.set(record.id, record);
    byUrl.set(url, record);
    for (const key of keysOf(record)) {
      history.delete(key);
      history.set(key, firstSeen);
    }
  }
  for (const job of cache.jobs || []) {
    if (job.fetchedAt >= now - MAX_AGE && (!job.expiresAt || job.expiresAt > now)) put({ ...job, isNew: false });
  }
  return {
    merge(source, jobs, complete) {
      // Only a complete, valid employer response can retire that board's missing jobs.
      const ids = new Set(jobs.map(job => job.id));
      if (complete) {
        for (const job of records.values()) {
          if (job.sourceId === source.key && !ids.has(job.id)) remove(job);
        }
      }
      for (const job of jobs) put(job);
    },
    snapshot(preferences) {
      const rows = Array.from(records.values());
      const preferred = new Set(filterJobs(rows, { ...preferences, onlyNew: false }, now));
      const score = job => (preferred.has(job) ? 2 : 0) + (job.isNew ? 1 : 0);
      rows.sort((a,b) => score(b) - score(a) || (b.publishedAt || b.fetchedAt) - (a.publishedAt || a.fetchedAt));
      return { jobs: rows.slice(0, CACHE_LIMIT), history: Array.from(history).slice(-HISTORY_LIMIT) };
    },
  };
}

export function postingDate(value) {
  if (!value) return 'Date unavailable';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const workplacePattern = /\b(remote|emote|hybrid|on[\s-]?site|in[\s-]?office)\b/i;
const locationSeparators = /\s*[,;|·•\n]\s*|\s+[/–—]\s+/;
const noLocation = /^(?:[-–—]+|n\/?a|unspecified|unknown|location unspecified|\d+ (?:locations|offices))$/i;

function workplace(value) {
  const type = workplacePattern.exec(value)?.[0].toLowerCase();
  if (!type) return '';
  if (type === 'remote' || type === 'emote') return 'Remote';
  if (type === 'hybrid') return 'Hybrid';
  return 'On-site';
}

export function place(job) {
  const rawLocation = job.location?.trim() || '';
  const arrangement = workplace(job.arrangement?.trim() || '') || workplace(rawLocation);
  // Boards can send an entire list of eligible cities or regions. Use the
  // first area for display and keep the source location on the job record.
  const area = rawLocation.split(locationSeparators)
    .map(part => part.replace(workplacePattern, '')
      .replace(/^[\s:()[\]–—-]+|[\s:()[\]–—-]+$/g, '')
      .replace(/^(?:within|in|only)\s+/i, '')
      .trim())
    .find(part => part && !noLocation.test(part));
  return [arrangement, area].filter(Boolean).join(' · ') || 'Location unspecified';
}

export function samePosting(a, b) {
  return a.id === b.id || Boolean(a.sourceUrl && b.sourceUrl && canonical(a.sourceUrl) === canonical(b.sourceUrl));
}

export function toggleSaved(saved, job, now = Date.now()) {
  if (saved.some(item => samePosting(item, job))) return saved.filter(item => !samePosting(item, job));
  return [{ ...job, isNew: false, savedAt: now, notes: '' }, ...saved];
}

// Bound the web cache separately from saved snapshots. Keep title, URL and dates intact.
export function compact(cache) {
  const jobs = cache.jobs.map(job => ({ ...job, description: job.description?.slice(0, 380) || '' }));
  return { ...cache, jobs, history: cache.history.slice(-4000) };
}
