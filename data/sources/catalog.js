import { directoryBoard, directoryUrl, identify } from './boards.js';
import { request } from './providers.js';
import { CACHE_REFRESH_MS } from '../../logic/refreshPolicy.js';

const RATE_LIMIT = 60 * 60 * 1000;

export async function loadDirectory(type, fallback, storage, signal, now, read = request) {
  const key = 'directory-' + type;
  let cached;
  try { cached = await storage.readCache(key); } catch { /* Bundled directory is still available. */ }
  if (cached && Array.isArray(cached.ids) && now - cached.at < CACHE_REFRESH_MS) return cached;
  try {
    const data = await read(directoryUrl(type), { signal, timeout: 6500 });
    if (!Array.isArray(data)) throw new Error('Unrecognised directory');
    const ids = [...new Set(data.filter(id => directoryBoard(type, id)))];
    if (!ids.length) throw new Error('Empty directory');
    const snapshot = { ids, at: now };
    try { await storage.writeCache(key, snapshot); } catch { return { ...snapshot, unsaved: true }; }
    return snapshot;
  } catch {
    return { ids: Array.isArray(cached?.ids) ? cached.ids : fallback || [], stale: true };
  }
}

export function chooseBoards(ids, type, start, count, taken, recent, now) {
  const boards = [];
  let checked = 0;
  while (checked < ids.length && boards.length < count) {
    const token = ids[(start + checked++) % ids.length];
    const board = identify(directoryBoard(type, token));
    if (!board || taken.has(board.key) || now - (recent[board.key] || 0) < RATE_LIMIT) continue;
    taken.add(board.key);
    boards.push(board);
  }
  return { boards, cursor: ids.length ? (start + checked) % ids.length : start };
}

export function discoveredLinks(jobs, known) {
  const links = new Map();
  for (const job of jobs) {
    for (const url of [job.sourceUrl, job.applyUrl]) {
      const match = identify(url, job.company);
      if (!match || known.has(match.key)) continue;
      // Persist only the host and board path. Never save a tracking query as a board.
      links.set(match.key, [job.company, url.split(/[?#]/)[0]]);
    }
  }
  return [...links.values()];
}
