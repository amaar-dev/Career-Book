import { useCallback, useEffect, useRef, useState } from 'react';
import employers from '../data/employers.json';
import directories from '../data/directories.json';
import * as storage from '../data/cache';
import { compact, samePosting, toggleSaved } from './search';
import { emptyCache, scan } from './scan';

const initial = { tags: [], all: false, days: 0, onlyNew: false, query: '' };
const writeQueues = new Map();
function queueWrite(key, value) {
  const prior = writeQueues.get(key) || Promise.resolve();
  const next = prior.catch(() => {}).then(() => storage.writeCache(key, value));
  writeQueues.set(key, next);
  return next;
}

export default function useVacancies(active) {
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState([]);
  const [cache, setCache] = useState(emptyCache);
  const [prefs, setPrefs] = useState(initial);
  const [sample, setSample] = useState(false);
  const [progress, setProgress] = useState(null);
  const [warning, setWarning] = useState('');
  const running = useRef(null);
  const firstOpen = useRef(false);
  const current = useRef({ prefs, cache, saved });
  current.current = { prefs, cache, saved };
  const storageErrors = useRef(new Set());
  const warn = message => setWarning(message);
  useEffect(() => {
    let mounted = true;
    async function restore(key, apply) {
      try {
        const data = await storage.readCache(key);
        if (mounted && data !== null) apply(data);
      } catch {
        storageErrors.current.add(key);
        if (mounted) warn('Could not read ' + key + '. Its existing data is protected. Reopen to retry.');
      }
    }
    Promise.all([
      restore('vacancies', data => {
        if (!Array.isArray(data.jobs) || !Array.isArray(data.history) || !data.jobs.every(j => j?.id && j.sourceUrl)) throw Error();
        setCache({ ...emptyCache, ...data });
      }),
      restore('saved', data => {
        if (!Array.isArray(data) || !data.every(j => j?.id && j.title)) throw Error();
        setSaved(data);
      }),
      restore('filters', data => {
        if (!Array.isArray(data.tags) || !data.tags.every(tag => typeof tag === 'string')) throw Error();
        setPrefs({ ...initial, ...data });
      }),
    ]).then(() => { if (mounted) setReady(true); });
    return () => { mounted = false; running.current?.abort(); };
  }, []);

  const persist = useCallback((key, value) => {
    if (storageErrors.current.has(key)) return;
    queueWrite(key, value).catch(() => warn('Device storage unavailable. Changes to ' + key + ' may be lost on restart.'));
  }, []);

  const refresh = useCallback(async () => {
    if (!ready || running.current) return;
    const controller = new AbortController();
    running.current = controller;
    try {
      const result = await scan({
        employers, directories, storage, signal: controller.signal,
        cache: current.current.cache, preferences: () => current.current.prefs,
        onUpdate: (data, stats) => {
          setCache(data);
          setProgress({ ...stats, busy: true });
        },
      });
      setCache(result.cache);
      setProgress(result.stats);
      if (result.stats.succeeded) persist('vacancies', compact(result.cache));
    } catch {
      warn('Refresh interrupted. Your previous search is still available.');
      setProgress(null);
    } finally {
      running.current = null;
    }
  }, [ready, persist]);

  useEffect(() => {
    if (active && ready && !firstOpen.current) {
      firstOpen.current = true;
      refresh();
    }
  }, [active, ready, refresh]);

  function change(options) {
    const next = { ...current.current.prefs, ...options };
    current.current.prefs = next;
    setPrefs(next);
    if ('tags' in options || 'days' in options || 'all' in options) {
      const { tags, all, days } = next;
      persist('filters', { tags, all, days });
    }
  }

  function storeSaved(next) {
    if (!ready || storageErrors.current.has('saved')) return;
    current.current.saved = next;
    setSaved(next);
    persist('saved', next);
  }

  return { ready, saved, cache, prefs, sample, setSample, progress, warning, change, refresh,
    reset: () => change(initial), stop: () => running.current?.abort(),
    toggle: job => storeSaved(toggleSaved(current.current.saved, job)),
    note: (job, notes) => storeSaved(current.current.saved.map(item => samePosting(item, job) ? { ...item, notes } : item)),
  };
}
