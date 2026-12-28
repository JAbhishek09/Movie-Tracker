import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type EpisodeInput, today as getToday, useLibraryActions, useLibraryItem } from '@/features/library/api';
import { episodeLabel, episodeTotal, furthest, hasSeen, nextUp, seenCount, waitingFor } from '@/features/library/episodes';
import { useSheet } from '@/features/library/sheets';
import { type Details, type Episode, seasonQuery, useSeason } from '@/features/titles/api';
import { joinFacts, longDate, plural, runtime } from '@/features/titles/format';
import { problemOf, problemText } from '@/lib/errors';
import { queryClient } from '@/lib/query';
import { useAction } from '@/lib/use-action';
import { colors, radius, space } from '@/theme';

import { Button } from './button';
import { ChipRow } from './chips';
import { Icon } from './icon';
import { ProgressBar } from './progress-bar';
import { ErrorState, Loading } from './state-view';
import { Txt } from './text';

const isOut = (episode: Episode, today: string) => !episode.airDate || episode.airDate <= today;
const toInput = (season: number) => (episode: Episode): EpisodeInput => ({ season, episode: episode.number, minutes: episode.runtime });

/** Seasons, episodes and how far you are. Any episode can be ticked in any order. */
export function Episodes({ title }: { title: Details }) {
  const { item, ready, loading } = useLibraryItem(title.id);
  const { setEpisodes } = useLibraryActions();
  const open = useSheet();
  const today = getToday();
  const seen = item?.episodesSeen ?? {};
  const next = nextUp(title.seasons, seen);
  const [chosen, setChosen] = useState<number | undefined>();
  // Waits for your progress, so the page opens on the right season.
  const season = chosen ?? (loading ? undefined : next?.season ?? title.seasons.at(-1)?.number);
  const episodes = useSeason(title.tmdbId, season);
  const { busy, error, run } = useAction((problem) => problemText[problemOf(problem)].body);

  const count = seenCount(seen);
  const total = Math.max(episodeTotal(title.seasons), count);
  const last = furthest(seen);
  const lastSeason = useSeason(title.tmdbId, last?.season);
  const missedBefore = last === null ? 0
    : title.seasons.filter((s) => s.number < last.season).reduce((sum, s) => sum + Math.max(0, s.episodeCount - (seen[s.number]?.length ?? 0)), 0)
      + (lastSeason.data ?? []).filter((e) => e.number < last.episode && !hasSeen(seen, { season: last.season, episode: e.number })).length;

  const waiting = waitingFor(next, title.nextEpisode, today);
  const loaded = episodes.data ?? [];
  const out = loaded.filter((e) => isOut(e, today));
  const seasonDone = season !== undefined && out.length > 0 && out.every((e) => hasSeen(seen, { season, episode: e.number }));
  const seasonName = title.seasons.find((s) => s.number === season)?.name ?? '';
  const nextLoaded = next?.season === season ? out.find((e) => e.number === next?.episode) : undefined;

  const toggle = (episode: Episode, on: boolean) => {
    if (season === undefined) return;
    // Stay on this season, even when its last episode moves "next" to another one.
    setChosen(season);
    void setEpisodes(title, [toInput(season)(episode)], on, on ? today : null);
  };
  const tickSeason = () => {
    if (season === undefined) return;
    setChosen(season);
    void setEpisodes(title, out.map(toInput(season)), !seasonDone, null, seasonDone ? `${seasonName} cleared` : `${seasonName} marked as watched`);
  };
  // Asks for each season instead of guessing numbers, because some shows keep counting across seasons.
  const tickEarlier = () =>
    run(async () => {
      if (!last) return;
      const lists = await Promise.all(title.seasons.filter((s) => s.number <= last.season).map(async (s) =>
        (await queryClient.fetchQuery(seasonQuery(title.tmdbId, s.number)))
          .filter((e) => s.number < last.season || e.number < last.episode)
          .map(toInput(s.number))));
      const missing = lists.flat().filter((e) => !hasSeen(seen, e));
      if (missing.length > 0) await setEpisodes(title, missing, true, null, `${plural(missing.length, 'episode')} marked as watched`);
    });

  const status = count === 0 ? (item?.timesWatched ? 'You marked the whole show as watched.' : 'Tick what you have seen.')
    : waiting ? `You are up to date. ${episodeLabel(waiting.season, waiting.number)} airs ${longDate(waiting.airDate)}.`
      : next ? `Next: ${episodeLabel(next.season, next.episode)}${nextLoaded ? `, ${nextLoaded.name}` : ''}`
        : 'That is every episode.';

  return (
    <View style={{ gap: space.md }}>
      <Txt variant="heading">Episodes</Txt>
      <View style={styles.card}>
        <Txt variant="label">{count} of {total} watched</Txt>
        <ProgressBar value={count} total={total} />
        <Txt variant="small" tone="muted">{status}</Txt>
        {count > 0 && !waiting && nextLoaded && season !== undefined && (
          <Button kind="outline" icon="check" label={`Mark ${episodeLabel(season, nextLoaded.number)} watched`} onPress={() => toggle(nextLoaded, true)} />
        )}
        {count > 0 && !next && !item?.timesWatched && (
          <Button icon="check-circle-outline" label="Finish and give a verdict" onPress={() => open({ kind: 'watch', title })} />
        )}
        {missedBefore > 0 && (
          <Button kind="link" busy={busy} label={`Mark ${plural(missedBefore, 'earlier episode')} too`} onPress={() => void tickEarlier()} />
        )}
        {error && <Txt variant="small" tone="accentText">{error}</Txt>}
      </View>
      <View style={styles.bleed}>
        <ChipRow<number | undefined> label="Season" value={season} onChange={setChosen} options={title.seasons.map((s) => {
          const done = (seen[s.number]?.length ?? 0) >= s.episodeCount;
          return { value: s.number, label: done ? `${s.name} ✓` : s.name };
        })} />
      </View>
      {episodes.isPending ? <Loading /> : episodes.isError ? (
        <ErrorState error={episodes.error} onRetry={() => void episodes.refetch()} />
      ) : loaded.length === 0 || season === undefined ? (
        <Txt tone="muted">No episodes listed yet.</Txt>
      ) : (
        <View style={styles.list}>
          {loaded.map((episode) => {
            const on = hasSeen(seen, { season, episode: episode.number });
            const locked = !ready || (!on && !isOut(episode, today));
            return (
              <Pressable key={episode.number} accessibilityRole="checkbox" aria-checked={on}
                accessibilityLabel={`Episode ${episode.number}, ${episode.name}`} disabled={locked} onPress={() => toggle(episode, !on)}
                style={({ pressed }) => [styles.episode, pressed && { opacity: 0.6 }]}>
                <Txt variant="label" tone="muted" style={{ width: 30 }}>{episode.number}</Txt>
                <View style={{ flex: 1 }}>
                  <Txt variant="label" tone={locked ? 'muted' : 'text'}>{episode.name}</Txt>
                  <Txt variant="small" tone="muted">
                    {isOut(episode, today) ? joinFacts([longDate(episode.airDate), runtime(episode.runtime)]) : `Airs ${longDate(episode.airDate)}`}
                  </Txt>
                </View>
                <Icon name={on ? 'check-circle' : locked ? 'clock-outline' : 'circle-outline'} color={on ? colors.accentText : colors.muted} size={26} />
              </Pressable>
            );
          })}
          {out.length > 0 && <Button kind="link" disabled={!ready} label={seasonDone ? `Clear ${seasonName}` : `Mark all of ${seasonName} watched`} onPress={tickSeason} />}
        </View>
      )}
      <Txt variant="small" tone="muted">Ticking one episode adds it to today’s diary. Marking several at once does not.</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  list: { paddingHorizontal: space.lg, paddingVertical: space.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  episode: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bleed: { marginHorizontal: -space.lg, flexGrow: 0 },
});
