import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { directoryBoard, identify, feeds, platforms } from '../data/sources/boards.js';
import { loadDirectory, chooseBoards, discoveredLinks } from '../data/sources/catalog.js';
import { resolveWorkableSlug } from '../data/sources/career-ops/workable.js';
import { fetchJobs, parseJobs, request } from '../data/sources/providers.js';
import { scan, emptyCache } from '../logic/scan.js';
import { compact, createIndex, filterJobs, normalise, place, postingDate, samePosting, toggleSaved } from '../logic/search.js';

const now = Date.parse('2026-12-09T12:00:00Z');
const day = 86400000;
const company = identify('https://jobs.ashbyhq.com/testing', 'Test');
const vacancy = (id, title = 'Python Engineer', changes = {}) =>
  normalise(company, { id, title, date: now - day, url: 'https://jobs.ashbyhq.com/testing/' + id, ...changes }, now);
const read = path => JSON.parse(readFileSync(new URL('../data/' + path + '.json', import.meta.url)));
const fixture = { jobs: [{ id: 'a', title: 'Python Engineer', jobUrl: 'https://jobs.ashbyhq.com/testing/a',
  workplaceType: 'Hybrid', location: 'Islamabad', publishedAt: '2026-12-09T10:00:00Z',
  applyUrl: 'https://jobs.ashbyhq.com/testing/a/application', descriptionPlain: 'Build tools' }] };

test('all bundled employer and directory entries resolve to supported board types', () => {
  const known = read('employers');
  assert.equal(known.length, 118);
  for (const [name, url] of known) assert.ok(identify(url, name), name);
  let total = 0;
  for (const [type, ids] of Object.entries(read('directories'))) {
    for (const id of ids) {
      assert.equal(identify(directoryBoard(type, id))?.type, type, id);
      total++;
    }
  }
  assert.equal(total, 22647);
  for (const type of platforms) assert.equal(identify(directoryBoard(type, type === 'workday' ? 'abc|wd5|careers' : 'abc')).type, type);
});

test('board recognition rejects unexpected hosts, nested paths, and unusable tenants', () => {
  assert.equal(identify('https://jobs.ashbyhq.com.evil.example/company'), null);
  assert.equal(identify('https://jobs.lever.co/../other'), null);
  assert.equal(identify('http://jobs.lever.co/example'), null);
  assert.equal(directoryBoard('workday', 'wd5|wd1|External'), '');
  assert.equal(directoryBoard('bamboohr', 'not.a.host'), '');
  assert.equal(directoryBoard('workday', 'foo|wd1|../admin'), '');
  assert.equal(identify('https://jobs.eu.lever.co/org/42').endpoint, 'https://api.eu.lever.co/v0/postings/org?mode=json');
  assert.equal(vacancy(9,'Example',{url:'javascript:alert(1)'}), null);
});

test('directory expiry, corrupt network response, no network, fresh cache and rotation', async () => {
  let saved;
  const store = { readCache: async () => saved, writeCache: async (_, v) => { saved = v; } };
  const load = (at, handler) => loadDirectory('ashby', ['backup'], store, null, at, handler);
  assert.deepEqual((await load(now, async () => ({}))).ids, ['backup']);
  assert.deepEqual((await load(now, async () => ['one','two','three','one','/bad'])).ids, ['one','two','three']);
  assert.equal((await load(now + 1, async () => assert.fail())).stale, undefined);
  assert.equal((await load(now + 7 * day - 1, async () => assert.fail())).stale, undefined);
  const fallback = await load(now + 7 * day, async () => { throw Error(); });
  assert.ok(fallback.stale);
  const taken = new Set(['ashby:one']);
  const selected = chooseBoards(fallback.ids, 'ashby', 0, 1, taken, {}, now);
  assert.equal(selected.boards[0].key, 'ashby:two');
  assert.equal(selected.cursor, 2);
  const other = chooseBoards(fallback.ids, 'ashby', 2, 2, taken, {'ashby:three':now}, now);
  assert.deepEqual(other.boards, []);
});

test('platform and feed payloads use one job shape and preserve separate application link', () => {
  const jobs = parseJobs(company, fixture, now).jobs;
  assert.equal(place(jobs[0]), 'Hybrid · Islamabad');
  assert.equal(jobs[0].applyUrl, fixture.jobs[0].applyUrl);
  assert.equal(jobs[0].description, 'Build tools');
  assert.equal(jobs[0].publishedAt, now - 7200000);
  const url = 'https://jobs.example.org/1';
  const examples = {
    greenhouse: { jobs: [{ id: 1, title: 'A', absolute_url: url, updated_at: now }] },
    lever: [{ id:'1', text:'A', hostedUrl:url }], workable: { jobs: [{title:'A',shortlink:url}] },
    workday: {jobPostings:[{title:'A',externalPath:'/job/x/1'}]}, bamboohr:{result:[{id:1,jobOpeningName:'A'}]},
    icims: '<li class="iCIMS_JobCardItem"><a href="/jobs/123/x/job"><h3>A</h3></a></li>',
    smartrecruiters: {content:[{name:'A',id:1,company:{identifier:'test'}}]}, recruitee: {offers:[{title:'A',careers_url:url}]},
    himalayas:{jobs:[{title:'A',guid:url}]}, remoteok:[{legal:'info'},{position:'A',url}],
    jobicy:{jobs:[{jobTitle:'A',url}]}, arbeitnow:{data:[{title:'A',url}]},
    python:'<rss><channel><item><title>A, Test</title><link>https://www.python.org/jobs/1/</link></item></channel></rss>',
    wwr:'<rss><channel><item><title><![CDATA[Test: A]]></title><link>'+url+'</link></item></channel></rss>',
  };
  for (const [type, data] of Object.entries(examples)) {
    const source = {type, key:type, label:type, origin:'https://jobs.example.org'};
    const job = parseJobs(source, data, now).jobs[0];
    assert.equal(job.title, 'A', type);
    assert.equal(job.publishedAt, null, type);
    assert.ok(job.sourceUrl.startsWith('https://'), type);
  }
  assert.equal(Object.keys(examples).length + 1, 15);
  assert.ok(feeds.every(feed => examples[feed.type]));
  assert.throws(() => parseJobs(company, {}, now));
  assert.throws(() => parseJobs(company, {jobs:[{title:'broken'}]}, now));
  assert.deepEqual(parseJobs(company, {jobs:[]}, now).jobs, []);
});

test('discovery reads supported employer links from a feed and admits unknown companies', () => {
  const job = vacancy(1, 'Sales', { applyUrl: 'https://jobs.lever.co/newco/37?ref=abc' });
  assert.deepEqual(discoveredLinks([job,job], new Set([company.key])), [['Test', 'https://jobs.lever.co/newco/37']]);
});

test('Workable vacancy short links are not treated as employer accounts', () => {
  const short = 'https://apply.workable.com/j/ABC123/';
  const company = 'https://apply.workable.com/devsinc-17/';
  assert.equal(identify(short), null);
  assert.equal(resolveWorkableSlug({ careers_url: short }), null);
  for (const url of [company, company + 'j/ABC123/']) {
    assert.equal(identify(url).endpoint, 'https://apply.workable.com/api/v1/widget/accounts/devsinc-17?details=true');
    assert.equal(resolveWorkableSlug({ careers_url: url }), 'devsinc-17');
  }
});

test('the direct Python.org RSS request reads location, posting date and original links', async () => {
  const source = feeds.find(feed => feed.type === 'python');
  const url = 'https://www.python.org/jobs/1234/';
  const xml = `<rss><channel><item><title>Python Engineer, Example</title>
    <link>${url}</link><pubDate>Wed, 09 Dec 2026 10:00:00 GMT</pubDate>
    <description><![CDATA[Remote, Pakistan
    <p>Build Python services.</p>]]></description></item></channel></rss>`;
  const { jobs } = await fetchJobs(source, null, now, async (endpoint, options) => {
    assert.equal(endpoint, 'https://www.python.org/jobs/feed/rss/');
    assert.equal(options.asText, true);
    return xml;
  });
  assert.equal(jobs[0].sourceUrl, url);
  assert.equal(jobs[0].company, 'Example');
  assert.equal(jobs[0].location, 'Remote, Pakistan');
  assert.equal(jobs[0].publishedAt, now - 7200000);
  assert.match(jobs[0].description, /Build Python services/);
});

function himalayasJob(id, expiryDate = (now + day) / 1000) {
  const guid = 'https://himalayas.app/companies/example/jobs/' + id;
  return { title: 'Python Engineer', companyName: 'Example', guid,
    applicationLink: guid + '?utm_source=api', pubDate: (now - day) / 1000, expiryDate };
}

test('Himalayas reads up to three direct pages, deduplicates and filters expired jobs', async () => {
  const source = feeds.find(feed => feed.type === 'himalayas');
  const pages = [
    { jobs: [himalayasJob('first'), himalayasJob('expired', now / 1000)], nextCursor: 'two+/?' },
    { jobs: [himalayasJob('first'), himalayasJob('second')], nextCursor: 'three' },
    { jobs: [himalayasJob('third')], nextCursor: 'four' },
  ];
  const cursors = [];
  const { jobs, complete, warning } = await fetchJobs(source, null, now, async (url, options) => {
    const request = new URL(url);
    assert.equal(request.origin + request.pathname, 'https://himalayas.app/jobs/api');
    assert.equal(request.searchParams.get('limit'), '20');
    assert.deepEqual(Object.keys(options), ['signal']);
    cursors.push(request.searchParams.get('cursor'));
    return pages.shift();
  });
  assert.deepEqual(cursors, [null, 'two+/?', 'three']);
  assert.equal(jobs.length, 3);
  assert.equal(jobs[0].publishedAt, now - day);
  assert.equal(jobs[0].applyUrl, himalayasJob('first').applicationLink);
  assert.equal(jobs[0].sourceUrl, himalayasJob('first').guid);
  assert.equal(complete, false);
  assert.equal(warning, undefined);
  assert.deepEqual(filterJobs(jobs, {}, now + day), []);
  assert.deepEqual(createIndex({ jobs }, now + day).snapshot({}).jobs, []);
});

test('Himalayas keeps earlier results when a later page fails or repeats its cursor', async () => {
  const source = feeds.find(feed => feed.type === 'himalayas');
  for (const [nextPage, expected] of [
    [() => { throw new Error('HTTP 429'); }, 'HTTP 429'],
    [() => ({ jobs: [], nextCursor: 'repeat' }), 'Invalid Himalayas pagination cursor'],
  ]) {
    const { jobs, warning } = await fetchJobs(source, null, now, async url =>
      new URL(url).searchParams.has('cursor') ? nextPage() :
        { jobs: [himalayasJob('first')], nextCursor: 'repeat' });
    assert.equal(jobs.length, 1);
    assert.equal(warning, 'Later pages unavailable: ' + expected);
  }
  await assert.rejects(fetchJobs(source, null, now, async () => { throw new Error('Offline'); }), /Offline/);
});

test('Workday pagination makes bounded POST queries and preserves each job URL', async () => {
  const b = identify(directoryBoard('workday','org|wd5|External'));
  const offsets = [];
  const { jobs, complete } = await fetchJobs(b, null, now, async (url, {body}) => {
    assert.equal(url, 'https://org.wd5.myworkdayjobs.com/wday/cxs/org/External/jobs');
    offsets.push(body.offset);
    return { total:1000, jobPostings:Array.from({length:20}, (_,i)=>({title:'A',externalPath:'/job/path/'+(i+body.offset)})) };
  });
  assert.deepEqual(offsets, [0,20,40]);
  assert.equal(jobs.length, 60);
  assert.equal(complete, false);
  assert.equal(jobs[0].sourceUrl, 'https://org.wd5.myworkdayjobs.com/External/job/path/0');
});

test('tags match titles, phrases, ML, hyphens, exclusions, any/all and typed refinement', () => {
  const jobs = [vacancy(1, 'Machine-Learning Engineer'), vacancy(2, 'ML Engineer'), vacancy(3,'Scikit-learn Developer'),
    vacancy(4, 'Python Sales Engineer'), vacancy(5,'Other role',{description:'Python',company:'Python'})];
  const count = prefs => filterJobs(jobs, prefs).length;
  assert.equal(count({tags:['Python']}),1);
  assert.equal(count({tags:['machine learning']}),2);
  assert.equal(count({tags:['Scikit','sales']}),2);
  assert.equal(count({tags:['Sales','Engineer'],all:true}),1);
  assert.equal(count({tags:['Engineer','-Sales']}),2);
  assert.equal(count({tags:['Engineer'],query:'pYtHoN'}),1);
  assert.equal(count({tags:[]}),5);
});

test('date ranges use real posting times and never substitute fetch time', () => {
  const jobs = [vacancy(1), vacancy(2,'Sales',{date:now-7*day}), vacancy(3,'Sales',{date:now-29*day}),
    vacancy(4,'Unknown',{date:null}),vacancy(5,'Future',{date:now+day})];
  assert.deepEqual([0,1,7,30].map(days=>filterJobs(jobs,{days},now).length),[5,1,2,3]);
  assert.equal(postingDate(null), 'Date unavailable');
});

test('dedup by posting and canonical URL, keep distinct requisitions, history survives eviction', () => {
  const index = createIndex(emptyCache, now);
  index.merge(company, [vacancy(1),vacancy(2),vacancy(1)], true);
  index.merge(company, [vacancy(3, 'Same vacancy',{url:vacancy(2).sourceUrl+'?utm_source=feed'})], false);
  const snap = index.snapshot({});
  assert.equal(snap.jobs.length, 2);
  assert.equal(snap.jobs.filter(j=>j.isNew).length,2);
  assert.ok(!samePosting(vacancy(1,'A',{url:'https://example.org/j?id=1'}),vacancy(2,'A',{url:'https://example.org/j?id=2'})));
  const next = createIndex({...snap,jobs:[]},now+day);
  next.merge(company,[vacancy(1)],true);
  assert.equal(next.snapshot({}).jobs[0].isNew,false);
  next.merge(company,[],false);
  assert.equal(next.snapshot({}).jobs.length,1);
  next.merge(company,[],true);
  assert.equal(next.snapshot({}).jobs.length,0);
});

test('saved snapshot, note and timestamp survive source removal and reloading, heart removes once', () => {
  const job = vacancy(1);
  let saved = toggleSaved([],job,now);
  saved[0].notes='Prepare CV';
  job.title='Changed';
  saved=JSON.parse(JSON.stringify(saved));
  assert.equal(saved[0].title,'Python Engineer');
  assert.equal(saved[0].savedAt,now);
  assert.equal(saved[0].notes,'Prepare CV');
  assert.deepEqual(toggleSaved(saved,job),[]);
});

const runOptions = () => ({
  cache: emptyCache, employers: [['Test',company.url]], directories:{}, storage:{}, signal:new AbortController().signal,
  preferences:()=>({}),onUpdate:()=>{},now,directory:async type=>({ids:type==='ashby'?['fresh']:[]}),
});
test('progressive scan merges cached, known, feed and discovered sources, and reports isolated errors', async () => {
  const events=[];
  const options=runOptions();
  const getJobs=async source=>{
    if (source.type==='wwr') throw new Error('offline');
    if (source.type==='jobicy') return {jobs:[normalise(source,{id:'99',title:'Sales',company:'Next',url:'https://jobicy.com/jobs/99',applyUrl:'https://jobs.lever.co/next/123'},now)],complete:false};
    if (source.type==='ashby') return {jobs:[normalise(source,{id:'1',title:'Python',url:source.url+'/1'},now)],complete:true};
    return {jobs:[],complete:false};
  };
  const first=await scan({...options,getJobs,onUpdate: (data,stats)=>events.push([data.jobs.length,stats.checked])});
  assert.equal(first.stats.failed.length,1);
  assert.ok(events.some(([size])=>size>0 && size<3));
  assert.equal(first.cache.jobs.length,3);
  assert.deepEqual(first.cache.discovered,[['Next','https://jobs.lever.co/next/123']]);
  const restored=JSON.parse(JSON.stringify(compact(first.cache)));
  const second=await scan({...options,cache:restored,now:now+day,getJobs});
  assert.equal(second.cache.jobs.length,3);
  assert.ok(second.cache.jobs.every(j=>!j.isNew));
  assert.ok(second.cache.recent['lever:next']);
  const failed=await scan({...options,cache:restored,getJobs:async()=>{throw Error('unreachable');}});
  assert.equal(failed.stats.succeeded,0);
  assert.deepEqual(failed.cache.jobs,restored.jobs);
  assert.equal(failed.cache.lastSuccess,first.cache.lastSuccess);
});

test('cancellation stops later work and keeps results already shown', async () => {
  const controller=new AbortController();
  const result=await scan({...runOptions(),signal:controller.signal,
    getJobs:async()=>({jobs:[vacancy(1)],complete:false}),onUpdate:(cache)=>{if(cache.jobs.length) controller.abort();}});
  assert.equal(result.stats.stopped,true);
  assert.equal(result.cache.jobs.length,1);
  assert.deepEqual(result.cache.cursors,{});
});

test('network requests time out and reject HTTP errors', async t => {
  t.mock.method(globalThis,'fetch',async (_,options)=>new Promise((_,reject)=>{
    options.signal.addEventListener('abort',()=>reject(Error('aborted')));
  }));
  await assert.rejects(request('https://example.org/',{timeout:4}),/aborted/);
  globalThis.fetch.mock.mockImplementation(async()=>({ok:false,status:429}));
  await assert.rejects(request('https://example.org/'),/429/);
});

test('job locations show the work mode plus one area and keep the source data intact', () => {
  const regions = 'emote, Warszawa, lower-silesian, kuyavian-pomeranian, lodz, lublin, lubusz, lesser-poland, opole, subcarpathian, podlaskie, pomeranian, silesian, holy-cross, warmian-masurian, greater-poland, west-pomeranian';
  const job = vacancy('regions', 'Engineer', { location: regions });
  assert.equal(place(job), 'Remote · Warszawa');
  assert.equal(job.location, regions);
  for (const [location, arrangement, expected] of [
    ['Remote, Remote', '', 'Remote'],
    ['Remote (United States)', 'Remote', 'Remote · United States'],
    ['Warszawa (Hybrid), Kraków', '', 'Hybrid · Warszawa'],
    ['London; Manchester', 'OnSite', 'On-site · London'],
    ['Islamabad, Pakistan', '', 'Islamabad'],
    ['United States / Canada', 'Remote', 'Remote · United States'],
    ['', 'Remote', 'Remote'],
    ['3 locations', '', 'Location unspecified'],
  ]) assert.equal(place({ location, arrangement }), expected, location);
});
