import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, ui } from '../theme';

const examples = ['Machine learning', 'Python', 'Scikit', 'Sales', 'Engineer'];
const periods = [[0, 'Any time'], [1, '24 hours'], [7, '7 days'], [30, '30 days']];

function Pill({ label, active, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
      style={({ pressed }) => [styles.pill, active && styles.active, pressed && ui.pressed]}>
      <Text style={[styles.pillText, active && ui.primaryText]}>{label}</Text>
    </Pressable>
  );
}

export default function SearchFilters({ search }) {
  const { prefs, change, reset } = search;
  const { tags, query, days, all } = prefs;
  const toggle = term => change({ tags: tags.includes(term) ? tags.filter(t => t !== term) : [...tags, term] });
  function add() {
    const next = [...tags];
    for (const input of query.split(',')) {
      const word = input.trim();
      if (!word || word === '-') continue;
      const label = examples.find(e => e.toLowerCase() === word.toLowerCase()) || word;
      if (!next.some(t => t.toLowerCase() === label.toLowerCase())) next.push(label);
    }
    change({ tags: next, query: '' });
  }
  const choices = [...tags, ...examples.filter(tag => !tags.includes(tag))];
  return (
    <View style={styles.body}>
      <View style={styles.box}>
        <TextInput
          accessibilityLabel="Search job titles" value={query} onChangeText={value => change({ query: value.replace(/^−/, '-') })}
          placeholder="Search job titles…" placeholderTextColor={colors.muted} maxLength={90}
          autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={add}
          selectionColor={colors.orange} style={styles.input}
        />
        <Pressable accessibilityRole="button" disabled={!query.trim()} onPress={add} style={styles.add}>
          <Text style={[styles.action, !query.trim() && styles.dim]}>+ Tag</Text>
        </Pressable>
      </View>
      <View style={styles.line}>
        <Text style={styles.label}>Title tags</Text>
        {tags.filter(t => !t.startsWith('-')).length > 1 && (
          <Pressable accessibilityRole="button" hitSlop={9} onPress={() => change({ all: !all })}>
            <Text style={styles.action}>{all ? 'Match all' : 'Match any'} ⇄</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" hitSlop={9} onPress={reset}><Text style={styles.action}>Clear</Text></Pressable>
      </View>
      <View style={styles.wrap}>
        {choices.map(tag => <Pill key={tag} label={tag + (tags.includes(tag) ? ' ×' : '')}
          active={tags.includes(tag)} onPress={() => toggle(tag)} />)}
      </View>
      {Boolean(query) && <Text style={styles.hint}>Add a phrase as a tag. Use − before a word to exclude it.</Text>}
      <Text style={styles.label}>Date posted</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.periods}>
        {periods.map(([value, label]) => <Pill key={value} label={label} active={days === value}
          onPress={() => change({ days: value })} />)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10 }, line: { ...ui.row, justifyContent: 'space-between' },
  box: { ...ui.row, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingLeft: 13 },
  input: { flex: 1, minWidth: 0, minHeight: 50, color: colors.text, fontSize: 16, paddingVertical: 9 },
  add: { minHeight: 48, paddingHorizontal: 13, justifyContent: 'center' },
  label: { ...ui.strong, fontSize: 14 }, hint: { ...ui.body, fontSize: 13, lineHeight: 18 },
  action: { color: colors.orange, fontWeight: '700', fontSize: 14 }, dim: { color: colors.muted },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, periods: { gap: 6 },
  pill: { minHeight: 37, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 19,
    backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.border },
  active: { backgroundColor: colors.orange, borderColor: colors.orange },
  pillText: { fontSize: 13, color: colors.text, fontWeight: '600' },
});
