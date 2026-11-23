import React from 'react';
import JobCard from '../components/JobCard';
import Screen from '../components/Screen';

export default function DraftApplicationsScreen({ drafts, jobs, openPreparation }) {
  return (
    <Screen title="Draft Applications" context="Sample drafts you can return to">
      {drafts.map((draft) => (
        <JobCard
          key={draft.jobId}
          job={jobs.find((job) => job.id === draft.jobId)}
          status={draft.status}
          detail={draft.nextStep}
          action="Continue preparation"
          onPress={() => openPreparation(draft.jobId)}
        />
      ))}
    </Screen>
  );
}
