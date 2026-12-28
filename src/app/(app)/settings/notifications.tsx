import { useState } from 'react';

import { ChoiceRow, Section } from '@/components/rows';
import { goBack, Header, Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { saveMuted, type Topic, useMuted } from '@/features/account/api';
import { useSession } from '@/features/auth/session';
import { problemOf, problemText } from '@/lib/errors';
import { useToast } from '@/lib/toast';

const topics: { value: Topic; label: string; detail: string }[] = [
  { value: 'friends', label: 'Friends', detail: 'Friend requests, and when someone accepts yours' },
  { value: 'recommendations', label: 'Recommendations', detail: 'When a friend sends you a title, or watches one you sent' },
  { value: 'reviews', label: 'Likes and comments', detail: 'On your reviews, and replies to you' },
  { value: 'groups', label: 'Groups', detail: 'Invitations, new members and new titles' },
];

export default function NotificationSettings() {
  const userId = useSession().session?.user.id ?? '';
  const muted = useMuted();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const toggle = async (topic: Topic, on: boolean) => {
    setSaving(true);
    try {
      await saveMuted(userId, on ? [...(muted.data ?? []), topic] : (muted.data ?? []).filter((t) => t !== topic));
    } catch (error) {
      toast(problemText[problemOf(error)].body);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Notifications" />}>
      <Txt tone="muted">Choose what appears under the bell. These are shown inside the app only.</Txt>
      {muted.isPending ? <Loading /> : !muted.data ? <ErrorState error={muted.error} onRetry={() => void muted.refetch()} /> : (
        <Section>
          {topics.map((topic) => {
            const on = !muted.data.includes(topic.value);
            return <ChoiceRow key={topic.value} role="switch" label={topic.label} detail={topic.detail} on={on} disabled={saving} onPress={() => void toggle(topic.value, on)} />;
          })}
        </Section>
      )}
      <Txt variant="small" tone="muted">Turning one off does not hide anything. Requests still wait under Friends, and invitations under Groups.</Txt>
    </Screen>
  );
}
