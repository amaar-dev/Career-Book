import { useEffect, useRef, useState } from 'react';
import { readCache, writeCache } from '../data/cache';
import { CV_STORAGE_KEY, emptyDocuments, restoreDocuments, storeCV } from './cvDrafts';

export default function useCVDocuments() {
  const [documents, setDocuments] = useState(emptyDocuments);
  const [loadState, setLoadState] = useState('loading');
  const latest = useRef(emptyDocuments);
  const pending = useRef(Promise.resolve());

  useEffect(() => {
    let mounted = true;
    readCache(CV_STORAGE_KEY).then(restoreDocuments).then(value => {
      if (!mounted) return;
      latest.current = value;
      setDocuments(value);
      setLoadState('ready');
    }).catch(() => { if (mounted) setLoadState('failed'); });
    return () => { mounted = false; };
  }, []);

  function save(cv, options) {
    if (loadState !== 'ready') return Promise.reject(new Error('CV storage is unavailable. Reopen the app and try again.'));
    const operation = pending.current.then(async () => {
      const next = storeCV(latest.current, cv, options);
      await writeCache(CV_STORAGE_KEY, next);
      latest.current = next;
      setDocuments(next);
      return next.versions.find(item => item.id === cv.id);
    });
    pending.current = operation.catch(() => {});
    return operation;
  }

  return { ...documents, loadState, save };
}
