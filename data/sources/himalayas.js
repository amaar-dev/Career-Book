import { publicLink } from '../../logic/search.js';
import { URL } from './url.js';

const maxPages = 3; // Public browse endpoint serves at most 20 jobs per page.

function dateMs(value) {
  if (typeof value === 'string' && value.trim()) {
    const numeric = Number(value);
    value = Number.isFinite(numeric) ? numeric : Date.parse(value);
  }
  const parsed = typeof value === 'number' && value < 1e12 ? value * 1000 : value;
  return Number.isFinite(parsed) ? parsed : null;
}

export function himalayasRows(payload) {
  if (!Array.isArray(payload?.jobs)) throw new Error('Unexpected Himalayas response');
  return payload.jobs.filter(Boolean).map(job => ({
    id: job.guid || job.applicationLink, title: job.title, company: job.companyName,
    url: publicLink(job.guid) || job.applicationLink, applyUrl: job.applicationLink,
    location: Array.isArray(job.locationRestrictions) ? job.locationRestrictions.filter(value => typeof value === 'string').join(', ') : '',
    description: job.description || job.excerpt, date: dateMs(job.pubDate),
    expiresAt: dateMs(job.expiryDate) || undefined, arrangement: 'Remote', schedule: job.employmentType,
  }));
}

export async function fetchHimalayas(source, signal, now, read, parse) {
  const endpoint = new URL(source.endpoint);
  if (endpoint.href !== 'https://himalayas.app/jobs/api?limit=20') throw new Error('Unexpected Himalayas feed URL');
  const jobs = new Map();
  const visited = new Set();
  let warning;
  for (let page = 0; page < maxPages; page++) {
    if (signal?.aborted) throw new Error('Stopped');
    try {
      const payload = await read(endpoint.href, { signal });
      for (const job of parse(source, payload, now).jobs) {
        if (!job.expiresAt || job.expiresAt > now) jobs.set(job.id, job);
      }
      const cursor = payload.nextCursor;
      if (cursor == null || cursor === '') break;
      if (typeof cursor !== 'string' || visited.has(cursor)) throw new Error('Invalid Himalayas pagination cursor');
      visited.add(cursor);
      endpoint.searchParams.set('cursor', cursor);
    } catch (error) {
      if (!jobs.size || signal?.aborted) throw error;
      warning = 'Later pages unavailable: ' + error.message;
      break;
    }
  }
  return { jobs: [...jobs.values()], complete: false, warning };
}
