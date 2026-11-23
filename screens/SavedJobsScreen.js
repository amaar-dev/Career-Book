import React from 'react';
import { View } from 'react-native';
import JobCard from '../components/JobCard';
import Screen from '../components/Screen';
import { ui } from '../theme';

export default function SavedJobsScreen({ jobs, openJob }) {
  return (
    <Screen title="Saved Jobs" context="Sample bookmarks">
      <View style={ui.group}>
        {jobs.filter((job) => job.bookmarked).map((job) => (
          <JobCard key={job.id} job={job} action="View job details" onPress={() => openJob(job.id)} />
        ))}
      </View>
    </Screen>
  );
}
