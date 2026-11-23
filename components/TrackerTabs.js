import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ui } from '../theme';

const tabs = ['Applied', 'Awaiting response'];

export default function TrackerTabs({ activeTab, onChange }) {
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {tabs.map((tab) => {
        const selected = activeTab === tab;
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onChange(tab)}
            style={[styles.tab, selected && ui.primary]}
          >
            <Text style={[ui.strong, styles.label, selected && ui.primaryText]}>{tab}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { ...ui.row, alignItems: 'stretch' },
  tab: { ...ui.button, flex: 1 },
  label: { textAlign: 'center' },
});
