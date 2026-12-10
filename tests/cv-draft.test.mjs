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
