import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import JobCard from '../components/JobCard';
import Screen from '../components/Screen';
import { colors, ui } from '../theme';

export default function SearchScreen({ jobs, openJob }) {
  return (
    <Screen title="Search" context="Sample vacancies">
      <View style={styles.searchBar} accessibilityLabel="Search, sort and filter preview">
        <Text style={styles.placeholder}>Search job titles…</Text>
        <Text style={styles.control}>Sort</Text>
        <Text style={styles.control}>Filters</Text>
      </View>
      <View style={ui.group}>
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} detail={job.source} action="View job details" onPress={() => openJob(job.id)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchBar: { ...ui.row, ...ui.panel, borderRadius: 21, gap: 6, padding: 10 },
  placeholder: { ...ui.body, flex: 1, paddingLeft: 4 },
  control: { ...ui.strong, backgroundColor: colors.raised, borderRadius: 13, paddingHorizontal: 9, paddingVertical: 7 },
});
