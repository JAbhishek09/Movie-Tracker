import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { GroupGate } from '@/components/group-gate';
import { Icon } from '@/components/icon';
import { PeopleCard } from '@/components/person-rows';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { InviteSheet } from '@/features/groups/sheets';
import type { GroupPage } from '@/features/groups/types';
import { joinFacts, plural } from '@/features/titles/format';
import { colors, space } from '@/theme';

export default function Members() {
  return <GroupGate>{(page) => <Loaded page={page} />}</GroupGate>;
}

function Loaded({ page }: { page: GroupPage }) {
  const [inviting, setInviting] = useState(false);
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Members" subtitle={page.group.name} />}>
      <PeopleCard>
        {page.members.map(({ person, role }) => {
          const added = page.titles.filter((t) => t.addedBy?.id === person.id).length;
          return (
            <Pressable key={person.id} accessibilityRole="button" accessibilityLabel={role === 'owner' ? `${person.name}, owner` : person.name}
              onPress={() => router.push({ pathname: '/group/[id]/member/[username]', params: { id: String(page.group.id), username: person.username } })} style={styles.row}>
              <Avatar name={person.name} path={person.photo_path} />
              <View style={{ flex: 1 }}>
                <Txt variant="label" numberOfLines={1}>{person.name}</Txt>
                <Txt variant="small" tone="muted">{joinFacts([role === 'owner' ? 'Owner' : null, `${plural(added, 'title')} added`])}</Txt>
              </View>
              <Icon name="chevron-right" color={colors.muted} />
            </Pressable>
          );
        })}
      </PeopleCard>
      <Button kind="outline" icon="account-plus-outline" label="Invite people" onPress={() => setInviting(true)} />
      {inviting && <InviteSheet page={page} onClose={() => setInviting(false)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: space.md } });
