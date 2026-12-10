import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { transformFileSync } from '@babel/core';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { toggleSaved } from '../logic/search.js';

// Exercise the actual JSX with React Native Web, without a browser or any network access.
const require = createRequire(import.meta.url);
const modules = new Map();
function load(path) {
  const file = require.resolve(path);
  if (modules.has(file)) return modules.get(file);
  const out = {};
  const { code } = transformFileSync(file, {
    babelrc: false, configFile: false, presets: ['@babel/preset-react'],
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const dependencies = name => {
    if (name === 'react-native') return require('react-native-web');
    if (name === 'expo-file-system/legacy') return {};
    return name.startsWith('.') ? load(resolve(dirname(file), name)) : require(name);
  };
  new Function('require','exports',code)(dependencies, out);
  modules.set(file, out);
  return out;
}

const { default: Card, Heart } = load('../components/VacancyCard.js');
const { default: Filters } = load('../components/SearchFilters.js');
const { default: Search } = load('../screens/SearchScreen.js');
const { default: Saved } = load('../screens/SavedJobsScreen.js');
const { default: Details } = load('../screens/JobDetailsScreen.js');
const storage = load('../data/cache.js');
const job = { id:'board:1', title:'Python Engineer', company:'Test Co', source:'Ashby',
  sourceUrl:'https://jobs.ashbyhq.com/test/1', location:'Islamabad', arrangement:'Hybrid',
  publishedAt:Date.UTC(2026,10,12,12), description:'Example' };
const state = () => ({ ready:true, prefs:{ tags:[], query:'', days:0, all:false, onlyNew:false },
  saved:[], sample:false, cache:{jobs:[job]}, warning:'', progress:null });
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component,props));
function elements(tree) {
  if (!React.isValidElement(tree)) return [];
  return [tree, ...React.Children.toArray(tree.props.children).flatMap(elements)];
}

test('card heart, internal details and external link are independent actions', () => {
  let chosen, external;
  let saved = [];
  const props = {job, saved:false, toggle:item=>{saved=toggleSaved(saved,item);},openJob:item=>{chosen=item;}};
  const parts = elements(Card(props));
  const heart = parts.find(item=>item.type===Heart);
  Heart(heart.props).props.onPress();
  assert.equal(saved.length,1);
  assert.equal(chosen, undefined);
  assert.match(render(Card,{ ...props, saved:true }),/Unsave Python Engineer/);
  parts.find(item=>item.props.accessibilityLabel?.startsWith('View ')).props.onPress();
  assert.equal(chosen,job);
  globalThis.window={open: (...args)=>{external=args;}};
  try { parts.find(item=>item.props.accessibilityRole==='link').props.onPress(); }
  finally { delete globalThis.window; }
  assert.deepEqual(external,[job.sourceUrl,'_blank','noopener,noreferrer']);
  Heart({...heart.props,saved:true}).props.onPress();
  assert.equal(saved.length,0);
});

test('title input accepts a custom tag and exclusion without duplicating a built-in', () => {
  const search=state();
  search.prefs.query='python, PYTHON, data analyst, -senior';
  search.change=values=>Object.assign(search.prefs,values);
  elements(Filters({search})).find(el=>el.props.onSubmitEditing).props.onSubmitEditing();
  assert.deepEqual(search.prefs.tags,['Python','data analyst','-senior']);
  assert.equal(search.prefs.query,'');
  const select=elements(Filters({search})).find(el=>el.props.label==='7 days');
  select.props.onPress();
  assert.equal(search.prefs.days,7);
});

test('search, detail and saved screens render consistent posting metadata and saved state', () => {
  const search=state();
  search.saved=toggleSaved([],job);
  search.saved[0].notes='Prepare a CV';
  const html=render(Search,{search,samples:[]});
  for (const fragment of ['Title tags','24 hours','Python Engineer','12 Nov 2026','Islamabad','Unsave Python Engineer','Open posting']) assert.ok(html.includes(fragment),fragment);
  assert.match(render(Details,{job,search}), /Prepare a CV/);
  assert.match(render(Saved,{search}), /Prepare a CV/);
  search.prefs.tags=['sales'];
  assert.match(render(Search,{search,samples:[]}),/No matching titles/);
  search.saved=[];
  assert.match(render(Saved,{search}),/Tap the heart/);
});

test('failed refresh and genuine zero result display separately', () => {
  const search=state();
  search.cache.jobs=[];
  search.progress={succeeded:0,failed:[{name:'Source',message:'offline'}],stale:[]};
  assert.match(render(Search,{search,samples:[]}),/Refresh failed/);
  search.progress={succeeded:1,failed:[],stale:[]};
  assert.match(render(Search,{search,samples:[]}),/No vacancies returned/);
});

test('web persistence restores notes, saved snapshots, title tags and independent cache', async () => {
  const data=new Map();
  globalThis.window={localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}};
  try {
    const saved=toggleSaved([],job);
    saved[0].notes='My note';
    await storage.writeCache('saved', saved);
    await storage.writeCache('filters', {tags:['Engineer'],days:7});
    await storage.writeCache('vacancies', {jobs:[]});
    assert.deepEqual(await storage.readCache('saved'),saved);
    assert.deepEqual(await storage.readCache('filters'),{tags:['Engineer'],days:7});
    assert.deepEqual(await storage.readCache('vacancies'),{jobs:[]});
  } finally { delete globalThis.window; }
});

test('CV Library opens the selected stable version and distinguishes sample content', () => {
  const { default: Library } = load('../screens/CVLibraryScreen.js');
  const { default: CVDetails } = load('../screens/CVDetailsScreen.js');
  const { cvs, applications } = require('../data/samples.json');
  let selected;
  const props = { cvs, openCV: id => { selected = id; } };
  const cards = elements(Library(props)).filter(item => item.props.onPress);
  assert.equal(cards.length, cvs.length);
  for (const [index, card] of cards.entries()) {
    card.props.onPress();
    assert.equal(selected, cvs[index].id);
    const html = render(CVDetails, { cv: cvs.find(cv => cv.id === selected) });
    for (const label of [cvs[index].name, cvs[index].role, cvs[index].content.projects[0].name, 'Updated', 'Sample CV version']) {
      assert.ok(html.includes(label), label);
    }
    assert.ok(!html.includes(cvs[1 - index].content.projects[0].name));
  }
  assert.ok(applications.every(application => cvs.some(cv => cv.id === application.cvId)));
  assert.match(render(Library, { cvs: [] }), /no CV versions yet/);
  assert.match(render(CVDetails, {}), /CV unavailable/);
});

test('Prepare Application renders blank CV placeholders and gives jobs their own PDF filename', () => {
  const { default: Prepare } = load('../screens/PrepareApplicationScreen.js');
  const { default: Fields } = load('../components/CVDraftFields.js');
  const { newCV } = require('../logic/cvDrafts.js');
  const fixture = newCV(job);
  assert.equal(fixture.name, 'Python_Engineer_CV');
  const html = render(Prepare, { job, library: [] });
  for (const label of ['Python_Engineer_CV', 'Full name', 'Email address', 'LinkedIn', 'Add experience', 'Add education', 'Core skills', 'Download PDF']) {
    assert.ok(html.includes(label), label);
  }
  fixture.content.experience = [{ id:'a', from:'', to:'', jobTitle:'', companyName:'', description:'' }];
  fixture.content.education = [{ id:'b', from:'', to:'', schoolName:'', qualification:'', description:'' }];
  const filled = render(Fields, { cv:fixture, change:()=>{} });
  for (const label of ['Job title', 'Company name', 'School name', 'Degree, certificate or diploma', 'MM/YYYY']) assert.ok(filled.includes(label), label);
});

test('web PDF download uses the generated PDF blob and requested filename', async () => {
  const { downloadCV } = load('../data/downloadCV.js');
  const { newCV } = require('../logic/cvDrafts.js');
  const cv = newCV(job);
  cv.contact.fullName = 'Example Candidate';
  let clicked;
  const previous = globalThis.document;
  globalThis.document = {
    createElement: () => ({ click() { clicked = { href: this.href, name: this.download }; }, remove() {} }),
    body: { appendChild() {} },
  };
  try {
    assert.equal(await downloadCV(cv), true);
    assert.equal(clicked.name, 'Python_Engineer_CV.pdf');
    const file = await fetch(clicked.href);
    assert.equal(file.headers.get('content-type'), 'application/pdf');
    assert.match(await file.text(), /^%PDF-1\.4/);
  } finally {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  }
});

test('search, saved jobs, job details and draft cards hide trailing location tags', () => {
  const regions = { ...job, location: 'Remote, Warszawa, lower-silesian, kuyavian-pomeranian', arrangement: '' };
  const search = state();
  search.cache.jobs = [regions];
  search.saved = toggleSaved([], regions);
  const { default: DraftCard } = load('../components/JobCard.js');
  for (const html of [
    render(Search, { search, samples: [] }),
    render(Saved, { search }),
    render(Details, { job: regions, search }),
    render(DraftCard, { job: regions }),
  ]) {
    assert.match(html, /Remote · Warszawa/);
    assert.doesNotMatch(html, /lower-silesian|kuyavian-pomeranian/);
  }
});

test('application confirmation is explicit and history shows a read-only CV snapshot', () => {
  const { default: Confirm } = load('../screens/ConfirmApplicationScreen.js');
  const { default: Tracker } = load('../screens/ApplicationTrackerScreen.js');
  const { default: CVDetails } = load('../screens/CVDetailsScreen.js');
  const { newCV } = require('../logic/cvDrafts.js');
  const cv = { ...newCV(job), updatedAt: '2026-12-10T12:00:00Z' };
  let called = false;
  const html = render(Confirm, { job, cv, confirm: () => { called = true; } });
  assert.match(html, /Confirm I applied/);
  assert.match(html, /CV on your draft/);
  assert.equal(called, false);
  const saved = { job, jobId:job.id, status:'Awaiting response', submittedOn:cv.updatedAt, cvSnapshot:cv };
  assert.match(render(Tracker, { submissions:[saved], jobs:[], openApplication:()=>{} }), /View application/);
  const detail = render(CVDetails, { cv, readOnly:true, editCV:()=>{} });
  assert.match(detail, /CV recorded at submission/);
  assert.doesNotMatch(detail, /Edit CV/);
});

test('tracked applications open an editor with current status, comment, reply and the preserved CV', () => {
  const { default: Tracker } = load('../screens/ApplicationTrackerScreen.js');
  const { default: Application } = load('../screens/ApplicationDetailsScreen.js');
  const application = { job, jobId:job.id, submittedOn:'2026-12-10T11:00:00Z', status:'Interview', comment:'Meeting confirmed',
    cvSnapshot:{ id:'cv', name:'Technical CV' }, replyAttachment:{ id:'reply', name:'Invitation.pdf', size:240 } };
  const tracker = render(Tracker, { submissions:[application], jobs:[], openApplication:()=>{} });
  assert.match(tracker, /View application/);
  assert.match(tracker, /Interview/);
  const html = render(Application, { application, save:()=>{}, openCVSnapshot:()=>{} });
  for (const label of ['Interview', 'Meeting confirmed', 'Invitation.pdf', 'Download reply', 'Remove reply', 'Closed', 'Technical CV']) {
    assert.ok(html.includes(label), label);
  }
});
