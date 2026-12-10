import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, ui } from '../theme';

export default function JobSources({ search }) {
  const [expanded, setExpanded] = useState(false);
  const [url, setUrl] = useState('');
  const [provider, setProvider] = useState('');
  const [message, setMessage] = useState('');
  function add() {
    const problem = search.addSource(url.trim(), provider.trim().toLowerCase());
    setMessage(problem || 'Added. Use Refresh to check this source.');
    if (!problem) {
      setUrl('');
      setProvider('');
    }
  }
  return (
    <View style={ui.group}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={styles.tap}>
        <Text style={styles.link}>{expanded ? 'Hide job sources' : 'Add a job source'}</Text>
      </Pressable>
      {expanded && (
        <View style={ui.panel}>
          <TextInput accessibilityLabel="Public careers URL" placeholder="Public careers URL"
            placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false}
            keyboardType="url" value={url} onChangeText={setUrl} style={styles.input} />
          <TextInput accessibilityLabel="Provider ID (optional)" placeholder="Provider ID (optional)"
            placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false}
            value={provider} onChangeText={setProvider} style={styles.input} />
          <Pressable accessibilityRole="button" onPress={add} style={styles.tap}>
            <Text style={styles.link}>Add source</Text>
          </Pressable>
          {!!message && <Text accessibilityLiveRegion="polite" style={ui.body}>{message}</Text>}
          {search.customSources?.map(entry => (
            <View key={entry.provider + entry.careers_url} style={ui.row}>
              <Text style={[ui.body, styles.name]}>{entry.name} · {entry.provider}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + entry.name}
                onPress={() => search.removeSource(entry)} style={styles.tap}>
                <Text style={styles.link}>Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { fontSize: 16, color: colors.text, backgroundColor: colors.raised, borderRadius: 7, minHeight: 44, paddingHorizontal: 10 },
  tap: { minHeight: 42, justifyContent: 'center' },
  link: { color: colors.orange, fontWeight: '600' },
  name: { flex: 1 },
});
