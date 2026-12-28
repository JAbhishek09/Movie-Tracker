import { GroupForm } from '@/components/group-form';
import { GroupGate } from '@/components/group-gate';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';

export default function EditGroup() {
  return (
    <GroupGate>
      {(page) => (page.role === 'owner' ? <GroupForm group={page.group} onSaved={goBack} /> : (
        <Screen layout="text" header={<Header onBack={goBack} title="Edit group" />}>
          <Empty icon="lock-outline" title="Owner only" body="Only the owner can change this group." />
        </Screen>
      ))}
    </GroupGate>
  );
}
