import type { Details, Season } from '@/features/titles/api';

import type { DiaryEntry, DiaryRow, EpisodeRef, LibraryItem, Seen } from './types';

export const seenCount = (seen: Seen) => Object.values(seen).reduce((sum, numbers) => sum + numbers.length, 0);
export const episodeTotal = (seasons: Season[]) => seasons.reduce((sum, season) => sum + season.episodeCount, 0);
export const hasSeen = (seen: Seen, { season, episode }: EpisodeRef) => seen[season]?.includes(episode) ?? false;

/** Started, but not marked as watched as a whole. */
export const isWatching = (item: LibraryItem) => item.timesWatched === 0 && seenCount(item.episodesSeen) > 0;

export function withEpisodes(seen: Seen, episodes: EpisodeRef[], on: boolean): Seen {
  const next: Seen = { ...seen };
  for (const { season, episode } of episodes) {
    const others = (next[season] ?? []).filter((n) => n !== episode);
    next[season] = on ? [...others, episode].sort((a, b) => a - b) : others;
    if (next[season].length === 0) delete next[season];
  }
  return next;
}

/** The furthest episode ticked so far. */
export function furthest(seen: Seen): EpisodeRef | null {
  const season = Math.max(...Object.keys(seen).map(Number));
  return Number.isFinite(season) ? { season, episode: Math.max(...(seen[season] ?? [])) } : null;
}

/**
 * What to watch next, from season sizes alone. A few long shows keep counting across
 * seasons (season 2 starts at 62), so `episode` is null when its number is a guess.
 */
export function nextUp(seasons: Season[], seen: Seen): { season: number; episode: number | null } | null {
  const last = furthest(seen);
  const first = seasons[0];
  if (!last) return first ? { season: first.number, episode: 1 } : null;
  const current = seasons.find((s) => s.number === last.season);
  const keepsCounting = current !== undefined && last.episode > current.episodeCount;
  if (current && (seen[current.number]?.length ?? 0) < current.episodeCount && (keepsCounting || last.episode < current.episodeCount)) {
    return { season: current.number, episode: last.episode + 1 };
  }
  const later = seasons.find((s) => s.number > last.season);
  if (later) return { season: later.number, episode: keepsCounting ? null : 1 };
  // At the end, with something skipped on the way.
  const gap = seasons.find((s) => (seen[s.number]?.length ?? 0) < s.episodeCount);
  return gap ? { season: gap.number, episode: null } : null;
}

/** The episode you are waiting for, when everything before it is done and it has not aired yet. */
export function waitingFor(next: ReturnType<typeof nextUp>, upcoming: Details['nextEpisode'], today: string) {
  if (!next || !upcoming || upcoming.airDate <= today || next.season !== upcoming.season) return null;
  return next.episode === null || next.episode === upcoming.number ? upcoming : null;
}

export const episodeLabel = (season: number, episode: number | null) => (episode === null ? `Season ${season}` : `S${season} E${episode}`);

/** "S1 E1–E3, E5 · S2 E1" */
export function episodesLabel(episodes: EpisodeRef[]) {
  const seasons = [...new Set(episodes.map((e) => e.season))].sort((a, b) => a - b);
  return seasons.map((season) => {
    const numbers = episodes.filter((e) => e.season === season).map((e) => e.episode).sort((a, b) => a - b);
    const runs: [number, number][] = [];
    for (const n of numbers) {
      const run = runs.at(-1);
      if (run && n === run[1] + 1) run[1] = n;
      else runs.push([n, n]);
    }
    return `S${season} ${runs.map(([from, to]) => (from === to ? `E${from}` : `E${from}–E${to}`)).join(', ')}`;
  }).join(' · ');
}

/** Episodes of one show watched on one day become a single diary entry. */
export function groupDiary(rows: DiaryRow[]): DiaryEntry[] {
  const entries = new Map<string, DiaryEntry>();
  for (const { id, season, episode, tags, ...row } of rows) {
    const isEpisode = season !== null && episode !== null;
    const key = isEpisode ? `${row.watchedOn}/${row.title.id}` : String(id);
    const entry = entries.get(key);
    if (!entry) entries.set(key, { ...row, ids: [id], tags, episodes: isEpisode ? [{ season, episode }] : [] });
    else if (isEpisode && !entry.ids.includes(id)) {
      entry.ids.push(id);
      entry.episodes.push({ season, episode });
      entry.place ??= row.place;
      entry.tags = [...new Set([...entry.tags, ...tags])];
    }
  }
  return [...entries.values()];
}

/** Adds what was typed to a list of tags. Commas split, and case does not make a new tag. */
export function addTags(tags: string[], text: string) {
  const next = [...tags];
  for (const tag of text.split(',').map((t) => t.trim().slice(0, 30).trim()).filter(Boolean)) {
    if (next.length < 10 && !next.some((t) => t.toLowerCase() === tag.toLowerCase())) next.push(tag);
  }
  return next;
}
