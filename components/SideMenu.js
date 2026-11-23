import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, ui } from '../theme';

export default function SideMenu({ pages, currentPage, onNavigate, onDismiss }) {
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(width * 0.78, 300);
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(slide, {
      toValue: 1,
      duration: 200,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [slide]);

  const translateX = slide.interpolate({ inputRange: [0, 1], outputRange: [-drawerWidth, 0] });

  return (
    <View style={styles.overlay} accessibilityViewIsModal testID="navigation-overlay">
      <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Dismiss menu" style={styles.scrim} />
      <Animated.View style={[styles.drawer, { width: drawerWidth, transform: [{ translateX }] }]}>
        <ScrollView contentContainerStyle={styles.items}>
          {pages.map((page) => {
            const selected = page.id === currentPage;
            return (
              <Pressable
                key={page.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onNavigate(page.id)}
                style={({ pressed }) => [styles.item, selected && styles.selected, pressed && ui.pressed]}
              >
                <Text style={[ui.strong, selected && styles.selectedText]}>{page.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1, overflow: 'hidden' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.65)' },
  drawer: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: colors.surface, borderRightWidth: 1, borderColor: colors.border },
  items: { gap: 6, padding: 12 },
  item: { minHeight: 49, justifyContent: 'center', paddingHorizontal: 13, paddingVertical: 10, borderRadius: 10 },
  selected: { backgroundColor: colors.orange },
  selectedText: { color: colors.ink },
});
