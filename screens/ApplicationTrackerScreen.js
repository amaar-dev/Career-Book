import React, { useState } from 'react';
import { Text, View } from 'react-native';
import JobCard from '../components/JobCard';
import Screen from '../components/Screen';
import TrackerTabs from '../components/TrackerTabs';
import { formatCVDate } from '../logic/cvVersions';
import { ui } from '../theme';

export default function ApplicationTrackerScreen({ submissions, jobs, openApplication }) {
  const [activeTab, setActiveTab] = useState('Applied');
  const visible = activeTab === 'Applied'
    ? submissions
    : submissions.filter(application => application.status === activeTab);

  return (
    <Screen title="Application Tracker">
      <TrackerTabs activeTab={activeTab} onChange={setActiveTab} />
      <View style={ui.group}>
        <Text style={ui.body}>{activeTab === 'Applied' ? 'All submissions' : 'Waiting for an employer reply'}</Text>
        {!visible.length && <Text style={ui.body}>No applications here yet.</Text>}
        {visible.map(application => {
          const sample = !application.job;
          const snapshot = application.cvSnapshot;
          const job = application.job || jobs.find(item => item.id === application.jobId);
          if (!job) return null;
          return (
            <JobCard key={application.jobId} job={job}
              status={sample ? 'Sample · ' + application.status : application.status}
              detail={['Submitted ' + formatCVDate(application.submittedOn),
                sample ? '' : snapshot ? 'CV · ' + snapshot.name : 'No CV recorded'].filter(Boolean).join('\n')}
              action={!sample && openApplication ? 'View application' : undefined}
              onPress={!sample && openApplication ? () => openApplication(application) : undefined}
            />
          );
        })}
      </View>
    </Screen>
  );
}
