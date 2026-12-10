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

export const applicationStatuses = Object.freeze([
  'Applied', 'Awaiting response', 'Interview', 'Offer', 'Rejected', 'Withdrawn', 'Closed',
]);

export function updateSubmission(documents, jobId, changes) {
  const existing = documents.submissions.find(item => item.jobId === jobId);
  if (!existing) throw new Error('This application could not be found.');
  const { status, comment } = changes;
  if (!applicationStatuses.includes(status)) throw new Error('Choose an application status.');
  if (typeof comment !== 'string' || comment.length > 4000) throw new Error('Use up to 4,000 characters for the comment.');
  return {
    ...documents,
    submissions: documents.submissions.map(item => item.jobId === jobId ? {
      ...item, status, comment: comment.trim(),
      ...(changes.replyAttachment !== undefined ? { replyAttachment: changes.replyAttachment } : {}),
    } : item),
  };
}
