import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCipheriv } from 'node:crypto';
import { catalogSources, emptyCache, scan } from '../logic/scan.js';
import { CACHE_REFRESH_MS, nextRefreshAt } from '../logic/refreshPolicy.js';
import { createTransport, detectReference, fetchReferenceJobs, providers, publicEndpoint, referenceSource } from '../data/sources/reference.js';
import { decryptMokaHrEnvelope } from '../data/sources/career-ops/mokahr.js';
import { fetchJsonWithRetry } from '../data/sources/career-ops/_http.js';

const config = JSON.parse(readFileSync(new URL('../data/source-catalog.json', import.meta.url)));
const now = Date.UTC(2026, 11, 10);
const board = id => referenceSource(config.find(entry => entry.provider === id));
const read = async () => { throw Error('Catalog test does not use the network'); };

test('provider registry and catalog route a simulated request for each starter configuration', async () => {
  assert.equal(Object.keys(providers).length, 111);
  assert.equal(config.length, 196);
  assert.equal(new Set(config.map(entry => entry.provider)).size, 99);
  for (const source of catalogSources(config)) {
    const attempted = [];
    const capture = async url => {
      attempted.push(url);
      throw Object.assign(new Error('Test endpoint'), { status: 418 });
    };
    try {
      await fetchReferenceJobs(source, null, now, {}, {
        fetchJson: capture, fetchText: capture, fetchResponse: capture, maxPages: 1, sleep: async () => {},
      });
    } catch (error) {
      assert.ok(attempted.length, source.key + ': ' + error.message);
    }
    assert.ok(attempted.length && attempted.every(publicEndpoint), source.key);
  }
});

test('round-robin visits several providers before trying their extra tenants', async () => {
  const sources = catalogSources(config);
  assert.equal(new Set(sources.slice(0, 99).map(source => source.type)).size, 99);
  const attempts = [];
  const o = {
    cache: emptyCache, employers: [], directories: {}, catalog: config, storage: {},
    signal: new AbortController().signal, preferences: () => ({}), onUpdate: () => {},
    directory: async () => ({ ids: [] }), getJobs: async () => ({ jobs: [], complete: false }),
    getReferenceJobs: async source => {
      attempts.push(source.key);
      return { jobs: [], complete: false };
    },
    now,
  };
  let result = await scan(o);
  result = await scan({ ...o, cache: result.cache, now: now + 1000 });
  assert.equal(attempts.length, 24);
  assert.equal(new Set(attempts).size, 24);
  assert.equal(result.cache.cursors.catalog, 24);
});

test('custom public URLs route to matching providers and private addresses are rejected', () => {
  assert.equal(detectReference({ careers_url:'https://ats.rippling.com/team/jobs' }), 'rippling');
  assert.ok(referenceSource({ name:'Company', careers_url:'https://jobs.example.org/vacancies/', provider:'eploy' }));
  assert.equal(referenceSource({ name:'Company', careers_url:'https://192.168.1.2/jobs/', provider:'eploy' }), null);
  assert.equal(referenceSource({ name:'Company', careers_url:'https://my.internal/jobs/', provider:'eploy' }), null);
  assert.equal(referenceSource({ name:'Company', careers_url:'https://user:secret@example.org/jobs/', provider:'eploy' }), null);
  assert.equal(referenceSource({ name:'Company', provider:'local-parser' }), null);
});

test('ported JSON connector hits the expected endpoint and normalises careers cards', async () => {
  const source = board('amazon');
  const transport = createTransport(null, async (url, options) => {
    assert.match(url, /^https:\/\/www\.amazon\.jobs\/en\/search\.json\?/);
    assert.equal(options.method, 'GET');
    return Response.json({ hits: 1, jobs: [{ id:'1', title:'Software Engineer', job_path:'/en/jobs/1/software-engineer',
      location:'Berlin', posted_date:'December 9, 2026', description:'Engineering' }] });
  });
  const { jobs } = await fetchReferenceJobs(source, null, now, {}, transport);
  assert.equal(jobs[0].title, 'Software Engineer');
  assert.equal(jobs[0].sourceUrl, 'https://www.amazon.jobs/en/jobs/1/software-engineer');
});

test('mobile transport preserves redirect diagnostics and respects Retry-After', async () => {
  const record = [];
  let n = 0;
  const ctx = createTransport(null, async () => ++n === 1
    ? new Response('', { status: 429, headers: { 'Retry-After': '1' } })
    : Response.json({ jobs: [] }));
  ctx.sleep = async ms => record.push(ms);
  const endpoint = 'https://jobs.example.org/';
  assert.deepEqual(await fetchJsonWithRetry(ctx, endpoint), { jobs: [] });
  assert.deepEqual(record, [1000]);
  const redirect = createTransport(null, async () => new Response('', { status: 302, headers: { Location: '/careers' } }));
  await assert.rejects(redirect.fetchJson(endpoint, { redirect:'manual' }), e => e.status === 302 && e.location === '/careers');
  assert.equal((await redirect.fetchResponse(endpoint, { redirect:'manual' })).status, 302);
  await assert.rejects(createTransport(null, read).fetchJson('http://127.0.0.1'), /Invalid public HTTPS/);
});

test('MokaHR decrypts the published response format where Web Crypto is available', async () => {
  const key = '0123456789abcdef';
  const cipher = createCipheriv('aes-128-cbc', Buffer.from(key), Buffer.from('de7c21ed8d6f50fe'));
  const payload = { success:true, data:{ jobs:[] } };
  const data = Buffer.concat([cipher.update(JSON.stringify(payload)), cipher.final()]).toString('base64');
  assert.deepEqual(await decryptMokaHrEnvelope({ necromancer:key, data }), payload);
});

test('refresh is due after seven days and failed attempts get a short cooldown', () => {
  assert.equal(nextRefreshAt(now, 0), now + CACHE_REFRESH_MS);
  assert.equal(CACHE_REFRESH_MS, 604800000);
  assert.equal(nextRefreshAt(0, 0), 0);
  const due = now + CACHE_REFRESH_MS;
  assert.equal(nextRefreshAt(now, due), due + 3600000);
});
