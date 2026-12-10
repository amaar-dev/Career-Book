import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import ActionButton from '../components/ActionButton';
import { Heart, openPosting } from '../components/VacancyCard';
import Screen from '../components/Screen';
import { place, postingDate, samePosting } from '../logic/search';
import { colors, ui } from '../theme';

export default function JobDetailsScreen({ job, openPreparation, search, onMarkApplied, onViewSubmission }) {
  const saved = search.saved.find(item => samePosting(item, job));
  const footer = (
    <>
      {Boolean(job.sourceUrl) && (
        <ActionButton primary label="Open posting ↗" onPress={() => openPosting(job)} />
      )}
      {onViewSubmission
        ? <ActionButton label="View application" onPress={onViewSubmission} />
        : <>
            <ActionButton primary={!job.sourceUrl} label="Prepare application" onPress={() => openPreparation(job)} />
            {onMarkApplied && <ActionButton label="Mark as applied" onPress={onMarkApplied} />}
          </>}
    </>
  );
  return (
    <Screen title="Job details" context={job.sourceUrl ? job.source : 'Sample vacancy'} footer={footer}>
      <View style={ui.panel}>
        <View style={ui.row}>
          <Text style={[ui.eyebrow, styles.grow]}>{job.company}</Text>
          <Heart job={job} saved={Boolean(saved)} toggle={search.toggle} />
        </View>
        <Text style={ui.heading}>{job.title}</Text>
        <Text style={ui.body}>{[place(job), job.schedule].filter(Boolean).join(' · ')}</Text>
        <Text style={ui.body}>{job.publishedAt ? 'Posted ' + postingDate(job.publishedAt) : 'Posting date unavailable'}</Text>
        {Boolean(job.applyUrl && job.applyUrl !== job.sourceUrl) && (
          <ActionButton label="Open application ↗" onPress={() => openPosting({ sourceUrl: job.applyUrl })} />
        )}
      </View>
      {Boolean(search.warning) && <Text style={ui.body}>{search.warning}</Text>}
      {saved && (
        <View style={ui.group}>
          <Text style={ui.strong}>Saved {postingDate(saved.savedAt)}</Text>
          <TextInput multiline accessibilityLabel="Notes for this job" value={saved.notes}
            placeholder="Why save this job?" placeholderTextColor={colors.muted}
            onChangeText={notes => search.note(job, notes)} maxLength={1200} style={styles.note} />
        </View>
      )}
      <View style={ui.group}>
        <Text style={ui.heading}>About the role</Text>
        <Text style={ui.body}>{job.description || 'Open the original posting for the full description and requirements.'}</Text>
        {Boolean(job.sourceUrl && job.description) && <Text style={styles.caption}>Preview only. Check the original posting for full details and availability.</Text>}
      </View>
      {Boolean(job.requirements) && (
        <View style={ui.group}>
          <Text style={ui.heading}>What to prepare</Text>
          <Text style={ui.body}>{job.requirements}</Text>
        </View>
      )}
    </Screen>
  );
}
const styles = StyleSheet.create({
  grow: { flex: 1 },
  note: { ...ui.body, color: colors.text, textAlignVertical: 'top', backgroundColor: colors.surface,
    minHeight: 80, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  caption: { ...ui.body, fontSize: 13 },
});
