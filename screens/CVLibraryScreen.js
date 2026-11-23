import React from 'react';
import { Text, View } from 'react-native';
import Screen from '../components/Screen';
import { ui } from '../theme';

export default function CVLibraryScreen({ cvs }) {
  return (
    <Screen title="CV Library" context="Sample CV versions">
      {cvs.map((cv) => (
        <View key={cv.id} style={ui.panel}>
          <Text style={ui.eyebrow}>{cv.version}</Text>
          <Text style={ui.heading}>{cv.name}</Text>
          <Text style={ui.body}>{cv.focus}</Text>
        </View>
      ))}
    </Screen>
  );
}
