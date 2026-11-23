import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Screen from '../components/Screen';
import { colors, ui } from '../theme';

const shortcuts = [
  { id: 'search', title: 'Find jobs', detail: 'Browse vacancies by role and location.' },
  { id: 'drafts', title: 'Continue preparing', detail: 'Pick up your CV and notes for a draft.' },
  { id: 'saved', title: 'Return to saved jobs', detail: 'Revisit vacancies you’ve bookmarked.' },
];

export default function HomeScreen({ navigate }) {
  return (
    <Screen title="Career Book" context="Find vacancies and pick up the applications you’re preparing.">
      <View style={ui.group}>
        {shortcuts.map((shortcut, index) => (
          <Pressable
            key={shortcut.id}
            accessibilityRole="button"
            onPress={() => navigate(shortcut.id)}
            style={({ pressed }) => [ui.panel, styles.shortcut, index === 0 && styles.featured, pressed && ui.pressed]}
          >
            <View style={styles.copy}>
              <Text style={ui.heading}>{shortcut.title}</Text>
              <Text style={ui.body}>{shortcut.detail}</Text>
            </View>
            <Text accessible={false} style={styles.arrow}>›</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  shortcut: { ...ui.row, minHeight: 84 },
  featured: { backgroundColor: '#322216', borderColor: '#875730' },
  copy: { flex: 1, gap: 5 },
  arrow: { color: colors.orange, fontSize: 28 },
});
