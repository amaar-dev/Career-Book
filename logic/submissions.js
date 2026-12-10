import { samePosting } from './search.js';

export function submissionFor(submissions, job) {
  return job ? submissions.find(entry => samePosting(entry.job, job)) : undefined;
}

export function recordSubmission(documents, job, now = Date.now()) {
  if (!job?.id || !job.title) throw new Error('Choose a job before recording an application.');
  const submissions = documents.submissions || [];
  if (submissionFor(submissions, job)) return documents;

  const draft = documents.drafts.find(item => samePosting(item.job, job));
  const cv = draft ? documents.versions.find(item => item.id === draft.cvId) : undefined;
  const entry = {
    jobId: job.id,
    job: { ...job },
    status: 'Awaiting response',
    submittedOn: new Date(now).toISOString(),
    cvSnapshot: cv ? JSON.parse(JSON.stringify(cv)) : null,
    notes: draft?.notes || '',
  };
  return {
    ...documents,
    drafts: documents.drafts.filter(item => !samePosting(item.job, job)),
    submissions: [entry, ...submissions],
  };
}
