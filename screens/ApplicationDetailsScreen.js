import React, { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import ActionButton from '../components/ActionButton';
import { DraftField } from '../components/CVDraftFields';
import Screen from '../components/Screen';
import { openPosting } from '../components/VacancyCard';
import { chooseReplyFile, downloadReplyFile, removeReplyFile, saveReplyFile } from '../data/replyFiles';
import { formatCVDate } from '../logic/cvVersions';
import { place } from '../logic/search';
import { applicationStatuses } from '../logic/submissions';
import { ui } from '../theme';

export default function ApplicationDetailsScreen({ application, save, openCVSnapshot }) {
  const [status, setStatus] = useState(application.status);
  const [comment, setComment] = useState(application.comment || '');
  const [pickedFile, setPickedFile] = useState(null);
  const [removeReply, setRemoveReply] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const web = Platform.OS === 'web';
  const { job, cvSnapshot, replyAttachment } = application;
  const changed = status !== application.status || comment.trim() !== (application.comment || '')
    || !!pickedFile || removeReply;
  const visibleReply = removeReply ? null : replyAttachment;

  async function saveChanges() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    let staged;
    try {
      if (pickedFile) staged = await saveReplyFile(pickedFile);
      const changes = { status, comment };
      if (staged || removeReply) changes.replyAttachment = staged || null;
      await save(application.jobId, changes);
      setPickedFile(null);
      setRemoveReply(false);
      setMessage(status === 'Closed' ? 'Application closed. It remains in Applied.' : 'Application updated.');
    } catch (error) {
      if (staged) await removeReplyFile(staged.id).catch(() => {});
      setMessage(error.message || 'Could not save the application changes.');
      return;
    } finally {
      pending.current = false;
      setBusy(false);
    }
    if ((staged || removeReply) && replyAttachment) {
      await removeReplyFile(replyAttachment.id).catch(() => {});
    }
  }

  function selectReply() {
    try {
      chooseReplyFile(file => {
        if (pending.current) return;
        setPickedFile(file);
        setRemoveReply(false);
        setMessage('');
      });
    } catch (error) {
      setMessage(error.message || 'Could not open the file picker.');
    }
  }

  return (
    <Screen title="Application details" footer={
      <>
        <ActionButton primary disabled={!changed || busy} label={busy ? 'Saving…' : 'Save changes'} onPress={saveChanges} />
        {!!message && <Text accessibilityLiveRegion="polite" style={ui.body}>{message}</Text>}
      </>
    }>
      <View style={ui.panel}>
        <Text style={ui.eyebrow}>{job.company}</Text>
        <Text style={ui.heading}>{job.title}</Text>
        <Text style={ui.body}>{place(job)} · Submitted {formatCVDate(application.submittedOn)}</Text>
        {!!job.sourceUrl && <ActionButton label="Open posting ↗" onPress={() => openPosting(job)} />}
        {cvSnapshot
          ? <ActionButton label={'View CV used · ' + cvSnapshot.name} onPress={() => openCVSnapshot(cvSnapshot)} />
          : <Text style={ui.body}>No CV recorded at submission</Text>}
      </View>
      <View style={ui.group}>
        <Text accessibilityRole="header" style={ui.heading}>Current status</Text>
        <View style={styles.choices}>
          {applicationStatuses.map(value => (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: status === value, disabled: busy }}
              disabled={busy} onPress={() => { setStatus(value); setMessage(''); }}
              style={[ui.button, status === value && ui.primary]}>
              <Text style={[ui.strong, status === value && ui.primaryText]}>{value}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <DraftField label="Comment" value={comment} change={value => { if (!pending.current) setComment(value); }}
        hint="Add a note about the latest update" maxLength={4000} multiline />
      <View style={ui.group}>
        <Text accessibilityRole="header" style={ui.heading}>Employer reply</Text>
        {web ? (
          <>
            {!!(pickedFile || visibleReply) && (
              <View style={ui.panel}>
                <Text style={ui.body}>{pickedFile ? pickedFile.name + ' · Pending save' : visibleReply.name}</Text>
                {!pickedFile && <ActionButton disabled={busy} label="Download reply" onPress={() => downloadReplyFile(visibleReply)
                  .catch(error => setMessage(error.message || 'Could not download the reply.'))} />}
                <ActionButton disabled={busy} label={pickedFile ? 'Cancel file selection' : 'Remove reply'}
                  onPress={() => {
                    if (pickedFile) setPickedFile(null);
                    else setRemoveReply(true);
                  }} />
              </View>
            )}
            <ActionButton disabled={busy} label={pickedFile || visibleReply ? 'Choose another file' : 'Attach reply'}
              onPress={selectReply} />
          </>
        ) : <Text style={ui.body}>Reply files can be attached in Career Book’s web preview.</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
