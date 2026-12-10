import { useEffect, useRef, useState } from 'react';
import { recordSubmission, submissionFor, updateSubmission } from './submissions';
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

  function update(makeNext, result) {
    if (loadState !== 'ready') return Promise.reject(new Error('Application storage is unavailable. Reopen the app and try again.'));
    const operation = pending.current.then(async () => {
      const previous = latest.current;
      const next = makeNext(previous);
      if (next !== previous) {
        await writeCache(CV_STORAGE_KEY, next);
        latest.current = next;
        setDocuments(next);
      }
      return result(next);
    });
    pending.current = operation.catch(() => {});
    return operation;
  }

  const save = (cv, options) => update(
    state => storeCV(state, cv, options),
    state => state.versions.find(item => item.id === cv.id),
  );
  const markApplied = job => update(
    state => recordSubmission(state, job),
    state => submissionFor(state.submissions, job),
  );
  const updateApplication = (jobId, changes) => update(
    state => updateSubmission(state, jobId, changes),
    state => state.submissions.find(item => item.jobId === jobId),
  );
  return { ...documents, loadState, save, markApplied, updateApplication };
}
