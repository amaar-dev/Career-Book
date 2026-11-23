import React, { useState } from 'react';
import { Text, View } from 'react-native';
import JobCard from '../components/JobCard';
import Screen from '../components/Screen';
import TrackerTabs from '../components/TrackerTabs';
import { ui } from '../theme';

export default function ApplicationTrackerScreen({ submissions, jobs }) {
  const [activeTab, setActiveTab] = useState('Applied');
  const visible = activeTab === 'Applied'
    ? submissions
    : submissions.filter((application) => application.status === activeTab);

  return (
    <Screen title="Application Tracker" context="Sample submissions">
      <TrackerTabs activeTab={activeTab} onChange={setActiveTab} />
      <View style={ui.group}>
        <Text style={ui.body}>{activeTab === 'Applied' ? 'All submissions' : 'Waiting for an employer reply'}</Text>
        {visible.map((application) => (
          <JobCard
            key={application.jobId}
            job={jobs.find((job) => job.id === application.jobId)}
            status={application.status}
            detail={`Submitted ${application.submittedOn}`}
          />
        ))}
      </View>
    </Screen>
  );
}
