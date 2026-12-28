import { useLocalSearchParams } from 'expo-router';

import { AppPersonRow } from '@/components/person-rows';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleRow } from '@/components/titles';
import { useSheet } from '@/features/library/sheets';
import { ReportButton } from '@/features/safety/report';
import { useSharedList } from '@/features/social/reviews';
import { plural } from '@/features/titles/format';
import { problemOf } from '@/lib/errors';

/** A friend's list. It can be read, not changed. */
export default function SharedList() {
  const list = useSharedList(Number(useLocalSearchParams<{ id: string }>().id));
  const open = useSheet();
  return (
    <Screen layout="text" header={<Header onBack={goBack} title={list.data?.name} subtitle={list.data && plural(list.data.items.length, 'title')}
      right={list.data && <ReportButton label="Report this list" target={{ kind: 'list', id: list.data.id }} person={list.data.owner} onBlocked={goBack} />} />}>
      {list.isPending ? <Loading /> : !list.data ? (problemOf(list.error) === 'not_found'
        ? <Empty icon="playlist-remove" title="List not found" body="It may have been deleted, or it is no longer shared with you." />
        : <ErrorState error={list.error} onRetry={() => void list.refetch()} />) : (
        <>
          <AppPersonRow person={list.data.owner} detail="Shared with friends" />
          {list.data.description !== '' && <Txt tone="muted">{list.data.description}</Txt>}
          {list.data.items.length === 0 && <Txt tone="muted">Nothing in this list yet.</Txt>}
          {list.data.items.map(({ title, note }) => (
            <TitleRow key={title.id} title={title} onMenu={() => open({ kind: 'actions', title })} extra={note !== '' && <Txt variant="small" tone="muted">{note}</Txt>} />
          ))}
        </>
      )}
    </Screen>
  );
}
