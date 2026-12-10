import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import VacancyCard from '../components/VacancyCard';
import JobSources from '../components/JobSources';
import { CACHE_REFRESH_MS } from '../logic/refreshPolicy';
import SearchFilters from '../components/SearchFilters';
import { filterJobs, samePosting } from '../logic/search';
import { colors, ui } from '../theme';

function ScanSummary({ search }) {
  const { progress: p, cache, sample, refresh, stop } = search;
  const [expanded, setExpanded] = useState(false);
  if (sample) return <Text style={styles.small}>Example jobs only. Dates and companies are fictional.</Text>;
  const failed = p?.failed.length || 0;
  const offline = p && !p.busy && !p.succeeded && failed > 0;
  const staleCache = cache.lastSuccess && Date.now() - cache.lastSuccess >= CACHE_REFRESH_MS;
  const timing = cache.lastSuccess ? new Date(cache.lastSuccess).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }) : '';
  let message = timing ? 'Last update ' + timing : 'Ready to check sources';
  if (p?.busy) message = 'Checking sources · ' + p.checked + ' checked';
  else if (p?.stopped) message = 'Stopped · ' + p.checked + ' checked';
  else if (offline) message = 'Refresh failed' + (cache.jobs.length ? ' · Showing cached jobs' : '');
  else if (p) message = p.succeeded + ' sources updated';
  return (
    <View style={styles.summary}>
      <View style={styles.line}>
        <Text accessibilityLiveRegion="polite" style={[styles.small, styles.fill]}>{message}</Text>
        <Pressable accessibilityRole="button" onPress={p?.busy ? stop : refresh} style={styles.tap}>
          <Text style={styles.accent}>{p?.busy ? 'Stop' : 'Refresh ↻'}</Text>
        </Pressable>
      </View>
      {Boolean(timing) && <Text style={styles.small}>Last successful refresh · {timing}{staleCache ? ' · Cached results' : ''}</Text>}
      {Boolean(failed || p?.stale.length) && (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={styles.problem}>
          <Text style={styles.accent}>{[failed && failed + ' sources unavailable', p.stale.length && p.stale.length + ' directories offline'].filter(Boolean).join(' · ')} {expanded ? '−' : '+'}</Text>
          {expanded && <Text style={styles.small}>{[
            ...p.failed.map(f => f.name + ' — ' + f.message),
            p.stale.length ? 'Using available fallback lists for ' + p.stale.join(', ') + '.' : '',
          ].filter(Boolean).join('\n')}</Text>}
        </Pressable>
      )}
      {p?.unsaved && <Text style={styles.small}>Could not cache one or more directories.</Text>}
    </View>
  );
}

export default function SearchScreen({ search, samples, openJob }) {
  const { cache, prefs, ready, sample, saved, warning, progress } = search;
  const results = useMemo(() => filterJobs(sample ? samples : cache.jobs, sample ? { ...prefs, onlyNew: false } : prefs)
    .sort((a,b) => (b.publishedAt || 0) - (a.publishedAt || 0)), [cache.jobs, prefs, samples, sample]);
  const isEmpty = !sample && !cache.jobs.length;
  const noResults = !ready ? 'Opening your search…'
    : isEmpty && progress?.busy ? 'Waiting for the first vacancies…'
    : isEmpty && progress && !progress.succeeded && progress.failed.length ? 'No cached vacancies. Retry or browse sample jobs.'
    : isEmpty ? 'No vacancies returned yet. Refresh to check more boards.'
    : prefs.days ? 'No matches with a confirmed date in this period. Try Any time.'
    : 'No matching titles. Try another tag or clear your filters.';
  return (
    <FlatList style={styles.list} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
      data={results} initialNumToRender={6} windowSize={7} keyExtractor={job => job.id}
      ListHeaderComponent={
        <View style={styles.head}>
          <View style={styles.line}>
            <Text accessibilityRole="header" style={ui.title}>Search</Text>
            <Pressable accessibilityRole="button" onPress={() => search.setSample(!sample)} style={styles.tap}>
              <Text style={styles.accent}>{sample ? 'Show live jobs' : 'Try samples'}</Text>
            </Pressable>
          </View>
          {ready && <SearchFilters search={search} />}
          {ready && <ScanSummary search={search} />}
          {ready && !sample && <JobSources search={search} />}
          {Boolean(warning) && <Text accessibilityRole="alert" style={styles.small}>{warning}</Text>}
          <View style={styles.line}>
            <Text style={ui.heading}>{results.length} {sample ? 'sample ' : ''}{results.length === 1 ? 'job' : 'jobs'}</Text>
            {!sample && ready && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: prefs.onlyNew }}
              onPress={() => search.change({ onlyNew: !prefs.onlyNew })} style={styles.tap}>
              <Text style={prefs.onlyNew ? styles.accent : styles.small}>{prefs.onlyNew ? '✓ New only' : 'New only'}</Text>
            </Pressable>}
          </View>
        </View>
      }
      ListEmptyComponent={<Text style={ui.body}>{noResults}</Text>}
      ItemSeparatorComponent={() => <View style={styles.gap} />}
      renderItem={({ item }) => <VacancyCard job={item} saved={saved.some(record => samePosting(record, item))}
        toggle={search.toggle} openJob={openJob} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 }, content: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 36 },
  head: { gap: 12, paddingBottom: 10 }, line: { ...ui.row, justifyContent: 'space-between' },
  tap: { minHeight: 40, justifyContent: 'center' }, problem: { paddingVertical: 5, gap: 8 },
  fill: { flex: 1 }, small: { ...ui.body, fontSize: 13, lineHeight: 18 },
  accent: { color: colors.orange, fontSize: 14, fontWeight: '700' },
  summary: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 8 },
  gap: { height: 12 },
});
