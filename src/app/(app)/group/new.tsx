import { router } from 'expo-router';

import { GroupForm } from '@/components/group-form';

/** Opens the new group with the invite sheet, because a group needs people first. */
export default function NewGroup() {
  return <GroupForm onSaved={(id) => router.replace({ pathname: '/group/[id]', params: { id: String(id), invite: '1' } })} />;
}
