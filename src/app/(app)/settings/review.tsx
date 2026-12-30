import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { SmallButton } from '@/components/person-rows';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { decide, type Decision, type Feedback, type Inbox, kindLabel, markDone, reasonLabel, type Report, unsuspend, useInbox } from '@/features/safety/api';
import { joinFacts, longDate, plural, timeAgo } from '@/features/titles/format';
import { problemOf, problemText } from '@/lib/errors';
import { useToast } from '@/lib/toast';
import { colors, radius, space } from '@/theme';

type Tab = 'reports' | 'feedback' | 'suspended';

/** For whoever runs the app. Everyone else gets "not allowed" from the database. */
export default function Review() {
  const inbox = useInbox();
  const [tab, setTab] = useState<Tab>('reports');
  const data = inbox.data;
  const open = data?.reports.filter((r) => r.status === 'open').length ?? 0;
  const unread = data?.feedback.filter((f) => !f.done).length ?? 0;
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Reports and feedback" />}>
      {inbox.isPending ? <Loading /> : !data ? <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} /> : (
        <>
          <ChipRow<Tab> wrap label="Show" value={tab} onChange={setTab} options={[
            { value: 'reports', label: `Reports (${open})` }, { value: 'feedback', label: `Feedback (${unread})` }, { value: 'suspended', label: `Suspended (${data.suspended.length})` },
          ]} />
          {tab === 'reports' ? <Reports items={data.reports} /> : tab === 'feedback' ? <Messages items={data.feedback} /> : <Suspended items={data.suspended} />}
        </>
      )}
    </Screen>
  );
}

const outcomes = { nothing: 'Closed, nothing changed', removed: 'Content removed', suspended: 'Person suspended', account_deleted: 'Their account was deleted' } as const;
const removing: Record<Report['kind'], string> = {
  person: 'Their name, username, photo and bio are replaced with blank ones.', review: 'The text is erased. Their verdict stays.', comment: 'The comment is deleted.',
  recommendation: 'The note is erased. The title stays recommended.', list: 'The list becomes private.', group: 'The group’s name, photo and description are replaced with blank ones.', group_post: 'The note is erased. The title stays.', plan_option: 'The cinema, note and link are erased. The votes stay.',
};

function Reports({ items }: { items: Report[] }) {
  const [asking, setAsking] = useState<{ report: Report; action: Decision } | null>(null);
  const toast = useToast();
  if (items.length === 0) return <Empty icon="shield-check-outline" title="Nothing to review" body="Reports from people will appear here. Aim to answer within 24 hours." />;
  return (
    <>
      {items.map((r) => (
        <View key={r.id} style={[styles.card, r.status === 'closed' && { opacity: 0.7 }]}>
          <Txt variant="heading">{joinFacts([kindLabel[r.kind], reasonLabel(r.reason)])}</Txt>
          <Txt variant="small" tone="muted">{joinFacts([timeAgo(r.createdAt), `from ${r.reporter?.name ?? 'someone who left'}`])}</Txt>
          <View style={styles.quote}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              {r.snapshot.photoPath && <Avatar path={r.snapshot.photoPath} size={44} />}
              <Txt variant="label" style={{ flex: 1 }}>{r.snapshot.username ? `${r.snapshot.name} (@${r.snapshot.username})` : 'Account deleted'}</Txt>
            </View>
            {r.snapshot.about && <Txt variant="small" tone="muted">About: {r.snapshot.about}</Txt>}
            <Txt>{r.snapshot.text ? `“${r.snapshot.text}”` : 'No text'}</Txt>
          </View>
          {r.details !== '' && <Txt>They wrote: “{r.details}”</Txt>}
          {r.earlier > 0 && <Txt variant="small" tone="accentText">{plural(r.earlier, 'other report')} about this person</Txt>}
          {r.status === 'closed' ? <Txt variant="small" tone="success">{r.outcome && outcomes[r.outcome]}</Txt> : (
            <>
              <Button kind="outline" icon="check" label="Nothing wrong, close it" onPress={() => setAsking({ report: r, action: 'nothing' })} />
              <Button kind="outline" icon="eraser" label="Remove the content" onPress={() => setAsking({ report: r, action: 'remove' })} />
              <Button kind="outline" icon="account-lock-outline" label="Remove and suspend" onPress={() => setAsking({ report: r, action: 'suspend' })} />
            </>
          )}
        </View>
      ))}
      {asking && (
        <ConfirmSheet onClose={() => setAsking(null)} onConfirm={async () => { await decide(asking.report, asking.action); toast('Report closed'); }}
          title={asking.action === 'nothing' ? 'Close this report?' : asking.action === 'remove' ? 'Remove the content?' : `Suspend ${asking.report.snapshot.name ?? 'this person'}?`}
          action={asking.action === 'nothing' ? 'Close report' : asking.action === 'remove' ? 'Remove' : 'Remove and suspend'}>
          {asking.action === 'nothing' ? 'Nothing changes. The person who reported it sees “Closed”.'
            : `${removing[asking.report.kind]} This cannot be undone.${asking.action === 'suspend' ? ' They are also locked out until you lift it. They can still download their data or delete their account.' : ''}`}
        </ConfirmSheet>
      )}
    </>
  );
}

function Messages({ items }: { items: Feedback[] }) {
  const toast = useToast();
  const mark = (item: Feedback) => void markDone(item).catch((error: unknown) => toast(problemText[problemOf(error)].body));
  if (items.length === 0) return <Empty icon="message-outline" title="No messages yet" body="Feedback from the Help page will appear here." />;
  return items.map((f) => (
    <View key={f.id} style={[styles.card, f.done && { opacity: 0.7 }]}>
      <Txt variant="heading">{{ problem: 'A problem', idea: 'An idea', other: 'Something else' }[f.kind]}</Txt>
      <Txt>{f.body}</Txt>
      <Txt variant="small" tone="muted">{joinFacts([`${f.person.name} (@${f.person.username})`, timeAgo(f.createdAt), f.version])}</Txt>
      <Button kind="link" label={f.done ? 'Mark as not done' : 'Mark as done'} onPress={() => mark(f)} />
    </View>
  ));
}

function Suspended({ items }: { items: Inbox['suspended'] }) {
  const [asking, setAsking] = useState<Inbox['suspended'][number] | null>(null);
  const toast = useToast();
  if (items.length === 0) return <Empty icon="account-check-outline" title="Nobody is suspended" body="People you suspend are listed here, and you can let them back in." />;
  return (
    <>
      {items.map((s) => (
        <View key={s.person.id} style={[styles.card, { flexDirection: 'row', alignItems: 'center' }]}>
          <View style={{ flex: 1 }}>
            <Txt variant="label">{s.person.name} (@{s.person.username})</Txt>
            <Txt variant="small" tone="muted">{joinFacts([reasonLabel(s.reason), longDate(s.at)])}</Txt>
          </View>
          <SmallButton label="Lift" spoken={`Lift the suspension of ${s.person.name}`} onPress={() => setAsking(s)} />
        </View>
      ))}
      {asking && (
        <ConfirmSheet title={`Let ${asking.person.name} back in?`} action="Lift suspension" onClose={() => setAsking(null)} onConfirm={async () => { await unsuspend(asking.person); toast(`${asking.person.name} is back`); }}>
          They can use the app again, and friends see them again. Removed content does not come back.
        </ConfirmSheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  quote: { gap: 6, padding: space.md, borderRadius: radius.md, backgroundColor: colors.raised },
});
