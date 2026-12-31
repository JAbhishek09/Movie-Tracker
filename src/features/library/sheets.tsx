import { router } from 'expo-router';
import { createContext, type ReactNode, use, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chips';
import { Field } from '@/components/field';
import { Icon, type IconName } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { Txt } from '@/components/text';
import { Poster } from '@/components/titles';
import { Stamp, StarPicker, VerdictPicker } from '@/components/verdict';
import { toPastDate } from '@/features/auth/validation';
import { PickGroupsSheet } from '@/features/groups/sheets';
import { PickListsSheet } from '@/features/lists/sheets';
import { RecommendSheet } from '@/features/social/recommend-sheet';
import { type Summary, useTitle } from '@/features/titles/api';
import { joinFacts } from '@/features/titles/format';
import { problemOf, problemText } from '@/lib/errors';
import { useAction } from '@/lib/use-action';
import { colors, space } from '@/theme';

import { useLibraryActions, useLibraryItem, useTags } from './api';
import { addTags, episodesLabel } from './episodes';
import { daysAgo } from './lists';
import type { DiaryEntry, Place, RatingInput, ViewingInput, Visibility } from './types';

type Open =
  | { kind: 'actions' | 'watch' | 'rate' | 'note' | 'lists' | 'groups'; title: Summary }
  | { kind: 'recommend'; title: Summary; to?: string }
  | { kind: 'entry'; entry: DiaryEntry };

const SheetContext = createContext<(sheet: Open) => void>(() => undefined);
export const useSheet = () => use(SheetContext);

/** One sheet at a time for the whole app. A new one replaces the one that is open. */
export function SheetProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  return (
    <SheetContext value={setOpen}>
      {children}
      {open?.kind === 'actions' && <ActionsSheet title={open.title} onClose={close} />}
      {open?.kind === 'watch' && <RateSheet title={open.title} withViewing onClose={close} />}
      {open?.kind === 'rate' && <RateSheet title={open.title} onClose={close} />}
      {open?.kind === 'note' && <NoteSheet title={open.title} onClose={close} />}
      {open?.kind === 'recommend' && <RecommendSheet title={open.title} to={open.to} onClose={close} />}
      {open?.kind === 'groups' && <PickGroupsSheet title={open.title} onClose={close} />}
      {open?.kind === 'lists' && <PickListsSheet title={open.title} onClose={close} />}
      {open?.kind === 'entry' && <EntrySheet entry={open.entry} onClose={close} />}
    </SheetContext>
  );
}

const messageFor = (error: unknown) => problemText[problemOf(error)].body;

function ActionsSheet({ title, onClose }: { title: Summary; onClose: () => void }) {
  const open = useSheet();
  const { item, ready } = useLibraryItem(title.id);
  const { setWatchlist, setFavorite } = useLibraryActions();
  const then = (action: () => void) => () => {
    onClose();
    action();
  };
  const row = (icon: IconName, label: string, onPress: () => void, on = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!ready} onPress={onPress}
      style={({ pressed }) => [styles.action, (pressed || !ready) && { opacity: 0.5 }]}>
      <Icon name={icon} color={on ? colors.accentText : colors.text} />
      <Txt variant="label">{label}</Txt>
    </Pressable>
  );
  return (
    <Sheet title={title.name} subtitle={joinFacts([title.type === 'tv' ? 'TV' : null, title.year])} onClose={onClose}>
      <View>
        {item?.inWatchlist
          ? row('bookmark', 'Remove from Watchlist', then(() => void setWatchlist(title, false)), true)
          : row('bookmark-outline', 'Add to Watchlist', then(() => void setWatchlist(title, true)))}
        {row('check-circle-outline', item?.timesWatched ? 'Watched it again' : 'Mark as Watched', () => open({ kind: 'watch', title }))}
        {item?.favorite
          ? row('heart', 'Remove from Favorites', then(() => void setFavorite(title, false)), true)
          : row('heart-outline', 'Add to Favorites', then(() => void setFavorite(title, true)))}
        {row('send-outline', 'Recommend to a friend', () => open({ kind: 'recommend', title }))}
        {row('account-group-outline', 'Add to a group', () => open({ kind: 'groups', title }))}
        {row('playlist-plus', 'Add to a list', () => open({ kind: 'lists', title }))}
        {row('note-edit-outline', item?.note ? 'Edit private note' : 'Add a private note', () => open({ kind: 'note', title }))}
        {item?.verdict && row('pencil-outline', 'Edit verdict', () => open({ kind: 'rate', title }))}
        {row('information-outline', 'See details', then(() =>
          router.push({ pathname: '/title/[type]/[id]', params: { type: title.type, id: String(title.tmdbId) } })))}
      </View>
    </Sheet>
  );
}

type When = 'today' | 'yesterday' | 'pick' | 'unknown';
const whenOptions: { value: When; label: string }[] = [
  { value: 'today', label: 'Today' }, { value: 'yesterday', label: 'Yesterday' },
  { value: 'pick', label: 'Pick a date' }, { value: 'unknown', label: 'Don’t remember' },
];
const placeOptions: { value: Place | undefined; label: string }[] = [
  { value: undefined, label: 'Not saying' }, { value: 'home', label: 'At home' }, { value: 'cinema', label: 'In the cinema' },
];

/** Holds the date and place while a sheet is open. `value` is null while a picked date is not valid. */
function useViewing(start: ViewingInput | null) {
  const picked = start?.watchedOn?.split('-') ?? [];
  const [when, setWhen] = useState<When>(start?.watchedOn ? 'pick' : 'today');
  const [day, setDay] = useState(picked[2] ?? '');
  const [month, setMonth] = useState(picked[1] ?? '');
  const [year, setYear] = useState(picked[0] ?? '');
  const [place, setPlace] = useState<Place | undefined>(start?.place ?? undefined);

  const date = when === 'today' ? daysAgo(0) : when === 'yesterday' ? daysAgo(1) : toPastDate(day, month, year);
  const value: ViewingInput | null =
    when === 'unknown' ? { watchedOn: null, place: place ?? null } : date ? { watchedOn: date, place: place ?? null } : null;
  const digits = (set: (text: string) => void) => (text: string) => set(text.replace(/\D/g, ''));

  const fields = (
    <>
      <Txt variant="label">When did you watch it?</Txt>
      <ChipRow wrap label="When" options={whenOptions} value={when} onChange={setWhen} />
      {when === 'pick' && (
        <>
          <View style={styles.date}>
            <View style={{ flex: 1 }}><Field label="Day" placeholder="DD" keyboardType="number-pad" maxLength={2} value={day} onChangeText={digits(setDay)} /></View>
            <View style={{ flex: 1 }}><Field label="Month" placeholder="MM" keyboardType="number-pad" maxLength={2} value={month} onChangeText={digits(setMonth)} /></View>
            <View style={{ flex: 1.4 }}><Field label="Year" placeholder="YYYY" keyboardType="number-pad" maxLength={4} value={year} onChangeText={digits(setYear)} /></View>
          </View>
          {year.length === 4 && !date && <Txt variant="small" tone="accentText">Enter a real date that is not in the future.</Txt>}
        </>
      )}
      {when === 'unknown' && <Txt variant="small" tone="muted">It counts as watched but will not appear in your diary.</Txt>}
      <Txt variant="label">Where?</Txt>
      <ChipRow<Place | undefined> wrap label="Where" options={placeOptions} value={place} onChange={setPlace} />
    </>
  );
  return { fields, value };
}

function RateSheet({ title, withViewing, onClose }: { title: Summary; withViewing?: boolean; onClose: () => void }) {
  const { item } = useLibraryItem(title.id);
  const { logViewing, saveRating, removeRating } = useLibraryActions();
  // Fetches the running time, which search results do not have, so watch time is right.
  useTitle(title.type, title.tmdbId);
  const old: RatingInput | null = item?.verdict
    ? { verdict: item.verdict, stars: item.stars, review: item.review, hasSpoiler: item.hasSpoiler, visibility: item.visibility }
    : null;
  const [verdict, setVerdict] = useState(old?.verdict ?? null);
  const [stars, setStars] = useState(old?.stars ?? null);
  const [review, setReview] = useState(old?.review ?? '');
  const [hasSpoiler, setHasSpoiler] = useState(old?.hasSpoiler ?? false);
  const [visibility, setVisibility] = useState<Visibility>(old?.visibility ?? 'friends');
  const viewing = useViewing(null);
  const { busy, error, run } = useAction(messageFor);

  const save = (rating: RatingInput | null) =>
    run(async () => {
      if (withViewing) {
        if (!viewing.value) return;
        await logViewing(title, viewing.value, rating);
      } else if (rating) await saveRating(title, rating);
      onClose();
    });
  const dateMissing = withViewing && !viewing.value;

  return (
    <Sheet
      big
      title="Kaisi lagi?"
      subtitle={withViewing ? title.name : `Edit your verdict on ${title.name}`}
      onClose={onClose}
      footer={
        <>
          {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
          <Button label="Save" busy={busy} disabled={!verdict || dateMissing}
            onPress={() => { if (verdict) void save({ verdict, stars, review, hasSpoiler, visibility }); }} />
          {withViewing && !old && <Button kind="link" label="Save without a verdict" disabled={busy || dateMissing} onPress={() => void save(null)} />}
          {!withViewing && old && (
            <Button kind="link" label="Remove verdict" disabled={busy} onPress={() => void run(async () => { await removeRating(title, old); onClose(); })} />
          )}
        </>
      }>
      <View style={styles.stage}>
        <Poster rounded path={title.posterPath} name={title.name} width={112} />
        {verdict && <View style={styles.pressed}><Stamp solid value={verdict} size={34} tilt={-9} /></View>}
      </View>
      <VerdictPicker value={verdict} onChange={setVerdict} />
      <Txt variant="small" tone="muted" center>Stars are optional</Txt>
      <StarPicker value={stars} onChange={setStars} />
      {withViewing && viewing.fields}
      <Field label="Review (optional)" placeholder="What did you think?" multiline maxLength={500} value={review} onChangeText={setReview}
        hint={<Txt variant="small" tone="muted">{review.length} of 500</Txt>} />
      {review.trim() !== '' && (
        <Pressable accessibilityRole="switch" aria-checked={hasSpoiler} accessibilityLabel="Contains spoilers"
          onPress={() => setHasSpoiler(!hasSpoiler)} style={styles.toggle}>
          <Icon name={hasSpoiler ? 'checkbox-marked' : 'checkbox-blank-outline'} color={hasSpoiler ? colors.accentText : colors.muted} />
          <Txt>Contains spoilers</Txt>
        </Pressable>
      )}
      <Txt variant="label">Who can see your verdict?</Txt>
      <ChipRow<Visibility> wrap label="Who can see it" value={visibility} onChange={setVisibility}
        options={[{ value: 'friends', label: 'Friends' }, { value: 'only_me', label: 'Only me' }]} />
      {visibility === 'friends' && <Txt variant="small" tone="muted">Your friends can see your verdict, stars and review. Your diary stays private.</Txt>}
    </Sheet>
  );
}

function NoteSheet({ title, onClose }: { title: Summary; onClose: () => void }) {
  const { item } = useLibraryItem(title.id);
  const { saveNote } = useLibraryActions();
  const before = item?.note ?? null;
  const [body, setBody] = useState(before ?? '');
  const { busy, error, run } = useAction(messageFor);
  const save = (text: string) => void run(async () => { await saveNote(title, text, before); onClose(); });
  return (
    <Sheet title="Private note" subtitle={title.name} onClose={onClose}
      footer={
        <>
          {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
          <Button label="Save note" busy={busy} disabled={!body.trim() || body.trim() === before} onPress={() => save(body)} />
          {before && <Button kind="link" label="Delete note" disabled={busy} onPress={() => save('')} />}
        </>
      }>
      <Field label="Only you can ever see this" placeholder="Something to remember" multiline maxLength={2000} value={body} onChangeText={setBody} />
    </Sheet>
  );
}

function EntrySheet({ entry, onClose }: { entry: DiaryEntry; onClose: () => void }) {
  const { editViewing, deleteViewing } = useLibraryActions();
  const viewing = useViewing(entry);
  const used = useTags().data ?? [];
  const [tags, setTags] = useState(entry.tags);
  const [text, setText] = useState('');
  const add = (tag: string) => { setTags(addTags(tags, tag)); setText(''); };
  const ideas = used.filter((tag) => !tags.some((t) => t.toLowerCase() === tag.toLowerCase())).slice(0, 8);
  const { busy, error, run } = useAction(messageFor);
  return (
    <Sheet title="Edit diary entry" subtitle={joinFacts([entry.title.name, episodesLabel(entry.episodes)])} onClose={onClose}
      footer={
        <>
          {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
          <Button label="Save" busy={busy} disabled={!viewing.value}
            onPress={() => void run(async () => { if (viewing.value) await editViewing(entry, viewing.value, addTags(tags, text)); onClose(); })} />
          <Button kind="link" label="Delete this entry" disabled={busy} onPress={() => void run(async () => { await deleteViewing(entry); onClose(); })} />
          <Txt variant="small" tone="muted" center>{entry.episodes.length > 0 ? 'Deleting it also unticks the episodes.' : 'Deleting an entry keeps your verdict.'}</Txt>
        </>
      }>
      {viewing.fields}
      <Field label="Tags (optional)" placeholder="with family, festival" autoCapitalize="none" maxLength={100} value={text} submitBehavior="submit"
        onChangeText={(next) => (next.includes(',') ? add(next) : setText(next))} onSubmitEditing={() => add(text)}
        hint={<Txt variant="small" tone="muted">{tags.length >= 10 ? 'That is the most one entry can have.' : 'Only you see tags. Use them to filter your diary.'}</Txt>} />
      {tags.length > 0 && (
        <View style={styles.tags}>
          {tags.map((tag) => <Chip key={tag} selected label={`${tag}  ✕`} accessibilityLabel={`Remove tag ${tag}`} onPress={() => setTags(tags.filter((t) => t !== tag))} />)}
        </View>
      )}
      {ideas.length > 0 && tags.length < 10 && (
        <View style={styles.tags}>
          {ideas.map((tag) => <Chip key={tag} label={`+ ${tag}`} accessibilityLabel={`Add tag ${tag}`} onPress={() => add(tag)} />)}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center' },
  pressed: { position: 'absolute', alignItems: 'center' },
  action: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  date: { flexDirection: 'row', gap: space.md },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  toggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
