import React from 'react';
import { Pressable, Text } from 'react-native';
import Screen from '../components/Screen';
import { ui } from '../theme';
import { formatCVDate } from '../logic/cvVersions';

export default function CVLibraryScreen({ cvs, openCV }) {
  return (
    <Screen title="CV Library">
      {cvs.length === 0 && <Text style={ui.body}>Your library has no CV versions yet.</Text>}
      {cvs.map(cv => (
        <Pressable
          key={cv.id}
          accessibilityRole="button"
          accessibilityLabel={`View ${cv.name}, ${cv.version}`}
          onPress={() => openCV(cv.id)}
          style={({ pressed }) => [ui.panel, pressed && ui.pressed]}
        >
          <Text style={ui.eyebrow}>{cv.sample ? `Sample · ${cv.version}` : cv.version}</Text>
          <Text style={ui.heading}>{cv.name}</Text>
          <Text style={ui.body}>{cv.role || cv.focus}</Text>
          {!!cv.updatedAt && <Text style={ui.body}>Updated {formatCVDate(cv.updatedAt)}</Text>}
        </Pressable>
      ))}
    </Screen>
  );
}
