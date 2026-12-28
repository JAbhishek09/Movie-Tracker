import { router } from 'expo-router';

import { Button } from '@/components/button';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { DeleteForm } from '@/features/account/data';
import { Bullets } from '@/features/legal/page';
import { deletion } from '@/features/legal/text';
import { useMyGroups } from '@/features/groups/api';

export default function Delete() {
  const owned = (useMyGroups().data?.groups ?? []).filter((g) => g.role === 'owner' && g.group.members > 1);
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Delete account" />}>
      <Txt variant="heading">This cannot be undone</Txt>
      <Txt>These are erased at once:</Txt>
      <Bullets items={deletion.erased} />
      <Txt variant="heading">What stays</Txt>
      <Bullets items={deletion.stays} />
      {owned.length > 0 && <Txt>You own {owned.map((g) => g.group.name).join(', ')}. To choose the next owner yourself, do it in the group’s settings first.</Txt>}
      <Button kind="outline" icon="download-outline" label="Download my data first" onPress={() => router.push('/settings/download')} />
      <DeleteForm />
    </Screen>
  );
}
