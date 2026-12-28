import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { PeopleCard, SmallButton } from '@/components/person-rows';
import { goBack, Header, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { useBlocks, useSocialActions } from '@/features/social/api';
import type { Person } from '@/features/social/types';
import { longDate } from '@/features/titles/format';
import { space } from '@/theme';

export default function BlockedPeople() {
  const blocks = useBlocks();
  const { unblock } = useSocialActions();
  const [asking, setAsking] = useState<Person | null>(null);
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Blocked people" />}>
      {blocks.isPending ? <Loading /> : !blocks.data ? <ErrorState error={blocks.error} onRetry={() => void blocks.refetch()} />
        : blocks.data.length === 0 ? <Empty icon="account-cancel-outline" title="No one is blocked" body="You can block someone from the menu on their page." /> : (
          <PeopleCard>
            {blocks.data.map(({ person, blockedAt }) => (
              <View key={person.id} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="label">{person.name}</Txt>
                  <Txt variant="small" tone="muted">@{person.username}, blocked {longDate(blockedAt)}</Txt>
                </View>
                <SmallButton quiet label="Unblock" spoken={`Unblock ${person.name}`} onPress={() => setAsking(person)} />
              </View>
            ))}
          </PeopleCard>
        )}
      {asking && (
        <Sheet title={`Unblock ${asking.name}?`} onClose={() => setAsking(null)} footer={
          <Button label="Unblock" onPress={() => { setAsking(null); void unblock(asking); }} />
        }>
          <Txt tone="muted">They will be able to find you and send you a friend request again. You will not become friends automatically.</Txt>
        </Sheet>
      )}
    </Screen>
  );
}
