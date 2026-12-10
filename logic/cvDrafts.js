import { samePosting } from './search.js';
import { submissionFor } from './submissions.js';

export const CV_STORAGE_KEY = 'career-documents-v1';
export const emptyDocuments = { versions: [], drafts: [], submissions: [] };
export const experienceFields = ['from', 'to', 'jobTitle', 'companyName', 'description'];
export const educationFields = ['from', 'to', 'schoolName', 'qualification', 'description'];
export const projectFields = ['name', 'description'];

export function newRow(fields) {
  return { id: makeId(), ...Object.fromEntries(fields.map(field => [field, ''])) };
}

function makeId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

export function jobCVName(title) {
  const base = String(title || '').trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 120);
  return base ? base + '_CV' : 'My_CV';
}

const tidy = value => typeof value === 'string' ? value.trim() : '';
const sections = {
  experience: experienceFields,
  education: educationFields,
  projects: projectFields,
};

export function newCV(job, existing) {
  const contact = existing?.contact || {};
  const content = existing?.content || {};
  return {
    id: existing?.id || makeId(),
    name: existing?.name || (job ? jobCVName(job.title) : ''),
    role: existing?.role || job?.title || '',
    contact: { fullName: '', email: '', linkedin: '', location: '', ...contact },
    content: {
      summary: tidy(content.summary),
      skills: Array.isArray(content.skills) ? content.skills.join('\n') : tidy(content.skills),
      tools: tidy(content.tools),
      ...Object.fromEntries(Object.entries(sections).map(([key, fields]) => [
        key, (content[key] || []).map(row => ({ id: row.id || makeId(), ...Object.fromEntries(fields.map(field => [field, tidy(row[field])])) })),
      ])),
    },
  };
}

export function copyCV(version, job) {
  const copy = newCV(job, version);
  return { ...copy, id: makeId(), name: jobCVName(job?.title), role: job?.title || copy.role };
}

export function linkedinURL(value) {
  const input = tidy(value);
  if (!input) return '';
  const match = /^(?:https:\/\/)?((?:[a-z]{2,3}\.|www\.)?linkedin\.com)\/(in|pub)\/([\w%./-]+)\/?(?:[?#][^\s]*)?$/i.exec(input);
  return match ? 'https://www.linkedin.com/' + match[2].toLowerCase() + '/' + match[3].replace(/\/+$/, '') : '';
}

export function validateCV(cv, { forExport = false } = {}) {
  if (!tidy(cv.name)) return 'Enter a CV name.';
  if (forExport && !tidy(cv.contact.fullName)) return 'Enter your full name before downloading the PDF.';
  if (tidy(cv.contact.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tidy(cv.contact.email))) {
    return 'Enter a valid email address, or leave the field empty.';
  }
  if (tidy(cv.contact.linkedin) && !linkedinURL(cv.contact.linkedin)) {
    return 'Enter a LinkedIn profile URL, or leave the field empty.';
  }
  for (const [section, fields, required, label] of [
    ['experience', experienceFields, ['jobTitle', 'companyName'], 'work experience'],
    ['education', educationFields, ['schoolName', 'qualification'], 'education'],
    ['projects', projectFields, ['name'], 'project'],
  ]) {
    if ((cv.content[section] || []).some(row => fields.some(f => tidy(row[f])) && required.some(f => !tidy(row[f])))) {
      return `Complete the headings for each ${label} entry, or remove the incomplete entry.`;
    }
  }
  return '';
}

export function storeCV(documents, cv, { job, notes, nextStep, now = Date.now() } = {}) {
  if (job && submissionFor(documents.submissions || [], job)) throw new Error('This application is already recorded in the tracker.');
  const nameError = tidy(cv.name) ? '' : 'Enter a CV name.';
  if (nameError) throw new Error(nameError);
  const previous = documents.versions.find(version => version.id === cv.id);
  const version = {
    ...cv, name: tidy(cv.name), role: tidy(cv.role), version: previous?.version || 'Draft',
    updatedAt: new Date(now).toISOString(), sample: false,
    contact: Object.fromEntries(Object.entries(cv.contact).map(([key, value]) => [key, tidy(value)])),
  };
  const versions = previous ? documents.versions.map(item => item.id === cv.id ? version : item) : [version, ...documents.versions];
  if (!job) return { ...documents, versions };
  const draft = {
    jobId: job.id, job: { ...job }, cvId: cv.id, status: 'In preparation',
    notes: tidy(notes), nextStep: tidy(nextStep),
  };
  return { ...documents, versions, drafts: [draft, ...documents.drafts.filter(item => !samePosting(item.job, job))] };
}

export function restoreDocuments(raw) {
  if (raw === null) return emptyDocuments;
  if (!Array.isArray(raw?.versions) || !Array.isArray(raw?.drafts)
      || raw.versions.some(item => !item?.id || typeof item.name !== 'string' || !item.contact || !item.content)
      || raw.drafts.some(item => !item?.job?.id || item.jobId !== item.job.id || !raw.versions.some(cv => cv.id === item.cvId))) {
    throw new Error('Saved CV data could not be read');
  }
  const submissions = raw.submissions === undefined ? [] : raw.submissions;
  if (!Array.isArray(submissions) || submissions.some(item =>
    !item?.job?.id || item.jobId !== item.job.id || typeof item.submittedOn !== 'string'
    || !Number.isFinite(Date.parse(item.submittedOn)))) {
    throw new Error('Saved applications could not be read');
  }
  return { ...raw, submissions };
}
