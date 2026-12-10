import React from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { place, postingDate, publicLink } from '../logic/search';
import { colors, ui } from '../theme';

export function openPosting(job) {
  const link = publicLink(job.sourceUrl) || publicLink(job.applyUrl);
  if (!link) return;
  if (Platform.OS === 'web') {
    window.open(link, '_blank', 'noopener,noreferrer');
    return;
  }
  Linking.openURL(link).catch(() => Alert.alert('Link unavailable', 'Try again or open the listing later.'));
}

export function Heart({ job, saved, toggle }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={(saved ? 'Unsave ' : 'Save ') + job.title + ' at ' + job.company}
      accessibilityState={{ selected: saved }}
      onPress={() => toggle(job)}
      style={({ pressed }) => [styles.heart, saved && styles.selected, pressed && ui.pressed]}
    >
      <Text style={[styles.symbol, saved && styles.pink]}>{saved ? '♥︎' : '♡'}</Text>
    </Pressable>
  );
}

export default function VacancyCard({ job, saved, toggle, openJob, showSavedDate = false }) {
  return (
    <View style={styles.card}>
      <Heart job={job} saved={saved} toggle={toggle} />
      <View style={styles.copy}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'View ' + job.title + ' at ' + job.company}
          onPress={() => openJob(job)}
          style={({ pressed }) => pressed && ui.pressed}
        >
          <Text style={styles.title}>{job.title}</Text>
          <Text style={styles.company}>{job.company}</Text>
        </Pressable>
        <View style={styles.links}>
          {job.sourceUrl ? (
            <Pressable accessibilityRole="link" accessibilityLabel={'Open posting at ' + job.company}
              hitSlop={4} onPress={() => openPosting(job)} style={styles.link}>
              <Text style={styles.external}>Open posting ↗</Text>
            </Pressable>
          ) : <Text style={styles.small}>Sample vacancy</Text>}
          {job.sourceUrl && (job.source === 'Himalayas' ? (
            <Pressable accessibilityRole="link" accessibilityLabel="Visit Himalayas, the vacancy source"
              hitSlop={4} onPress={() => openPosting({ sourceUrl: 'https://himalayas.app' })} style={styles.link}>
              <Text style={styles.external}>Himalayas ↗</Text>
            </Pressable>
          ) : <Text style={styles.small}>{job.source}</Text>)}
          {job.isNew && !showSavedDate && <Text style={styles.badge}>NEW</Text>}
        </View>
        {showSavedDate && <Text style={styles.small}>Saved {postingDate(job.savedAt)}</Text>}
        {showSavedDate && Boolean(job.notes) && <Text numberOfLines={2} style={ui.body}>{job.notes}</Text>}
        <View style={styles.meta}>
          <Text style={styles.date}>{postingDate(job.publishedAt)}</Text>
          <Text style={styles.location} numberOfLines={1}>{place(job)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...ui.panel, flexDirection: 'row', alignItems: 'flex-start', padding: 14, paddingLeft: 7, gap: 6 },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  heart: { width: 44, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: '#40262E' },
  symbol: { fontSize: 29, lineHeight: 35, color: colors.muted },
  pink: { color: '#FF85AD' },
  title: { ...ui.heading, fontSize: 18, lineHeight: 23 },
  company: { ...ui.body, marginTop: 3 },
  links: { ...ui.row, flexWrap: 'wrap', gap: 7, minHeight: 36 },
  link: { justifyContent: 'center', minHeight: 37 },
  external: { color: colors.orange, fontSize: 14, fontWeight: '700' },
  badge: { color: '#B9E5BC', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  small: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10,
    paddingTop: 10, marginTop: 3, borderTopWidth: 1, borderColor: colors.border },
  date: { color: colors.muted, fontSize: 12, lineHeight: 17, maxWidth: '46%' },
  location: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 17, textAlign: 'right' },
});
