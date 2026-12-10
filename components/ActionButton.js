import React from 'react';
import { Pressable, Text } from 'react-native';
import { ui } from '../theme';

export default function ActionButton({ label, onPress, primary = false, style, disabled = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [ui.button, primary && ui.primary, style, disabled && ui.pressed, pressed && ui.pressed]}
    >
      <Text style={[ui.strong, primary && ui.primaryText]}>{label}</Text>
    </Pressable>
  );
}
