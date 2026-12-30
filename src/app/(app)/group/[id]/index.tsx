import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { GroupGate } from '@/components/group-gate';
import { EventRow, Faces, GroupPicture } from '@/components/groups';
import { Icon, IconButton } from '@/components/icon';
import { PlanCard } from '@/components/plans';
import { goBack, Header, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleRow } from '@/components/titles';
import { useSession } from '@/features/auth/session';
import { useGroupActions } from '@/features/groups/api';
import { InviteSheet } from '@/features/groups/sheets';
import { type GroupEvent, type GroupPage, groupStats, type GroupTitle, watchersOf } from '@/features/groups/types';
import { useLibrary } from '@/features/library/api';
import { diaryHeading, isoDay, watchTime } from '@/features/library/lists';
import { useSheet } from '@/features/library/sheets';
import { usePlanActions, usePlans } from '@/features/plans/api';
import { openPlan, PickMovieSheet, ShowSheet } from '@/features/plans/sheets';
import { planTime } from '@/features/plans/types';
import { ReportButton } from '@/features/safety/report';
import type { Summary } from '@/features/titles/api';
import { plural } from '@/features/titles/format';
import { PAGE } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

type Tab = 'overview' | 'watchlist' | 'plans' | 'activity';

export default function GroupScreen() {
  return <GroupGate>{(page) => <Loaded key={page.group.id} page={page} />}</GroupGate>;
}

function Loaded({ page }: { page: GroupPage }) {
  const params = useLocalSearchParams<{ tab?: string; invite?: string }>();
  const tab: Tab = params.tab === 'watchlist' || params.tab === 'activity' || params.tab === 'plans' ? params.tab : 'overview';
  const [inviting, setInviting] = useState(params.invite === '1');
  const { group } = page;
  const live = usePlans(group.id).data?.filter((p) => !p.over).length ?? 0;
  const show = (next: Tab) => router.setParams({ tab: next });
  return (
    <Screen layout="page" scroll={false} header={<Header onBack={goBack} title={group.name} subtitle={plural(group.members, 'member')}
      right={<IconButton name="cog-outline" label="Group settings" onPress={() => router.push({ pathname: '/group/[id]/settings', params: { id: String(group.id) } })} />} />}>
      <View style={styles.tabs}>
        <ChipRow<Tab> label="Group" value={tab} onChange={show} options={[
          { value: 'overview', label: 'Overview' }, { value: 'watchlist', label: `Watchlist (${page.titles.length})` }, { value: 'plans', label: live > 0 ? `Movie nights (${live})` : 'Movie nights' }, { value: 'activity', label: 'Activity' },
        ]} />
      </View>
      {tab === 'overview' ? <Overview page={page} onInvite={() => setInviting(true)} show={show} />
        : tab === 'watchlist' ? <Watchlist page={page} /> : tab === 'plans' ? <Plans page={page} /> : <Activity page={page} />}
      {inviting && <InviteSheet page={page} onClose={() => { setInviting(false); router.setParams({ invite: undefined }); }} />}
    </Screen>
  );
}

const addTitles = (page: GroupPage) => router.push({ pathname: '/search', params: { group: String(page.group.id) } });

function Overview({ page, onInvite, show }: { page: GroupPage; onInvite: () => void; show: (tab: Tab) => void }) {
  const { group, members } = page;
  const me = useSession().session?.user.id;
  const stats = groupStats(page);
  const plans = (usePlans(group.id).data ?? []).filter((p) => !p.over).sort((a, b) => Date.parse(planTime(a)) - Date.parse(planTime(b)));
  return (
    <FlatList
      data={page.activity.slice(0, 5)}
      keyExtractor={(e) => `${e.kind}-${e.person.id}-${e.title?.id}`}
      renderItem={({ item }) => <EventRow event={item} me={me} />}
      contentContainerStyle={styles.page}
      ListHeaderComponent={
        <View style={{ gap: space.lg }}>
          <View style={styles.top}>
            <GroupPicture group={group} size={96} />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.private}><Icon name="lock-outline" size={16} color={colors.muted} /><Txt variant="small" tone="muted">Private group</Txt></View>
              {group.description !== '' && <Txt>{group.description}</Txt>}
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`See ${plural(members.length, 'member')}`}
            onPress={() => router.push({ pathname: '/group/[id]/members', params: { id: String(group.id) } })} style={styles.members}>
            <Faces people={members.slice(0, 6).map((m) => m.person)} total={members.length} />
            <Txt variant="label" style={{ flex: 1 }}>{plural(members.length, 'member')}</Txt>
            <Icon name="chevron-right" color={colors.muted} />
          </Pressable>
          <Button kind="outline" icon="account-plus-outline" label="Invite people" onPress={onInvite} />
          <Button icon="plus" label="Add titles" onPress={() => addTitles(page)} />
          {plans[0] ? (
            <>
              <View style={styles.heading}>
                <Txt variant="heading">Next movie night</Txt>
                {plans.length > 1 && <Button kind="link" label={`See all ${plans.length}`} onPress={() => show('plans')} />}
              </View>
              <PlanCard plan={plans[0]} groupId={group.id} />
            </>
          ) : <Button kind="outline" icon="ticket-confirmation-outline" label="Plan a movie night" onPress={() => show('plans')} />}
          <View style={styles.stats}>
            {[[String(page.titles.length), 'Shared'], [String(stats.watched), 'Watched'], [watchTime(stats.minutes), 'Watch time']].map(([value, label]) => (
              <View key={label} style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
                <Txt variant="title">{value}</Txt>
                <Txt variant="small" tone="muted">{label}</Txt>
              </View>
            ))}
          </View>
          <View style={styles.heading}>
            <Txt variant="heading">Recent activity</Txt>
            {page.activity.length > 5 && <Button kind="link" label="See all activity" onPress={() => show('activity')} />}
          </View>
        </View>
      }
    />
  );
}

type Show = 'all' | 'new';
function Watchlist({ page }: { page: GroupPage }) {
  const [filter, setFilter] = useState<Show>('all');
  const [opened, setOpened] = useState<number | null>(null);
  const library = useLibrary().data ?? [];
  const seen = new Set(library.filter((i) => i.timesWatched > 0).map((i) => i.id));
  const shown = page.titles.filter((t) => filter === 'all' || !seen.has(t.title.id));
  const item = page.titles.find((t) => t.title.id === opened);
  if (page.titles.length === 0) {
    return <Empty icon="playlist-plus" title="Nothing shared yet" body="Add the first movie or show for everyone to see." action={{ label: 'Add titles', onPress: () => addTitles(page) }} />;
  }
  return (
    <>
      <FlatList
        data={shown}
        keyExtractor={(t) => String(t.title.id)}
        contentContainerStyle={styles.page}
        ListHeaderComponent={
          <View style={{ gap: space.md }}>
            <Button icon="plus" label="Add titles" onPress={() => addTitles(page)} />
            <ChipRow<Show> wrap label="Show" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'new', label: 'You have not watched' }]} />
          </View>
        }
        ListEmptyComponent={<Txt tone="muted" center>You have watched everything here.</Txt>}
        renderItem={({ item: row }) => {
          const watchers = watchersOf(page.activity, row.title.id);
          return (
            <TitleRow title={row.title} onMenu={() => setOpened(row.title.id)} extra={
              <>
                <Txt variant="small" tone="muted">Added by {row.addedBy?.name ?? 'a member'}</Txt>
                {watchers.length > 0 && <Txt variant="small" tone="success">Watched by {watchers.slice(0, 3).map((p) => p.name.split(' ')[0]).join(', ')}{watchers.length > 3 ? ` and ${watchers.length - 3} more` : ''}</Txt>}
              </>
            } />
          );
        }}
      />
      {item && <GroupTitleSheet page={page} item={item} onClose={() => setOpened(null)} />}
    </>
  );
}

function GroupTitleSheet({ page, item, onClose }: { page: GroupPage; item: GroupTitle; onClose: () => void }) {
  const open = useSheet();
  const { remove } = useGroupActions();
  const then = (action: () => void) => () => { onClose(); action(); };
  return (
    <Sheet title={item.title.name} subtitle={page.group.name} onClose={onClose}>
      <Button kind="outline" icon="check-circle-outline" label="Mark as watched" onPress={then(() => open({ kind: 'watch', title: item.title }))} />
      <Button kind="outline" icon="dots-horizontal" label="More options" onPress={then(() => open({ kind: 'actions', title: item.title }))} />
      {item.canRemove && <Button kind="link" label="Remove from this group" onPress={then(() => void remove(page.group, item.title))} />}
    </Sheet>
  );
}

function Plans({ page }: { page: GroupPage }) {
  const plans = usePlans(page.group.id);
  const { start } = usePlanActions();
  const [picking, setPicking] = useState(false);
  const [title, setTitle] = useState<Summary | null>(null);
  const all = plans.data ?? [];
  const soon = all.filter((p) => !p.over).sort((a, b) => Date.parse(planTime(a)) - Date.parse(planTime(b)));
  const past = all.filter((p) => p.over);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      {plans.isPending ? <Loading /> : !plans.data ? <ErrorState error={plans.error} onRetry={() => void plans.refetch()} /> : (
        <>
          {soon.length < 5 && <Button icon="ticket-confirmation-outline" label="Plan a movie night" onPress={() => setPicking(true)} />}
          {all.length === 0 && <Empty icon="popcorn" title="No movie nights yet" body="Pick a movie, add shows and prices, and let everyone vote for what works." />}
          {soon.map((plan) => <PlanCard key={plan.id} plan={plan} groupId={page.group.id} />)}
          {past.length > 0 && <Txt variant="heading">Past</Txt>}
          {past.map((plan) => <PlanCard key={plan.id} plan={plan} groupId={page.group.id} />)}
        </>
      )}
      {picking && <PickMovieSheet page={page} onClose={() => setPicking(false)} onPick={(movie) => { setPicking(false); setTitle(movie); }} />}
      {title && <ShowSheet title="Plan a movie night" subtitle={title.name} action="Start planning" onClose={() => setTitle(null)}
        onSave={async (input) => openPlan(page.group.id, await start(page.group.id, title.id, input))} />}
    </ScrollView>
  );
}

type Kind = 'all' | 'added' | 'recommended' | 'watched' | 'rated';
const kinds: { value: Kind; label: string }[] = [
  { value: 'all', label: 'Everything' }, { value: 'added', label: 'Added' }, { value: 'recommended', label: 'Recommended' },
  { value: 'watched', label: 'Watched' }, { value: 'rated', label: 'Verdicts' },
];
type Line = { key: string; heading: string } | { key: string; event: GroupEvent };
function Activity({ page }: { page: GroupPage }) {
  const [kind, setKind] = useState<Kind>('all');
  const me = useSession().session?.user.id;
  const lines: Line[] = [];
  let last = '';
  for (const event of page.activity.filter((e) => kind === 'all' || e.kind === kind)) {
    const heading = diaryHeading(isoDay(new Date(event.at)));
    if (heading !== last) lines.push({ key: `h-${heading}`, heading });
    last = heading;
    lines.push({ key: `${event.kind}-${event.person.id}-${event.title?.id}`, event });
  }
  return (
    <FlatList
      data={lines}
      keyExtractor={(line) => line.key}
      contentContainerStyle={styles.page}
      ListHeaderComponent={<View style={styles.bleed}><ChipRow label="Show" options={kinds} value={kind} onChange={setKind} /></View>}
      ListEmptyComponent={<Txt tone="muted" center>Nothing like that yet.</Txt>}
      ListFooterComponent={<Txt variant="small" tone="muted">Verdicts show only between friends, and never when set to “Only me”.</Txt>}
      renderItem={({ item: line }) => ('heading' in line ? <Txt variant="heading" style={{ paddingTop: space.sm }}>{line.heading}</Txt> : (
        <View style={styles.event}>
          <View style={{ flex: 1 }}><EventRow event={line.event} me={me} /></View>
          {Boolean(line.event.post) && line.event.person.id !== me && <ReportButton label={`Report recommendation by ${line.event.person.name}`} target={{ kind: 'group_post', id: line.event.post ?? 0 }} person={line.event.person} />}
        </View>
      ))}
    />
  );
}

const styles = StyleSheet.create({
  tabs: { width: '100%', maxWidth: PAGE, alignSelf: 'center' },
  page: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: space.md, padding: space.lg, paddingBottom: 60, flexGrow: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  private: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  members: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  stats: { flexDirection: 'row', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingVertical: space.md },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  heading: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  event: { flexDirection: 'row', alignItems: 'center' },
  bleed: { marginHorizontal: -space.lg },
});
