import type { IconName } from '@/components/icon';
import type { Details, Season, Summary } from '@/features/titles/api';
import { colors } from '@/theme';

export type Verdict = 'must_watch' | 'worth_it' | 'one_time' | 'skip';
export type Place = 'home' | 'cinema';
export type Visibility = 'friends' | 'only_me';

export type EpisodeRef = { season: number; episode: number };
/** Ticked episode numbers, by season. */
export type Seen = Record<number, number[]>;

export type LibraryItem = Summary & {
  minutes: number | null;
  inWatchlist: boolean;
  watchlistedAt: string | null;
  favorite: boolean;
  favoritedAt: string | null;
  timesWatched: number;
  lastWatchedOn: string | null;
  watchedThisYear: number;
  episodesSeen: Seen;
  episodeMinutes: number;
  lastEpisodeAt: string | null;
  seasons: Season[];
  nextEpisode?: Details['nextEpisode'];
  verdict: Verdict | null;
  stars: number | null;
  review: string;
  hasSpoiler: boolean;
  visibility: Visibility;
  note: string | null;
  noteAt: string | null;
};

export type RatingInput = {
  verdict: Verdict;
  stars: number | null;
  review: string;
  hasSpoiler: boolean;
  visibility: Visibility;
};
export type ViewingInput = { watchedOn: string | null; place: Place | null };
/** One viewing as the server sends it. */
export type DiaryRow = ViewingInput & { id: number; title: Summary; season: number | null; episode: number | null; tags: string[] };
/** What the diary shows: a movie, a whole show, or a day's episodes of one show. */
export type DiaryEntry = ViewingInput & { ids: number[]; title: Summary; episodes: EpisodeRef[]; tags: string[] };

export const verdicts: { value: Verdict; label: string; meaning: string; icon: IconName; color: string }[] = [
  { value: 'must_watch', label: 'Must Watch', meaning: 'Tell everyone', icon: 'fire', color: colors.success },
  { value: 'worth_it', label: 'Worth It', meaning: 'Good time', icon: 'thumb-up-outline', color: '#79B8FF' },
  { value: 'one_time', label: 'One Time', meaning: 'Once is enough', icon: 'numeric-1-circle-outline', color: colors.star },
  { value: 'skip', label: 'Skip', meaning: 'Not for me', icon: 'close-circle-outline', color: '#FF8580' },
];
export const verdictInfo = (value: Verdict) => verdicts.find((v) => v.value === value) ?? verdicts[0]!;
