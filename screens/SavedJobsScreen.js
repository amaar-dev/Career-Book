import React from 'react';
import { Text } from 'react-native';
import VacancyCard from '../components/VacancyCard';
import Screen from '../components/Screen';
import { ui } from '../theme';

export default function SavedJobsScreen({ search, openJob }) {
  return (
    <Screen title="Saved Jobs" context={search.ready ? 'Saved on this device' : 'Opening your shortlist…'}>
      {Boolean(search.warning) && <Text style={ui.body}>{search.warning}</Text>}
      {search.ready && !search.saved.length && <Text style={ui.body}>Tap the heart beside a vacancy in Search to save it here.</Text>}
      {search.saved.map(job => (
        <VacancyCard key={job.id} job={job} saved showSavedDate toggle={search.toggle} openJob={openJob} />
      ))}
    </Screen>
  );
}
