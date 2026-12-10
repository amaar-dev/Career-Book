import React, { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import ActionButton from '../components/ActionButton';
import CVDraftFields, { DraftField } from '../components/CVDraftFields';
import Screen from '../components/Screen';
import { copyCV, newCV } from '../logic/cvDrafts';
import { downloadCV } from '../data/downloadCV';
import { colors, ui } from '../theme';

export default function PrepareApplicationScreen({ job, draft, cv, library, save, onMarkApplied }) {
  const [form, setForm] = useState(() => newCV(job, cv?.sample ? undefined : cv));
  const [notes, setNotes] = useState(draft?.notes || '');
  const [nextStep, setNextStep] = useState(draft?.nextStep || '');
  const [savedCV, setSavedCV] = useState(cv?.sample ? null : cv);
  const [changed, setChanged] = useState(!savedCV);
  const [busy, setBusy] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const revision = useRef(0);
  const reusable = (library || []).filter(item => !item.sample && item.id !== form.id);

  function markEdited() {
    revision.current++;
    setChanged(true);
  }

  function updateCV(next) {
    setForm(next);
    markEdited();
  }
  function choose(version) {
    updateCV({ ...copyCV(version, job), id: form.id });
    setChoosing(false);
    setMessage('Copied this version into the application draft.');
  }

  async function run(action) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(error.message || 'The operation could not be completed.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const footer = (
    <>
      <ActionButton primary disabled={busy} label={busy ? 'Working…' : 'Save draft'}
        onPress={() => run(async () => {
          const savingRevision = revision.current;
          const saved = await save(form, { job, notes, nextStep });
          setSavedCV(saved);
          const hasNewEdits = revision.current !== savingRevision;
          setChanged(hasNewEdits);
          setMessage(hasNewEdits ? 'Draft saved. Save your latest changes before exporting.' : 'Draft saved.');
        })} />
      <ActionButton disabled={busy || changed || !savedCV} label="Download PDF"
        onPress={() => run(async () => {
          if (await downloadCV(savedCV)) setMessage('PDF exported.');
        })} />
      {onMarkApplied && <ActionButton disabled={busy || changed} label="Mark as applied" onPress={onMarkApplied} />}
      {!!message && <Text accessibilityLiveRegion="polite" style={ui.body}>{message}</Text>}
    </>
  );

  return (
    <Screen title={job ? 'Prepare application' : cv ? 'Edit CV' : 'Build a CV'} footer={footer}>
      {job && (
        <>
          <View style={ui.panel}>
            <Text style={ui.eyebrow}>{job.company}</Text>
            <Text style={ui.heading}>{job.title}</Text>
          </View>
          {reusable.length > 0 && (
            <>
              <ActionButton label={choosing ? 'Hide saved CVs' : 'Start from a saved CV'} onPress={() => setChoosing(!choosing)} />
              {choosing && reusable.map(version => (
                <Pressable key={version.id} style={ui.panel} accessibilityRole="button" onPress={() => choose(version)}>
                  <Text style={ui.strong}>{version.name}</Text>
                  <Text style={ui.body}>{version.role}</Text>
                </Pressable>
              ))}
            </>
          )}
        </>
      )}
      <CVDraftFields cv={form} change={updateCV} />
      {job && (
        <View style={ui.panel}>
          <Text style={[ui.heading, { color: colors.orange }]}>Application notes</Text>
          <DraftField label="Preparation notes" value={notes} change={value => { setNotes(value); markEdited(); }}
            hint="What do you want to prepare for this job?" multiline />
          <DraftField label="Next preparation step" value={nextStep} change={value => { setNextStep(value); markEdited(); }}
            hint="Your next action" />
        </View>
      )}
    </Screen>
  );
}
