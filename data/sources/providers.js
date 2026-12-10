import { parsePythonOrgFeed } from './career-ops/pythonorg.js';
import { fetchHimalayas, himalayasRows } from './himalayas.js';
import { cleanText, normalise, publicLink } from '../../logic/search.js';

const join = parts => parts.filter(Boolean).join(', ');
const list = values => Array.isArray(values) ? join(values) : values;
function array(items) {
  if (!Array.isArray(items)) throw new Error('Unexpected response');
  return items;
}

const adapters = {
  ashby: data => array(data.jobs).filter(j => j?.isListed !== false).map(j => ({
    id: j.id, title: j.title, url: j.jobUrl, applyUrl: j.applyUrl, description: j.descriptionPlain,
    location: join([j.location, ...(j.secondaryLocations || []).map(l => l.location)]),
    arrangement: j.workplaceType, schedule: j.employmentType, date: j.publishedAt,
  })),
  greenhouse: data => array(data.jobs).map(j => ({
    id: j.id, title: j.title, company: j.company_name, location: j.location?.name,
    url: j.absolute_url, date: j.first_published, description: j.content,
  })),
  lever: data => array(data).map(j => ({
    id: j.id, title: j.text, url: j.hostedUrl, applyUrl: j.applyUrl, date: j.createdAt,
    location: j.categories?.location, schedule: j.categories?.commitment,
    arrangement: j.workplaceType, description: j.descriptionPlain,
  })),
  workable: data => array(data.jobs).map(j => ({
    id: j.shortcode, title: j.title, url: j.shortlink || j.url, description: j.description,
    location: join([j.city, j.state, j.country]), date: j.published_on || j.created_at,
  })),
  smartrecruiters: data => array(data.content).map(j => ({
    id: j.id, title: j.name, company: j.company?.name, date: j.releasedDate,
    location: join([j.location?.city, j.location?.country]), schedule: j.typeOfEmployment?.label,
    url: j.company?.identifier && j.id ? 'https://jobs.smartrecruiters.com/' + j.company.identifier + '/' + j.id : '',
  })),
  recruitee: data => array(data.offers).map(j => ({
    id: j.id, title: j.title, url: j.careers_url, location: j.location, description: j.description, date: j.published_at,
  })),
  bamboohr: (data, s) => array(data.result).map(j => ({
    id: j.id, title: j.jobOpeningName, url: j.id ? s.origin + '/careers/' + encodeURIComponent(j.id) : '',
    location: join([j.location?.city, j.location?.state]), arrangement: j.isRemote ? 'Remote' : '',
    schedule: j.employmentStatusLabel,
  })),
  workday: (data, s) => array(data.jobPostings).map(j => ({
    id: j.externalPath, title: j.title, location: j.locationsText,
    url: j.externalPath?.startsWith('/job/') ? s.origin + j.externalPath : '',
  })),
  himalayas: himalayasRows,
  remoteok: data => array(data).filter(j => !j.legal).map(j => ({
    id: j.id, title: j.position, company: j.company, url: j.url, applyUrl: j.apply_url,
    location: j.location, date: j.date, description: j.description, arrangement: 'Remote',
  })),
  jobicy: data => array(data.jobs).map(j => ({
    id: j.id, title: j.jobTitle, company: j.companyName, url: j.url, description: j.jobDescription,
    location: j.jobGeo, date: j.pubDate, arrangement: 'Remote', schedule: list(j.jobType),
  })),
  arbeitnow: data => array(data.data).map(j => ({
    id: j.slug, title: j.title, company: j.company_name, url: j.url, date: j.created_at,
    location: j.location, arrangement: j.remote ? 'Remote' : '', description: j.description,
  })),
};

function rss(text, source) {
  if (!/<channel\b/i.test(text) || !/<\/channel>/i.test(text)) throw new Error('Invalid feed');
  if (source.type === 'python') {
    const jobs = parsePythonOrgFeed(text);
    if (!jobs.length && /<item\b/i.test(text)) throw new Error('Invalid Python.org job records');
    return jobs.map(job => ({ ...job, date: job.postedAt }));
  }
  return (text.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || []).map(item => {
    const get = tag => (item.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'))?.[1] || '')
      .trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1');
    const heading = cleanText(get('title'));
    const pos = heading.indexOf(':');
    return { title: pos < 0 ? heading : heading.slice(pos + 1), company: pos < 0 ? '' : heading.slice(0, pos),
      location: get('region'), url: get('link') || get('guid'), date: get('pubDate'), description: get('description') };
  });
}

function icims(html, s) {
  const cards = html.split(/<li\b[^>]*iCIMS_JobCardItem[^>]*>/i).slice(1);
  if (!cards.length && !/no (?:current )?(?:jobs|openings|results)|0 jobs found/i.test(html)) throw new Error('Unrecognised careers page');
  return cards.map(card => {
    const href = card.match(/href=["']([^"']*\/jobs\/(\d+)\/[^"'/?]+\/job)\b/i);
    const url = href?.[1] || '';
    return { id: href?.[2], title: card.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1],
      url: url.startsWith('/jobs/') ? s.origin + url : url.startsWith(s.origin + '/') ? url : '',
      location: card.match(/>\s*Location\s*<\/span>\s*<span[^>]*>([^<]+)/i)?.[1] };
  });
}

export function parseJobs(source, payload, now) {
  const { type } = source;
  const rows = type === 'icims' ? icims(payload, source)
    : ['python','wwr'].includes(type) ? rss(payload, source) : adapters[type](payload, source);
  const jobs = rows.map(row => normalise(source, row, now)).filter(Boolean);
  if (rows.length && !jobs.length) throw new Error('Invalid job records');
  const complete = !source.feed && jobs.length === rows.length && !['icims','workday','smartrecruiters'].includes(type);
  return { jobs, complete };
}

export async function request(url, { signal, asText = false, body, timeout = 12000 } = {}) {
  const controller = new AbortController();
  const stop = () => controller.abort();
  if (signal?.aborted) throw new Error('Stopped');
  signal?.addEventListener('abort', stop);
  const timer = setTimeout(stop, timeout);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return asText ? await response.text() : await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

export async function fetchJobs(source, signal, now, read = request) {
  if (source.type === 'himalayas') return fetchHimalayas(source, signal, now, read, parseJobs);
  const asText = ['python', 'wwr', 'icims'].includes(source.type);
  if (source.type === 'workday') {
    const jobs = [];
    for (let page = 0; page < 3; page++) {
      const body = { limit: 20, offset: page * 20, searchText: '', appliedFacets: {} };
      const data = await read(source.endpoint, { signal, body });
      const next = parseJobs(source, data, now);
      jobs.push(...next.jobs);
      if (next.jobs.length < 20 || jobs.length >= data.total) break;
    }
    return { jobs, complete: false };
  }
  const data = await read(source.endpoint, { signal, asText });
  return parseJobs(source, data, now);
}
