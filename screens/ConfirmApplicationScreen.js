import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import ActionButton from '../components/ActionButton';
import Screen from '../components/Screen';
import { ui } from '../theme';

export default function ConfirmApplicationScreen({ job, cv, confirm }) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    try {
      await confirm(job);
    } catch (error) {
      setMessage(error.message || 'Could not save the application. Try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen title="Mark as applied" footer={
      <ActionButton primary disabled={busy} label={busy ? 'Recording…' : 'Confirm I applied'} onPress={submit} />
    }>
      <View style={ui.panel}>
        <Text style={ui.eyebrow}>{job.company}</Text>
        <Text style={ui.heading}>{job.title}</Text>
        <Text style={ui.body}>{cv ? 'CV on your draft · ' + cv.name : 'No saved CV on this draft'}</Text>
      </View>
      <Text style={ui.body}>Confirm once you’ve submitted the application to the employer. This records it in your tracker.</Text>
      {!!message && <Text accessibilityLiveRegion="polite" style={ui.body}>{message}</Text>}
    </Screen>
  );
}
