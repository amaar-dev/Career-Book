import React from 'react';
import { Pressable, Text } from 'react-native';
import { ui } from '../theme';

export default function ActionButton({ label, onPress, primary = false, style }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [ui.button, primary && ui.primary, style, pressed && ui.pressed]}
    >
      <Text style={[ui.strong, primary && ui.primaryText]}>{label}</Text>
    </Pressable>
  );
}
