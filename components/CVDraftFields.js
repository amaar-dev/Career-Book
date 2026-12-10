import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import ActionButton from './ActionButton';
import { colors, ui } from '../theme';
import { educationFields, experienceFields, newRow, projectFields } from '../logic/cvDrafts';

export function DraftField({ label, value, change, hint, multiline = false, keyboardType, maxLength }) {
  return (
    <View style={styles.field}>
      <Text style={ui.strong}>{label}</Text>
      <TextInput
        accessibilityLabel={label} value={value} onChangeText={change}
        placeholder={hint} placeholderTextColor={colors.muted} multiline={multiline}
        autoCapitalize={keyboardType ? 'none' : 'sentences'} autoCorrect={!keyboardType}
        keyboardType={keyboardType} maxLength={maxLength || (multiline ? 6000 : 180)}
        style={[styles.input, multiline && styles.multiline]}
      />
    </View>
  );
}

const fieldsBySection = {
  experience: [['jobTitle', 'Job title'], ['companyName', 'Company name']],
  education: [['schoolName', 'School name'], ['qualification', 'Degree, certificate or diploma']],
  projects: [['name', 'Project name']],
};
const labels = {
  experience: ['Work experience', 'experience', experienceFields],
  education: ['Education', 'education', educationFields],
  projects: ['Projects', 'project', projectFields],
};

function RepeatableSection({ rows, change, section }) {
  const [title, singular, keys] = labels[section];
  return (
    <View style={ui.group}>
      <Text accessibilityRole="header" style={ui.heading}>{title}</Text>
      {rows.map((row, index) => {
        const set = (field, value) => change(rows.map(item => item.id === row.id ? { ...item, [field]: value } : item));
        return (
          <View key={row.id} style={ui.panel}>
            <View style={styles.bar}>
              <Text style={ui.eyebrow}>{title} {index + 1}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${singular} ${index + 1}`}
                onPress={() => change(rows.filter(item => item.id !== row.id))} style={styles.remove}>
                <Text style={styles.link}>Remove</Text>
              </Pressable>
            </View>
            {fieldsBySection[section].map(([key, label]) => (
              <DraftField key={key} label={label} value={row[key]} change={value => set(key, value)} hint={label} />
            ))}
            {section !== 'projects' && (
              <View style={styles.dates}>
                <View style={styles.half}><DraftField label="From" hint="MM/YYYY" value={row.from} change={value => set('from', value)} /></View>
                <View style={styles.half}><DraftField label="To" hint="MM/YYYY or Present" value={row.to} change={value => set('to', value)} /></View>
              </View>
            )}
            <DraftField label="Description" hint={section === 'experience' ? 'Work experience. Use one achievement per line.' : 'Brief description'}
              value={row.description} change={value => set('description', value)} multiline />
          </View>
        );
      })}
      <ActionButton label={`Add ${singular}`} onPress={() => change([...rows, newRow(keys)])} />
    </View>
  );
}

export default function CVDraftFields({ cv, change }) {
  const contact = (key, value) => change({ ...cv, contact: { ...cv.contact, [key]: value } });
  const content = (key, value) => change({ ...cv, content: { ...cv.content, [key]: value } });
  return (
    <>
      <View style={ui.group}>
        <Text accessibilityRole="header" style={ui.heading}>CV and contact information</Text>
        <DraftField label="CV name" value={cv.name} change={name => change({ ...cv, name })} hint="CV name" />
        <DraftField label="Name" value={cv.contact.fullName} change={value => contact('fullName', value)} hint="Full name" />
        <DraftField label="Professional headline" value={cv.role} change={role => change({ ...cv, role })} hint="Target role or professional headline" />
        <DraftField label="Location" value={cv.contact.location} change={value => contact('location', value)} hint="City, country" />
        <DraftField label="Email" value={cv.contact.email} change={value => contact('email', value)}
          hint="Email address" keyboardType="email-address" />
        <DraftField label="LinkedIn" value={cv.contact.linkedin} change={value => contact('linkedin', value)}
          hint="linkedin.com/in/your-name" keyboardType="url" />
      </View>
      <DraftField label="Profile" value={cv.content.summary} change={value => content('summary', value)}
        hint="A brief summary of your experience and the role you are applying for" multiline />
      <DraftField label="Core skills" value={cv.content.skills} change={value => content('skills', value)}
        hint="Skill: brief description. Use one skill or group per line." multiline />
      <RepeatableSection section="experience" rows={cv.content.experience} change={rows => content('experience', rows)} />
      <DraftField label="Tools and technical skills" value={cv.content.tools} change={value => content('tools', value)}
        hint="Tools, platforms or technical skills" multiline />
      <RepeatableSection section="education" rows={cv.content.education} change={rows => content('education', rows)} />
      <RepeatableSection section="projects" rows={cv.content.projects} change={rows => content('projects', rows)} />
    </>
  );
}

const styles = StyleSheet.create({
  field: { gap: 5 },
  input: { ...ui.body, color: colors.text, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface,
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 46 },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  bar: { ...ui.row, justifyContent: 'space-between' },
  dates: { flexDirection: 'row', gap: 9 },
  half: { flex: 1, minWidth: 0 },
  remove: { minHeight: 44, justifyContent: 'center' },
  link: { color: colors.orange, fontWeight: '600' },
});
