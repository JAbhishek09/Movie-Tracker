import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Icon, IconButton } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { Txt } from '@/components/text';
import { useSocialActions } from '@/features/social/api';
import { firstName, type Person } from '@/features/social/types';
import { problemOf, problemText } from '@/lib/errors';
import { useAction } from '@/lib/use-action';
import { colors, radius, space } from '@/theme';

import { reportReasons, type ReportReason, sendReport, type Target } from './api';

type Props = { target: Target; person: Person; onClose: () => void; onBlocked?: () => void };

/** Asks why, then thanks them and offers to block. */
export function ReportSheet({ target, person, onClose, onBlocked }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  const { block } = useSocialActions();
  const { busy, error, run } = useAction((problem) => problemText[problemOf(problem)].body);

  if (sent) {
    return (
      <Sheet title="Thank you" onClose={onClose} footer={
        <>
          <Button kind="outline" icon="account-cancel-outline" label={`Block ${firstName(person)}`} busy={busy}
            onPress={() => void run(async () => { const done = await block(person); onClose(); if (done) onBlocked?.(); })} />
          <Button label="Done" disabled={busy} onPress={onClose} />
        </>
      }>
        <Txt>We will look at your report. You can follow it in Settings, under “My reports”.</Txt>
        <Txt tone="muted">{firstName(person)} will not be told that you reported or blocked them.</Txt>
      </Sheet>
    );
  }
  return (
    <Sheet title="What is wrong?" subtitle={`About ${person.name}`} onClose={onClose} footer={
      <>
        {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
        <Button label="Send report" busy={busy} disabled={!reason || (reason === 'other' && !details.trim())}
          onPress={() => void run(async () => { if (reason) { await sendReport(target, reason, details); setSent(true); } })} />
      </>
    }>
      <View accessibilityRole="radiogroup" accessibilityLabel="Reason" style={{ gap: space.sm }}>
        {reportReasons.map((option) => {
          const on = option.value === reason;
          return (
            <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} aria-checked={on} onPress={() => setReason(option.value)} style={[styles.row, on && styles.on]}>
              <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} color={on ? colors.accentText : colors.muted} />
              <View style={{ flex: 1 }}>
                <Txt variant="label">{option.label}</Txt>
                <Txt variant="small" tone="muted">{option.detail}</Txt>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Field label={reason === 'other' ? 'What happened?' : 'Anything else? (optional)'} multiline maxLength={1000} value={details} onChangeText={setDetails} />
      <Txt variant="small" tone="muted">A copy of what you are reporting is sent with it.</Txt>
    </Sheet>
  );
}

type ButtonProps = Omit<Props, 'onClose'> & { label: string; row?: boolean };
/** A small flag, or with `row` a full button. */
export function ReportButton({ label, row, ...props }: ButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {row ? <Button kind="link" icon="flag-outline" label={label} onPress={() => setOpen(true)} />
        : <IconButton name="flag-outline" label={label} color={colors.muted} onPress={() => setOpen(true)} />}
      {open && <ReportSheet {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  on: { borderColor: colors.accent, backgroundColor: colors.accentDim },
});
