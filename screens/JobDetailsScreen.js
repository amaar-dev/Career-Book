import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import ActionButton from '../components/ActionButton';
import Screen from '../components/Screen';
import showPreviewAlert from '../previewAlert';
import { ui } from '../theme';

export default function JobDetailsScreen({ job, openPreparation }) {
  function previewDraft() {
    showPreviewAlert('Save as draft', 'In the full app, this adds the selected job to Draft Applications so you can return to it.');
  }

  function previewApplied() {
    showPreviewAlert('Mark as applied', 'After you submit to the employer, this records the application under Applied in Application Tracker.');
  }

  const footer = (
    <>
      <ActionButton primary label="Prepare application" onPress={() => openPreparation(job.id)} />
      <View style={styles.actions}>
        <ActionButton style={styles.half} label="Save as draft" onPress={previewDraft} />
        <ActionButton style={styles.half} label="Mark as applied" onPress={previewApplied} />
      </View>
    </>
  );

  return (
    <Screen title="Job details" context="Sample vacancy" footer={footer}>
      <View style={ui.panel}>
        <Text style={ui.eyebrow}>{job.company}</Text>
        <Text style={ui.heading}>{job.title}</Text>
        <Text style={ui.body}>{job.location}, {job.arrangement}, {job.schedule}</Text>
        <Text style={ui.body}>Source: {job.source}</Text>
        <Text style={ui.body}>Salary: Not provided</Text>
      </View>
      <View style={ui.group}>
        <Text style={ui.heading}>About the role</Text>
        <Text style={ui.body}>{job.description}</Text>
      </View>
      <View style={ui.group}>
        <Text style={ui.heading}>What to prepare</Text>
        <Text style={ui.body}>{job.requirements}</Text>
      </View>
      {!job.bookmarked && (
        <ActionButton
          label="Bookmark job"
          onPress={() => showPreviewAlert('Bookmark job', 'This would add the vacancy to Saved Jobs.')}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { ...ui.row, alignItems: 'stretch' },
  half: { flex: 1 },
});
