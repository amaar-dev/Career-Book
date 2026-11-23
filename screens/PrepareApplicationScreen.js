import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import ActionButton from '../components/ActionButton';
import Screen from '../components/Screen';
import showPreviewAlert from '../previewAlert';
import { colors, ui } from '../theme';

function ReadOnlyField({ label, value }) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={ui.strong}>{label}</Text>
      <Text style={styles.field}>{value}</Text>
    </View>
  );
}

export default function PrepareApplicationScreen({ job, draft, cv }) {
  const footer = (
    <ActionButton
      primary
      label="Save as draft"
      onPress={() => showPreviewAlert('Save as draft', 'Your CV choice and notes would be saved in Draft Applications.')}
    />
  );

  return (
    <Screen title="Prepare application" context="Read-only sample form" footer={footer}>
      <View style={styles.job}>
        <Text style={ui.eyebrow}>{job.company}</Text>
        <Text style={ui.heading}>{job.title}</Text>
      </View>
      <View style={styles.fields}>
        <ReadOnlyField label="CV version" value={cv ? `${cv.name} (${cv.version})` : 'Choose a named CV'} />
        <ReadOnlyField label="Preparation notes" value={draft?.notes ?? 'Add a note about how you’ll prepare.'} />
        <ReadOnlyField label="Next preparation step" value={draft?.nextStep ?? 'Add a next step for this vacancy.'} />
        <View style={styles.fieldGroup}>
          <Text style={ui.strong}>Preparation checklist</Text>
          <Text style={ui.body}>☐  Review CV for this role</Text>
          <Text style={ui.body}>☐  Check project link</Text>
        </View>
        <Text style={ui.body}>In preparation</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  job: { gap: 3 },
  fields: { gap: 13 },
  fieldGroup: { gap: 5 },
  field: { ...ui.body, ...ui.panel, paddingHorizontal: 12, paddingVertical: 9, color: colors.text },
});
