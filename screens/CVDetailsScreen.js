import React, { useState } from 'react';
import { Text, View } from 'react-native';
import ActionButton from '../components/ActionButton';
import { downloadCV } from '../data/downloadCV';
import Screen from '../components/Screen';
import { ui } from '../theme';
import { formatCVDate } from '../logic/cvVersions';

export default function CVDetailsScreen({ cv, editCV, readOnly = false }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function exportPDF() {
    setBusy(true);
    setMessage('');
    try {
      if (await downloadCV(cv)) setMessage('PDF exported.');
    } catch (error) {
      setMessage(error.message || 'The PDF could not be exported.');
    } finally {
      setBusy(false);
    }
  }
  if (!cv) {
    return (
      <Screen title="CV unavailable">
        <Text style={ui.body}>Go back to your library to choose a CV version.</Text>
      </Screen>
    );
  }

  const { summary, skills = [], tools, experience = [], education = [], projects = [] } = cv.content || {};
  const skillText = Array.isArray(skills) ? skills.join(' · ') : skills;
  const contact = [cv.contact?.fullName, cv.contact?.location, cv.contact?.email, cv.contact?.linkedin].filter(Boolean);
  const footer = cv.sample ? null : (
    <>
      {!readOnly && editCV && <ActionButton label="Edit CV" onPress={() => editCV(cv.id)} />}
      <ActionButton primary label={busy ? 'Exporting…' : 'Download PDF'} disabled={busy} onPress={exportPDF} />
      {!!message && <Text accessibilityLiveRegion="polite" style={ui.body}>{message}</Text>}
    </>
  );
  return (
    <Screen title={cv.name} context={cv.sample ? 'Sample CV version' : readOnly ? 'CV recorded at submission' : undefined} footer={footer}>
      <View style={ui.panel}>
        <Text style={ui.eyebrow}>{cv.version}</Text>
        <Text style={ui.heading}>{cv.role || 'Role unspecified'}</Text>
        {!!cv.focus && <Text style={ui.body}>{cv.focus}</Text>}
        {!!cv.updatedAt && <Text style={ui.body}>Updated {formatCVDate(cv.updatedAt)}</Text>}
      </View>
      {contact.length > 0 && <Text style={ui.body}>{contact.join(' · ')}</Text>}
      {!!summary && (
        <View style={ui.group}>
          <Text accessibilityRole="header" style={ui.heading}>Summary</Text>
          <Text style={ui.body}>{summary}</Text>
        </View>
      )}
      {!!skillText && (
        <View style={ui.group}>
          <Text accessibilityRole="header" style={ui.heading}>Skills</Text>
          <Text style={ui.body}>{skillText}</Text>
        </View>
      )}
      {[
        ['Professional experience', experience, ['companyName', 'jobTitle']],
        ['Education', education, ['schoolName', 'qualification']],
      ].map(([title, rows, headings]) => rows.some(row => headings.some(key => row[key])) && (
        <View key={title} style={ui.group}>
          <Text accessibilityRole="header" style={ui.heading}>{title}</Text>
          {rows.filter(row => headings.some(key => row[key])).map(row => (
            <View key={row.id} style={ui.panel}>
              <Text style={ui.strong}>{headings.map(key => row[key]).filter(Boolean).join(' · ')}</Text>
              {!!(row.from || row.to) && <Text style={ui.body}>{[row.from, row.to].filter(Boolean).join(' - ')}</Text>}
              {!!row.description && <Text style={ui.body}>{row.description}</Text>}
            </View>
          ))}
        </View>
      ))}
      {!!tools && <View style={ui.group}><Text style={ui.heading}>Tools and technical skills</Text><Text style={ui.body}>{tools}</Text></View>}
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
      {!summary && !skillText && !tools && !experience.length && !education.length && !projects.length && <Text style={ui.body}>This version has no CV content yet.</Text>}
    </Screen>
  );
}
