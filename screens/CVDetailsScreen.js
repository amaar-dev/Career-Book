import React from 'react';
import { Text, View } from 'react-native';
import Screen from '../components/Screen';
import { ui } from '../theme';
import { formatCVDate } from '../logic/cvVersions';

export default function CVDetailsScreen({ cv }) {
  if (!cv) {
    return (
      <Screen title="CV unavailable">
        <Text style={ui.body}>Go back to your library to choose a CV version.</Text>
      </Screen>
    );
  }

  const { summary, skills = [], projects = [] } = cv.content || {};
  return (
    <Screen title={cv.name} context={cv.sample ? 'Sample CV version' : undefined}>
      <View style={ui.panel}>
        <Text style={ui.eyebrow}>{cv.version}</Text>
        <Text style={ui.heading}>{cv.role || 'Role unspecified'}</Text>
        {!!cv.focus && <Text style={ui.body}>{cv.focus}</Text>}
        {!!cv.updatedAt && <Text style={ui.body}>Updated {formatCVDate(cv.updatedAt)}</Text>}
      </View>
      {!!summary && (
        <View style={ui.group}>
          <Text accessibilityRole="header" style={ui.heading}>Summary</Text>
          <Text style={ui.body}>{summary}</Text>
        </View>
      )}
      {skills.length > 0 && (
        <View style={ui.group}>
          <Text accessibilityRole="header" style={ui.heading}>Skills</Text>
          <Text style={ui.body}>{skills.join(' · ')}</Text>
        </View>
      )}
      {projects.length > 0 && (
        <View style={ui.group}>
          <Text accessibilityRole="header" style={ui.heading}>Projects</Text>
          {projects.map(project => (
            <View key={project.id || project.name} style={ui.panel}>
              <Text style={ui.strong}>{project.name}</Text>
              <Text style={ui.body}>{project.description}</Text>
            </View>
          ))}
        </View>
      )}
      {!summary && !skills.length && !projects.length && <Text style={ui.body}>This version has no CV content yet.</Text>}
    </Screen>
  );
}
