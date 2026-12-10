import test from 'node:test';
import assert from 'node:assert/strict';
import { copyCV, emptyDocuments, jobCVName, linkedinURL, newCV, restoreDocuments, storeCV, validateCV } from '../logic/cvDrafts.js';
import { createCVPDF, pdfFileName } from '../logic/cvPDF.js';

const vacancy = { id: 'job-a', title: 'Technical Sales (Outbound)', company: 'Example Company', sourceUrl: 'https://example.com/jobs/a' };
const sample = () => {
  const cv = newCV(vacancy);
  Object.assign(cv.contact, { fullName: 'Example Candidate', location: 'City, Country', email: 'name@example.com', linkedin: 'linkedin.com/in/example-candidate' });
  Object.assign(cv.content, {
    summary: 'Profile summary with qualifications and relevant experience.',
    skills: 'Communication: Present information clearly.\nTeamwork: Coordinate with colleagues.',
    experience: [{ id: 'job', companyName: 'Example Employer', jobTitle: 'Example Role', from: '2024', to: 'Present',
      description: 'First achievement.\nSecond achievement with a result.' }],
    education: [{ id: 'edu', schoolName: 'Example School', qualification: 'Example Degree', from: '2020', to: '2024', description: 'Relevant coursework.' }],
    tools: 'Tools: Example software',
  });
  return cv;
};
const asciiHex = value => Buffer.from(value, 'ascii').toString('hex');

test('a job draft is named, saved with the vacancy, and restored and edited without duplicate records', () => {
  const cv = newCV(vacancy);
  assert.equal(cv.name, 'Technical_Sales_Outbound_CV');
  assert.equal(cv.role, vacancy.title);
  assert.equal(cv.contact.email, '');
  assert.equal(cv.contact.linkedin, '');
  const snapshot = storeCV(emptyDocuments, cv, { job: vacancy, notes: 'review job', nextStep: 'draft CV' });
  const restored = restoreDocuments(JSON.parse(JSON.stringify(snapshot)));
  const loaded = newCV(vacancy, restored.versions[0]);
  assert.equal(loaded.id, cv.id);
  assert.equal(restored.drafts[0].job.sourceUrl, vacancy.sourceUrl);
  assert.equal(restored.drafts[0].nextStep, 'draft CV');
  loaded.contact.email = 'change@example.com';
  const edited = storeCV(restored, loaded, { job: vacancy });
  assert.equal(edited.versions.length, 1);
  assert.equal(edited.drafts.length, 1);
  assert.equal(edited.versions[0].contact.email, 'change@example.com');
  assert.equal(snapshot.versions[0].contact.email, '');
  assert.throws(() => restoreDocuments({ versions: [], drafts: restored.drafts }));
});

test('reusing an existing CV copies the content while keeping the source version independent', () => {
  const first = sample();
  const copied = copyCV(first, { title: 'Account Manager' });
  assert.equal(copied.name, jobCVName('Account Manager'));
  assert.notEqual(copied.id, first.id);
  copied.content.experience[0].companyName = 'Another employer';
  copied.contact.email = 'different@example.com';
  assert.equal(first.content.experience[0].companyName, 'Example Employer');
  assert.equal(first.contact.email, 'name@example.com');
});

test('PDF uses A4, text fields in reference order, and clickable contact links', () => {
  const pdf = createCVPDF(sample());
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /\/Count 1/);
  assert.match(pdf, /\/MediaBox \[0 0 595\.28 841\.89\]/);
  const sections = ['Profile', 'Core Skills', 'Professional Experience', 'Tools & Technical Skills', 'Education'];
  const positions = sections.map(title => pdf.indexOf(asciiHex(title)));
  assert.ok(positions[0] > 0 && positions.every((value, i) => !i || positions[i - 1] < value));
  assert.ok(pdf.includes(asciiHex('Example Employer: Example Role')));
  assert.ok(pdf.includes(asciiHex('2020 - 2024')));
  assert.ok(pdf.includes(asciiHex('Relevant coursework.')));
  assert.match(pdf, /\/URI \(mailto:name@example\.com\)/);
  assert.match(pdf, /\/URI \(https:\/\/www\.linkedin\.com\/in\/example-candidate\)/);
  assert.equal(pdfFileName(sample().name), 'Technical_Sales_Outbound_CV.pdf');
  const xref = Number(/startxref\n(\d+)/.exec(pdf)[1]);
  assert.equal(pdf.slice(xref, xref + 4), 'xref');
  const offsets = pdf.slice(xref).split('\n').slice(3).filter(line => /^\d{10} \d{5} n/.test(line));
  offsets.forEach((line, index) => assert.ok(pdf.slice(Number(line.slice(0, 10))).startsWith(`${index + 1} 0 obj`)));
});

test('long CV exports continue onto additional pages and incomplete fields give actionable errors', () => {
  const cv = sample();
  cv.content.experience[0].description = ('One achievement with detail.\n').repeat(140) + 'Final achievement';
  const pdf = createCVPDF(cv);
  assert.ok(Number(/\/Count (\d+)/.exec(pdf)[1]) > 1);
  assert.ok(pdf.includes(asciiHex('Final achievement')));
  assert.match(validateCV(newCV(vacancy), { forExport:true }), /full name/);
  cv.contact.email = 'invalid';
  assert.throws(() => createCVPDF(cv), /email/);
  cv.contact.email = '';
  cv.content.education[0].schoolName = '';
  assert.throws(() => createCVPDF(cv), /education/);
  assert.equal(linkedinURL('https://linkedin.com.example/in/test'), '');
});

test('confirmed submissions migrate older saves, clear the matching draft and preserve the exact CV', async () => {
  const { recordSubmission, submissionFor } = await import('../logic/submissions.js');
  const cv = sample();
  const olderSave = restoreDocuments({ versions: [], drafts: [] });
  assert.deepEqual(olderSave.submissions, []);
  const draft = storeCV(olderSave, cv, { job: vacancy, notes: 'Before submission' });
  assert.deepEqual(draft.submissions, []);
  const now = Date.UTC(2026, 11, 10, 12);
  const alias = { ...vacancy, id:'alias', sourceUrl:vacancy.sourceUrl + '?utm_campaign=jobs' };
  const submitted = recordSubmission(draft, alias, now);
  assert.equal(submitted.drafts.length, 0);
  const stored = restoreDocuments(JSON.parse(JSON.stringify(submitted)));
  const entry = submissionFor(stored.submissions, vacancy);
  assert.equal(entry.status, 'Awaiting response');
  assert.equal(entry.submittedOn, '2026-12-10T12:00:00.000Z');
  assert.equal(entry.notes, 'Before submission');
  assert.equal(entry.cvSnapshot.id, cv.id);
  assert.equal(recordSubmission(stored, vacancy), stored);
  const changed = newCV(null, stored.versions[0]);
  changed.contact.email = 'new@example.com';
  changed.content.experience[0].companyName = 'Different job';
  const updates = storeCV(stored, changed);
  assert.equal(updates.submissions[0].cvSnapshot.contact.email, cv.contact.email);
  assert.equal(updates.submissions[0].cvSnapshot.content.experience[0].companyName, cv.content.experience[0].companyName);
  assert.throws(() => storeCV(updates, changed, { job: vacancy }), /already recorded/);
});

test('confirming without a draft records no CV and leaves other drafts alone', async () => {
  const { recordSubmission } = await import('../logic/submissions.js');
  const doc = storeCV(emptyDocuments, sample(), { job: vacancy });
  const other = { ...vacancy, id:'other', sourceUrl:'https://example.com/jobs/other' };
  const submitted = recordSubmission(doc, other);
  assert.equal(submitted.drafts.length, 1);
  assert.equal(submitted.submissions[0].cvSnapshot, null);
});

test('application changes preserve submission date and CV, and support closing without deletion', async () => {
  const { recordSubmission, updateSubmission } = await import('../logic/submissions.js');
  const originalCV = sample();
  const prepared = storeCV(emptyDocuments, originalCV, { job: vacancy, notes:'Preparation note' });
  const original = recordSubmission(prepared, vacancy, Date.UTC(2026, 11, 10));
  const attachment = { id:'file-1', name:'reply.eml', size:42 };
  const edited = updateSubmission(original, vacancy.id, { status:'Interview', comment:'  Interview scheduled.  ', replyAttachment:attachment });
  const [persisted] = restoreDocuments(JSON.parse(JSON.stringify(edited))).submissions;
  assert.equal(persisted.status, 'Interview');
  assert.equal(persisted.comment, 'Interview scheduled.');
  assert.equal(persisted.notes, 'Preparation note');
  assert.equal(persisted.submittedOn, original.submissions[0].submittedOn);
  assert.deepEqual(persisted.cvSnapshot, original.submissions[0].cvSnapshot);
  assert.deepEqual(persisted.replyAttachment, attachment);
  const closed = updateSubmission(edited, vacancy.id, { status:'Closed', comment:'Position filled' });
  assert.equal(closed.submissions.length, 1);
  assert.equal(closed.submissions[0].status, 'Closed');
  assert.deepEqual(closed.submissions[0].replyAttachment, attachment);
  const removed = updateSubmission(closed, vacancy.id, { status:'Closed', comment:'Position filled', replyAttachment:null });
  assert.equal(removed.submissions[0].replyAttachment, null);
  assert.throws(() => updateSubmission(original, vacancy.id, { status:'bogus', comment:'' }), /status/);
  assert.throws(() => updateSubmission(original, 'missing', { status:'Applied', comment:'' }), /not be found/);
});
