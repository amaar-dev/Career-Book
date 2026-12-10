import React from 'react';
import { Text } from 'react-native';
import { ui } from '../theme';
import JobCard from '../components/JobCard';
import Screen from '../components/Screen';

export default function DraftApplicationsScreen({ drafts, jobs, openPreparation }) {
  return (
    <Screen title="Draft Applications" context="Continue preparing an application">
      {!drafts.length && <Text style={ui.body}>Nothing saved for preparation yet.</Text>}
      {drafts.map((draft) => (
        <JobCard
          key={draft.jobId}
          job={draft.job || jobs.find((job) => job.id === draft.jobId)}
          status={draft.job ? draft.status : 'Sample draft'}
          detail={draft.nextStep}
          action="Continue preparation"
          onPress={() => openPreparation(draft.jobId)}
        />
      ))}
    </Screen>
  );
}
