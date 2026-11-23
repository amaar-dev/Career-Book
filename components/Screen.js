import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ui } from '../theme';

export default function Screen({ title, context, children, footer }) {
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={ui.group}>
          <Text accessibilityRole="header" style={ui.title}>{title}</Text>
          {context && <Text style={ui.body}>{context}</Text>}
        </View>
        {children}
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 20, paddingBottom: 28, gap: 20 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 8 },
});
