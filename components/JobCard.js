import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { place } from '../logic/search';
import { colors, ui } from '../theme';

export default function JobCard({ job, status, detail, action, onPress }) {
  const content = (
    <>
      <Text style={ui.eyebrow}>{job.company}</Text>
      <Text style={ui.heading}>{job.title}</Text>
      <Text style={ui.body} numberOfLines={1}>{place(job)}</Text>
      {status && <Text style={ui.strong}>{status}</Text>}
      {detail && <Text style={ui.body}>{detail}</Text>}
      {action && <Text style={styles.action}>{action}  ›</Text>}
    </>
  );

  if (!onPress) {
    return <View style={ui.panel}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={action}
      onPress={onPress}
      style={({ pressed }) => [ui.panel, pressed && ui.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { color: colors.orange, fontSize: 15, fontWeight: '700', marginTop: 4 },
});
