import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';

import { useGroupPage } from '@/features/groups/api';
import type { GroupPage } from '@/features/groups/types';
import { problemOf } from '@/lib/errors';

import { goBack, Header, Screen } from './screen';
import { Empty, ErrorState, Loading } from './state-view';

/** Loads the group in the address, then shows the page. Anyone else sees that it is not found. */
export function GroupGate({ children }: { children: (page: GroupPage) => ReactNode }) {
  const page = useGroupPage(Number(useLocalSearchParams<{ id: string }>().id));
  // Being removed must also hide what was already on screen.
  const gone = page.isError && problemOf(page.error) === 'not_found';
  if (page.data && !gone) return children(page.data);
  return (
    <Screen layout="page" header={<Header onBack={goBack} title="Group" />}>
      {page.isPending ? <Loading /> : gone
        ? <Empty icon="account-group-outline" title="Group not found" body="It may have been deleted, or you are no longer a member." />
        : <ErrorState error={page.error} onRetry={() => void page.refetch()} />}
    </Screen>
  );
}
