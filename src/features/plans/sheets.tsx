import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { Field } from '@/components/field';
import { GroupPicture } from '@/components/groups';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { Poster } from '@/components/titles';
import { useMyGroups } from '@/features/groups/api';
import type { GroupPage } from '@/features/groups/types';
import type { Summary } from '@/features/titles/api';
import { useAction } from '@/lib/use-action';
import { space } from '@/theme';

import { planProblem, usePlanActions } from './api';
import { dayLabel, findLink, indianDay, isBookingLink, nextDays, type PlanOption, readPrice, readTime, type ShowInput, showTime, toShow } from './types';

type ShowProps = { title: string; subtitle: string; action: string; old?: PlanOption; onSave: (input: ShowInput) => Promise<unknown>; onClose: () => void };

/** Cinema, day, time, price and link for one show. */
export function ShowSheet({ title, subtitle, action, old, onSave, onClose }: ShowProps) {
  const [now] = useState(() => Date.now());
  const oldDay = old && indianDay(Date.parse(old.startsAt));
  const days = [...new Set([...(oldDay ? [oldDay] : []), ...nextDays(now)])].sort();
  const [cinema, setCinema] = useState(old?.cinema ?? '');
  const [day, setDay] = useState(oldDay ?? indianDay(now));
  const [time, setTime] = useState(old ? showTime(old.startsAt) : '');
  const [price, setPrice] = useState(old?.price != null ? String(old.price) : '');
  const [link, setLink] = useState(old?.link ?? '');
  const [note, setNote] = useState(old?.note ?? '');
  const { busy, error, run } = useAction(planProblem);

  const at = readTime(time);
  const startsAt = at && toShow(day, at);
  const passed = startsAt !== null && Date.parse(startsAt) <= now;
  const cost = readPrice(price);
  const tidyLink = findLink(link);
  const ready = cinema.trim() !== '' && startsAt !== null && !passed && cost !== undefined && isBookingLink(tidyLink);
  const save = () => void run(async () => {
    if (!startsAt || cost === undefined) return;
    await onSave({ cinema: cinema.trim(), startsAt, price: cost, link: tidyLink, note: note.trim() });
    onClose();
  });
  return (
    <Sheet title={title} subtitle={subtitle} onClose={onClose} footer={
      <>
        {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
        <Button label={action} busy={busy} disabled={!ready} onPress={save} />
      </>
    }>
      <Field label="Cinema" placeholder="PVR Phoenix, Lower Parel" maxLength={80} value={cinema} onChangeText={setCinema} />
      <View style={{ gap: 6 }}>
        <Txt variant="small" tone="muted">Day</Txt>
        <View style={styles.bleed}><ChipRow label="Day" value={day} onChange={setDay} options={days.map((d) => ({ value: d, label: dayLabel(d, now) }))} /></View>
      </View>
      <View style={styles.pair}>
        <View style={{ flex: 1 }}>
          <Field label="Time" placeholder="7:30 pm" autoCapitalize="none" maxLength={8} value={time} onChangeText={setTime}
            error={passed ? 'That time has passed.' : time.trim().length > 3 && !at ? 'Write it like 7:30 pm.' : null} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Price for one, in ₹" placeholder="350" keyboardType="decimal-pad" maxLength={8} value={price} onChangeText={setPrice} error={cost === undefined ? 'Use numbers only, up to 20,000.' : null} />
        </View>
      </View>
      <Txt variant="small" tone="muted">Include booking fees, so prices compare fairly. Leave it empty if you do not know.</Txt>
      <Field label="Booking link (optional)" placeholder="Paste it from the booking site" autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={600} value={link} onChangeText={setLink}
        error={isBookingLink(tidyLink) ? null : 'Use a link from BookMyShow, District, PVR INOX or Cinepolis.'} />
      <Field label="Note (optional)" placeholder="Recliner seats, buy one get one…" maxLength={100} value={note} onChangeText={setNote} />
    </Sheet>
  );
}

/** Picks a movie from the group's watchlist, or goes to search. */
export function PickMovieSheet({ page, onPick, onClose }: { page: GroupPage; onPick: (title: Summary) => void; onClose: () => void }) {
  const movies = page.titles.filter((t) => t.title.type === 'movie').map((t) => t.title);
  const [search, setSearch] = useState('');
  const shown = movies.filter((m) => m.name.toLowerCase().includes(search.trim().toLowerCase()));
  // Adding it to the watchlist first keeps one way of choosing.
  const find = () => { onClose(); router.push({ pathname: '/search', params: { group: String(page.group.id) } }); };
  return (
    <Sheet title="Which movie?" subtitle={page.group.name} onClose={onClose} footer={<Button kind="outline" icon="plus" label="Add a movie to the watchlist" onPress={find} />}>
      {movies.length === 0 ? <Empty icon="movie-open-outline" title="No movies here yet" body="Add a movie to the watchlist, then come back and pick it." /> : (
        <>
          {movies.length > 6 && <Field label="Search the watchlist" hideLabel icon="magnify" placeholder="Search the watchlist" value={search} onChangeText={setSearch} onClear={() => setSearch('')} />}
          {shown.map((movie) => (
            <Pressable key={movie.id} accessibilityRole="button" accessibilityLabel={movie.name} onPress={() => onPick(movie)} style={styles.row}>
              <Poster path={movie.posterPath} name="" width={40} />
              <View style={{ flex: 1 }}>
                <Txt variant="label" numberOfLines={2}>{movie.name}</Txt>
                <Txt variant="small" tone="muted">{movie.year}</Txt>
              </View>
            </Pressable>
          ))}
        </>
      )}
    </Sheet>
  );
}

export const openPlan = (groupId: number, planId: number) =>
  router.push({ pathname: '/group/[id]/plan/[plan]', params: { id: String(groupId), plan: String(planId) } });

/** From a movie's page: first the group, then the show. */
export function PlanSheet({ title, onClose }: { title: Summary; onClose: () => void }) {
  const mine = useMyGroups();
  const { start } = usePlanActions();
  const [picked, setPicked] = useState<number | null>(null);
  const groups = mine.data?.groups ?? [];
  const only = groups.length === 1 ? groups[0]?.group : undefined;
  const group = groups.find((g) => g.group.id === picked)?.group ?? only;
  if (group) {
    return <ShowSheet title="Plan a movie night" subtitle={`${title.name} with ${group.name}`} action="Start planning" onClose={onClose}
      onSave={async (input) => openPlan(group.id, await start(group.id, title.id, input))} />;
  }
  return (
    <Sheet title="Plan with a group" subtitle={title.name} onClose={onClose}>
      {mine.isPending ? <Loading /> : !mine.data ? <ErrorState error={mine.error} onRetry={() => void mine.refetch()} />
        : groups.length === 0 ? (
          <Empty icon="account-group-outline" title="No groups yet" body="Create a private group, invite friends, then plan a movie night together."
            action={{ label: 'Create a group', onPress: () => { onClose(); router.push('/group/new'); } }} />
        ) : groups.map(({ group: g }) => (
          <Pressable key={g.id} accessibilityRole="button" accessibilityLabel={g.name} onPress={() => setPicked(g.id)} style={styles.row}>
            <GroupPicture group={g} size={42} />
            <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>{g.name}</Txt>
          </Pressable>
        ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -space.lg },
  pair: { flexDirection: 'row', gap: space.md },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
