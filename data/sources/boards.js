// Only generate requests for supported host patterns, even for incoming feed links.
export const platforms = ['ashby', 'greenhouse', 'lever', 'workday', 'bamboohr', 'icims'];
const validPart = s => typeof s === 'string' && /^[a-z0-9_][a-z0-9._-]{0,159}$/i.test(s) && !s.includes('..');
const validHost = s => validPart(s) && /^[a-z0-9][a-z0-9-]*$/i.test(s);
export const directoryUrl = name =>
  'https://raw.githubusercontent.com/Riley-Dorrington/job-board-aggregator/main/data/' + name + '_companies.json';

export function directoryBoard(type, token) {
  if (typeof token !== 'string') return '';
  if (type === 'workday') {
    const [tenant, instance, site, extra] = token.split('|');
    if (extra !== undefined || !validHost(tenant) || /^wd\d+$/i.test(tenant)
        || !/^wd\d+$/i.test(instance) || !validPart(site)) return '';
    return `https://${tenant}.${instance}.myworkdayjobs.com/${site}`;
  }
  if (!validPart(token)) return '';
  if (type === 'greenhouse') return 'https://job-boards.greenhouse.io/' + token;
  if (type === 'ashby') return 'https://jobs.ashbyhq.com/' + token;
  if (type === 'lever') return 'https://jobs.lever.co/' + token;
  if (!validHost(token)) return '';
  if (type === 'icims') return 'https://' + (/careers/i.test(token) ? token : 'careers-' + token) + '.icims.com/jobs/search';
  if (type === 'bamboohr') return 'https://' + token + '.bamboohr.com/careers';
  return '';
}

export function identify(url, name) {
  const match = /^https:\/\/([a-z0-9.-]+)\/([^?#\s\\]*)/i.exec(url);
  if (!match) return null;
  const host = match[1].toLowerCase();
  const [first, second] = match[2].split('/');
  function board(type, label, token, endpoint, origin, key = token) {
    if (!validPart(token)) return null;
    const company = name || token.replace(/^careers-/, '').replace(/[-_]+/g, ' ');
    return { type, label, company, endpoint, origin, key: type + ':' + key, url };
  }
  if (/^(job-boards|boards)\.(eu\.)?greenhouse\.io$/.test(host)) {
    return board('greenhouse', 'Greenhouse', first, 'https://boards-api.greenhouse.io/v1/boards/' + first + '/jobs');
  }
  if (host === 'jobs.ashbyhq.com') {
    return board('ashby', 'Ashby', first, 'https://api.ashbyhq.com/posting-api/job-board/' + first);
  }
  if (host === 'jobs.lever.co' || host === 'jobs.eu.lever.co') {
    const eu = host.includes('.eu.');
    return board('lever', 'Lever', first, 'https://api.' + (eu ? 'eu.' : '') + 'lever.co/v0/postings/' + first + '?mode=json', null, (eu ? 'eu:' : '') + first);
  }
  if (host === 'apply.workable.com') {
    if (first === 'j' && second) return null; // A short link to a vacancy, not a company board.
    return board('workable', 'Workable', first, 'https://apply.workable.com/api/v1/widget/accounts/' + first + '?details=true');
  }
  if (host === 'careers.smartrecruiters.com' || host === 'jobs.smartrecruiters.com') {
    return board('smartrecruiters', 'SmartRecruiters', first, 'https://api.smartrecruiters.com/v1/companies/' + first + '/postings?limit=100');
  }
  const origin = 'https://' + host;
  const tenant = host.split('.')[0];
  if (/^[a-z0-9-]+\.wd\d+\.myworkdayjobs\.com$/.test(host)) {
    const site = /^[a-z]{2}-[a-z]{2}$/i.test(first) ? second : first;
    if (!validPart(site) || /^wd\d+$/i.test(tenant)) return null;
    return board('workday', 'Workday', tenant, origin + '/wday/cxs/' + tenant + '/' + site + '/jobs', origin + '/' + site, host + '/' + site);
  }
  if (/^[a-z0-9-]+\.icims\.com$/.test(host)) return board('icims', 'iCIMS', tenant, origin + '/jobs/search?ss=1&pr=0&in_iframe=1', origin);
  if (/^[a-z0-9-]+\.bamboohr\.com$/.test(host)) return board('bamboohr', 'BambooHR', tenant, origin + '/careers/list', origin);
  if (/^[a-z0-9-]+\.recruitee\.com$/.test(host)) return board('recruitee', 'Recruitee', tenant, origin + '/api/offers/');
  return null;
}

export const feeds = [
  ['himalayas', 'Himalayas', 'https://himalayas.app/jobs/api?limit=20'],
  ['jobicy', 'Jobicy', 'https://jobicy.com/api/v2/remote-jobs?count=50'],
  ['remoteok', 'Remote OK', 'https://remoteok.com/api'],
  ['arbeitnow', 'Arbeitnow', 'https://www.arbeitnow.com/api/job-board-api'],
  ['python', 'Python.org', 'https://www.python.org/jobs/feed/rss/'],
  ['wwr', 'We Work Remotely', 'https://weworkremotely.com/remote-jobs.rss'],
].map(([type,label,endpoint]) => ({ type, label, endpoint, key: 'feed:' + type, feed: true }));
