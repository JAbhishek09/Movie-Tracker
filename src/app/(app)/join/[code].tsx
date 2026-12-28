import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { GroupPicture } from '@/components/groups';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { useGroupActions, usePreview } from '@/features/groups/api';
import { groupCode } from '@/features/social/invite-link';
import { plural } from '@/features/titles/format';
import { problemOf, problemText } from '@/lib/errors';
import { useToast } from '@/lib/toast';
import { useAction } from '@/lib/use-action';
import { space } from '@/theme';

const messages: Partial<Record<ReturnType<typeof problemOf>, string>> = {
  too_many: 'This group is full, or you are already in 20 groups.', not_found: 'This link no longer works. Ask for a new one.',
};
const messageFor = (error: unknown) => messages[problemOf(error)] ?? problemText[problemOf(error)].body;

/** Where a group link leads: a look at the group, then Join. */
export default function Join() {
  const code = groupCode(useLocalSearchParams<{ code: string }>().code ?? '') ?? '';
  const preview = usePreview(code);
  const { join } = useGroupActions();
  const toast = useToast();
  const { busy, error, run } = useAction(messageFor);
  const found = preview.data;
  const enter = (id: number) => router.replace({ pathname: '/group/[id]', params: { id: String(id) } });
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Join a group" />}>
      {code === '' || (preview.isSuccess && !found) ? (
        <Empty icon="link-variant-off" title="This link does not work" body="It may have been turned off or replaced. Ask your friend for a new one." />
      ) : preview.isPending ? <Loading /> : !found ? <ErrorState error={preview.error} onRetry={() => void preview.refetch()} /> : (
        <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
          <GroupPicture group={found.group} size={132} />
          <Txt variant="hero" center>{found.group.name}</Txt>
          <Txt tone="muted">{plural(found.group.members, 'member')}, run by {found.owner.name}</Txt>
          {found.group.description !== '' && <Txt center>{found.group.description}</Txt>}
          <View style={{ alignSelf: 'stretch', gap: space.md, marginTop: space.md }}>
            {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
            {found.member ? <Button label="Open group" onPress={() => enter(found.group.id)} /> : (
              <>
                <Button icon="account-group" label="Join group" busy={busy} onPress={() => void run(async () => { const id = await join(code); toast(`You joined ${found.group.name}`); enter(id); })} />
                <Txt variant="small" tone="muted" center>Members will see your name and photo, what you add here, and whether you watch the titles shared here.</Txt>
              </>
            )}
          </View>
        </View>
      )}
    </Screen>
  );
}
