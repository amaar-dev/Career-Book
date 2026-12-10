import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { referenceSource, publicEndpoint } from '../data/sources/reference';
import { URL } from '../data/sources/url';
import catalog from '../data/source-catalog.json';
import { nextRefreshAt } from './refreshPolicy';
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
  const [customSources, setCustomSources] = useState([]);
  const [sample, setSample] = useState(false);
  const [progress, setProgress] = useState(null);
  const [warning, setWarning] = useState('');
  const running = useRef(null);
  const lastAttempt = useRef(0);
  const current = useRef({ prefs, cache, saved });
  current.current = { prefs, cache, saved, customSources };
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
      restore('sources', data => {
        if (!Array.isArray(data)) throw Error();
        setCustomSources(data.filter(entry => referenceSource(entry)));
      }),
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
    lastAttempt.current = Date.now();
    try {
      const result = await scan({
        employers, directories, catalog, customSources: current.current.customSources, storage, signal: controller.signal,
        cache: current.current.cache, preferences: () => current.current.prefs,
        onUpdate: (data, stats) => {
          setCache(data);
          setProgress({ ...stats, busy: true });
        },
      });
      setCache(result.cache);
      setProgress(result.stats);
      persist('vacancies', compact(result.cache));
    } catch {
      warn('Refresh interrupted. Your previous search is still available.');
      setProgress(null);
    } finally {
      running.current = null;
    }
  }, [ready, persist]);

  useEffect(() => {
    if (!ready || sample || (!active && !cache.lastSuccess)) return;
    let timer;
    let state = AppState.currentState || 'active';
    function schedule() {
      clearTimeout(timer);
      if (state !== 'active') return;
      const now = Date.now();
      const due = nextRefreshAt(current.current.cache.lastSuccess, lastAttempt.current);
      if (due <= now) {
        refresh();
        timer = setTimeout(schedule, 60 * 60 * 1000);
      } else {
        timer = setTimeout(schedule, due - now);
      }
    }
    schedule();
    const subscription = AppState.addEventListener('change', next => {
      state = next;
      schedule();
    });
    return () => {
      subscription.remove();
      clearTimeout(timer);
    };
  }, [active, ready, sample, cache.lastSuccess, refresh]);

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

  function storeSources(next) {
    if (storageErrors.current.has('sources')) return false;
    current.current.customSources = next;
    setCustomSources(next);
    persist('sources', next);
    return true;
  }

  function addSource(address, provider) {
    if (!publicEndpoint(address)) return 'Enter a public HTTPS careers URL.';
    const url = new URL(address);
    if ([...url.searchParams.keys()].some(key =>
      /^(?:api[-_]?key|(?:access[-_]?)?token|auth|password|secret|signature|session)$/i.test(key))) {
      return 'Use a public link without a token or password.';
    }
    url.hash = '';
    const entry = { name: url.hostname, careers_url: url.href, ...(provider ? { provider } : {}) };
    const source = referenceSource(entry);
    if (!source) return 'No provider recognised this URL. Check the address or enter the provider ID.';
    const list = current.current.customSources;
    if (list.some(item => referenceSource(item)?.key === source.key)) return 'This source is already added.';
    if (!storeSources([source.entry, ...list])) return 'Storage is unavailable. Reopen the app and try again.';
    return '';
  }

  return { ready, saved, cache, prefs, customSources, addSource,
    removeSource: entry => storeSources(current.current.customSources.filter(item => item !== entry)), sample, setSample, progress, warning, change, refresh,
    reset: () => change(initial), stop: () => running.current?.abort(),
    toggle: job => storeSaved(toggleSaved(current.current.saved, job)),
    note: (job, notes) => storeSaved(current.current.saved.map(item => samePosting(item, job) ? { ...item, notes } : item)),
  };
}
