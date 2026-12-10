import { createIndex } from './search.js';
import { feeds, identify, platforms } from '../data/sources/boards.js';
import { chooseBoards, discoveredLinks, loadDirectory } from '../data/sources/catalog.js';
import { referenceSource, fetchReferenceJobs } from '../data/sources/reference.js';
import { fetchJobs } from '../data/sources/providers.js';

const HOUR = 3600000;
export const emptyCache = { jobs: [], history: [], recent: {}, cursors: {}, discovered: [], lastSuccess: 0 };
const priority = ['ElevenLabs', 'Motive', 'Vercel', 'Devsinc'];

// One bounded foreground batch. Advancing a cursor keeps discovery independent of the user's own list.
export function catalogSources(entries) {
  const byProvider = new Map();
  for (const entry of entries) {
    const source = referenceSource(entry);
    if (!source) continue;
    if (!byProvider.has(source.type)) byProvider.set(source.type, []);
    byProvider.get(source.type).push(source);
  }
  // Visit at least one board per provider before a second pass through its tenants.
  const groups = [...byProvider.values()];
  const ordered = [];
  for (let round = 0; groups.some(group => round < group.length); round++) {
    for (const group of groups) if (group[round]) ordered.push(group[round]);
  }
  return ordered;
}

export async function scan({ cache, employers, directories, storage, signal, preferences, onUpdate,
  catalog = [], customSources = [], getJobs = fetchJobs, getReferenceJobs = fetchReferenceJobs,
  directory = loadDirectory, now = Date.now() }) {
  const index = createIndex(cache, now);
  const recent = Object.fromEntries(Object.entries(cache.recent).filter(([, at]) => now - at < HOUR));
  const cursors = { ...cache.cursors };
  const known = employers.map(([name, address]) => identify(address, name)).filter(Boolean);
  const permanent = new Set(known.map(b => b.key));
  const discovered = new Map();
  for (const [name, url] of cache.discovered) {
    const board = identify(url, name) || referenceSource({ name, careers_url: url });
    if (board && !permanent.has(board.key)) discovered.set(board.key, [name, url]);
  }
  const planned = new Set();
  const pending = [];
  const stats = { checked: 0, succeeded: 0, failed: [], stale: [], unsaved: false, total: 0, directories: 0 };
  let snapshot = cache;
  let live = true;
  function emit(changed = false) {
    if (!live || signal.aborted) return;
    if (changed) snapshot = { ...snapshot, ...index.snapshot(preferences()) };
    onUpdate(snapshot, { ...stats, failed: [...stats.failed], stale: [...stats.stale] });
  }
  function enqueue(board) {
    if (!board || planned.has(board.key)) return;
    planned.add(board.key);
    pending.push(board);
    stats.total++;
  }
  const rotate = (key, items, count, eligible = () => true) => {
    if (!items.length) return;
    const offset = cursors[key] || 0;
    let checked = 0;
    let added = 0;
    while (checked < items.length && added < count) {
      const source = items[(offset + checked++) % items.length];
      if (!source || planned.has(source.key) || !eligible(source)) continue;
      enqueue(source);
      added++;
    }
    cursors[key] = (offset + checked) % items.length;
  };
  rotate('custom', catalogSources(customSources), 4);
  for (const name of priority) enqueue(known.find(item => item.company === name));
  for (const feed of feeds) if (!recent[feed.key]) enqueue(feed);
  rotate('employers', known.filter(item => !priority.includes(item.company)), 4);
  rotate('found', [...discovered.values()].map(([name, url]) =>
    identify(url, name) || referenceSource({ name, careers_url: url })), 3);
  rotate('catalog', catalogSources(catalog), 12, source =>
    source.type !== 'himalayas' && !recent[source.key]); // The dedicated feed already covers Himalayas.
  emit();

  async function visit(source) {
    if (signal.aborted) return;
    let changed = false;
    try {
      const { jobs, complete, warning } = source.entry
        ? await getReferenceJobs(source, signal, now, preferences())
        : await getJobs(source, signal, now);
      if (signal.aborted) return;
      index.merge(source, jobs, complete);
      for (const [company, url] of discoveredLinks(jobs, permanent)) {
        const board = identify(url, company) || referenceSource({ name: company, careers_url: url });
        if (board.key !== source.key) discovered.set(board.key, [company, url]);
      }
      recent[source.key] = now;
      stats.succeeded++;
      if (warning) stats.failed.push({ name: source.company || source.label, message: warning });
      changed = true;
    } catch (error) {
      if (signal.aborted) return;
      stats.failed.push({ name: source.company || source.label, message: error.message || 'Unavailable' });
    }
    stats.checked++;
    emit(changed);
  }

  async function worker() {
    while (pending.length && !signal.aborted) await visit(pending.shift());
  }
  async function explore() {
    for (const type of platforms) {
      if (signal.aborted) return;
      const results = await directory(type, directories[type], storage, signal, now);
      if (signal.aborted) return;
      if (results.stale) stats.stale.push(type);
      if (results.unsaved) stats.unsaved = true;
      stats.directories++;
      const selected = chooseBoards(results.ids, type, cursors[type] || 0, 2, new Set(planned), recent, now);
      cursors[type] = selected.cursor;
      for (const board of selected.boards) enqueue(board);
      emit();
    }
  }
  // Two board requests plus one directory lookup at most. Drain late arrivals after discovery.
  await Promise.all([worker(), worker(), explore()]);
  await Promise.all([worker(), worker()]);
  live = false;
  const result = { ...snapshot, recent, cursors: signal.aborted ? cache.cursors : cursors,
    discovered: [...discovered.values()].slice(-250),
    lastSuccess: stats.succeeded && !signal.aborted ? now : cache.lastSuccess };
  return { cache: result, stats: { ...stats, stopped: signal.aborted } };
}
