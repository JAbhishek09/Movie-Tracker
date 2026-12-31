// Talks to TMDB. No Deno or Supabase imports here, so it can be tested in Node.

export type TitleType = 'movie' | 'tv';

export type Summary = {
  id: number;
  tmdbId: number;
  type: TitleType;
  name: string;
  year: number | null;
  posterPath: string | null;
  genres: string[];
  score: number | null;
  overview: string;
  /** YYYY-MM-DD */
  releaseDate: string | null;
};
export type Person = { id: number; name: string; photoPath: string | null; knownFor: string };
/** Someone who made a title. A show has creators where a movie has directors. */
export type Maker = { id: number; name: string; role: 'director' | 'creator' | 'actor' };
/** A title, and who or what links it to the ones you like. */
export type Suggestion = Summary & { makers: Maker[] };
export type MakerRow = { maker: Maker; titles: Summary[] };
export type ForYou = {
  because: { type: TitleType; tmdbId: number; titles: Suggestion[] }[];
  /** People found in more than one of the titles you like, and what else they made. */
  people: Maker[];
  more: Suggestion[];
};
export type Season = { number: number; name: string; episodeCount: number };
export type Details = Summary & {
  backdropPath: string | null;
  runtime: number | null;
  endYear: number | null;
  language: string | null;
  directors: string[];
  cast: string[];
  /** Directors or creators first, then the cast in billing order. Missing from details saved before suggestions. */
  makers?: Maker[];
  budget: number | null;
  boxOffice: number | null;
  trailerKey: string | null;
  episodeCount: number | null;
  seasons: Season[];
  /** The next episode that has a date. Missing from details saved before M2B. */
  nextEpisode?: { season: number; number: number; airDate: string } | null;
  /** Latest day it came to Indian cinemas. Null if unknown, missing from details saved before M6. */
  cinemaDate?: string | null;
  similar: Summary[];
};
export type Episode = {
  number: number;
  name: string;
  runtime: number | null;
  airDate: string | null;
  stillPath: string | null;
};
export type Service = { id: number; name: string; logoPath: string | null };
export type OfferKind = 'stream' | 'free' | 'rent' | 'buy';
export type Offer = Service & { kind: OfferKind };
/** `offers` is null when the source could not be reached and nothing was saved. */
export type Availability = { titleId: number; offers: Offer[] | null; link: string | null };
export type Page<T> = {
  items: T[];
  page: number;
  totalPages: number;
  total: number;
  /** Actors and directors matching an "all" search. First page only. */
  people?: Person[];
};

export type SavedOffers = { titleId: number; type: TitleType; tmdbId: number; offers: Offer[] | null; link: string | null; at: string | null };
export type NewTitle = Omit<Summary, 'id'>;
/** Opens one title on one service. `channel` is set when it is part of an extra channel there. */
export type DirectLink = { service: LinkService; kind: 'subscription' | 'free' | 'rent' | 'buy' | 'addon'; channel: string | null; url: string };
export type LinkService = keyof typeof LINK_SITES;
// Only links to these sites are passed on to the app.
const LINK_SITES = {
  netflix: ['netflix.com'], prime: ['primevideo.com', 'amazon.com', 'amazon.in', 'amazon.co.uk', 'amazon.de'], hotstar: ['hotstar.com'],
  sonyliv: ['sonyliv.com'], zee5: ['zee5.com'], apple: ['apple.com'], crunchyroll: ['crunchyroll.com'], mubi: ['mubi.com'],
};
const LINK_KINDS = ['subscription', 'free', 'rent', 'buy', 'addon'] as const;
type RawLink = { service?: { id?: string }; type?: string; link?: string; addon?: { name?: string } };

export function toLinks(raw: RawLink[] | undefined): DirectLink[] {
  const found: DirectLink[] = [];
  for (const option of Array.isArray(raw) ? raw : []) {
    const service = option.service?.id as LinkService;
    const kind = LINK_KINDS.find((k) => k === option.type);
    if (!kind || !Object.hasOwn(LINK_SITES, service ?? '') || !option.link || !URL.canParse(option.link)) continue;
    const { protocol, hostname, href } = new URL(option.link);
    if (protocol !== 'https:' || !LINK_SITES[service].some((site) => hostname === site || hostname.endsWith(`.${site}`))) continue;
    const channel = option.addon?.name ?? null;
    // The same page is listed once for each picture quality.
    if (!found.some((l) => l.service === service && l.kind === kind && l.channel === channel)) found.push({ service, kind, channel, url: href });
  }
  return found;
}

type RawReleases = { results?: { iso_3166_1: string; release_dates?: { type: number; release_date: string }[] }[] };
// TMDB's codes for a limited and a normal cinema release.
const IN_CINEMAS = [2, 3];
export function toCinemaDate(raw: RawReleases | undefined): string | null {
  const days = (raw?.results?.find((r) => r.iso_3166_1 === 'IN')?.release_dates ?? [])
    .filter((d) => IN_CINEMAS.includes(d.type) && /^\d{4}-\d{2}-\d{2}/.test(d.release_date)).map((d) => d.release_date.slice(0, 10)).sort();
  return days.at(-1) ?? null;
}

export type Deps = {
  token: string | undefined;
  /** Key for direct links. Without it the app opens each service's search instead. */
  linksKey?: string;
  mayLookUpLink: () => Promise<boolean>;
  readLinks: (country: string, titleId: number) => Promise<{ type: TitleType; tmdbId: number; links: DirectLink[] | null; at: string | null } | null>;
  saveLinks: (country: string, titleId: number, links: DirectLink[]) => Promise<void>;
  fetch: typeof fetch;
  withinQuota: () => Promise<boolean>;
  /** Saves titles and returns their ids, keyed `type:tmdbId`. */
  saveTitles: (titles: NewTitle[]) => Promise<Map<string, number>>;
  readDetails: (type: TitleType, tmdbId: number) => Promise<{ details: Details; at: string } | null>;
  saveDetails: (details: Details) => Promise<void>;
  /** Titles we know, with the last saved offers for that country if there are any. */
  readOffers: (country: string, titleIds: number[]) => Promise<SavedOffers[]>;
  saveOffers: (country: string, offers: { titleId: number; offers: Offer[]; link: string | null }[]) => Promise<void>;
  now?: () => number;
};

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

// api.tmdb.org is TMDB's second address for the same API. Some Indian networks
// block api.themoviedb.org.
const BASE = 'https://api.tmdb.org/3';
const DAY_MS = 24 * 60 * 60 * 1000;
const FRESH_MS = 7 * DAY_MS;
export const MAX_TITLES = 20;
export const MAX_SEEDS = 12;
const ROW = 30;
const LINKS_FRESH_MS = 14 * DAY_MS;

const GENRE_NAMES: Record<number, string> = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary',
  18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi', 10770: 'TV Movie', 53: 'Thriller',
  10752: 'War', 37: 'Western', 10759: 'Action & Adventure', 10762: 'Kids', 10763: 'News',
  10764: 'Reality', 10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10767: 'Talk', 10768: 'War & Politics',
};

// TMDB has no "biography" genre, and TV has no thriller, horror or romance.
// Those use TMDB keywords instead.
type GenreRule = { genre: number } | { keyword: string };
export const GENRE_RULES: Record<string, Record<TitleType, GenreRule>> = {
  action: { movie: { genre: 28 }, tv: { genre: 10759 } },
  thriller: { movie: { genre: 53 }, tv: { keyword: 'thriller' } },
  'sci-fi': { movie: { genre: 878 }, tv: { genre: 10765 } },
  comedy: { movie: { genre: 35 }, tv: { genre: 35 } },
  drama: { movie: { genre: 18 }, tv: { genre: 18 } },
  horror: { movie: { genre: 27 }, tv: { keyword: 'horror' } },
  romance: { movie: { genre: 10749 }, tv: { keyword: 'romance' } },
  mystery: { movie: { genre: 9648 }, tv: { genre: 9648 } },
  crime: { movie: { genre: 80 }, tv: { genre: 80 } },
  adventure: { movie: { genre: 12 }, tv: { genre: 10759 } },
  fantasy: { movie: { genre: 14 }, tv: { genre: 10765 } },
  animation: { movie: { genre: 16 }, tv: { genre: 16 } },
  documentary: { movie: { genre: 99 }, tv: { genre: 99 } },
  biography: { movie: { keyword: 'biography' }, tv: { keyword: 'biography' } },
};

type Raw = {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  vote_average?: number;
  vote_count?: number;
  overview?: string;
  adult?: boolean;
  popularity?: number;
};
type RawPage<T> = { results?: T[]; page?: number; total_pages?: number; total_results?: number };
type RawPerson = { id: number; name: string; profile_path?: string | null; known_for_department?: string };
type RawService = { provider_id: number; provider_name: string; logo_path?: string | null; display_priorities?: Record<string, number> };
type RawOffers = { link?: string } & Partial<Record<'flatrate' | 'free' | 'ads' | 'rent' | 'buy', RawService[]>>;
type RawVideo = { site: string; type: string; key: string; official?: boolean };
type RawDetails = Raw & {
  backdrop_path?: string | null;
  runtime?: number | null;
  episode_run_time?: number[];
  last_air_date?: string | null;
  status?: string;
  original_language?: string;
  spoken_languages?: { iso_639_1: string; english_name: string }[];
  created_by?: { id: number; name: string }[];
  credits?: { cast?: { id: number; name: string }[]; crew?: { id: number; name: string; job: string }[] };
  budget?: number;
  revenue?: number;
  videos?: { results?: RawVideo[] };
  release_dates?: RawReleases;
  number_of_episodes?: number;
  seasons?: { season_number: number; name: string; episode_count: number }[];
  recommendations?: RawPage<Raw>;
  next_episode_to_air?: { season_number: number; episode_number: number; air_date?: string | null } | null;
};

type RawCredit = Raw & { job?: string; character?: string; order?: number; episode_count?: number };

// Talk shows, news and reality are full of guests, not performances.
const NOT_ACTING = [10767, 10763, 10764];
const AS_THEMSELVES = /\b(self|himself|herself|themselves|uncredited|archive footage)\b/i;
const MAKER_JOBS = { director: ['Director'], creator: ['Creator', 'Director', 'Executive Producer'] };
const MIN_VOTES = 20;
const MIN_SCORE = 5.5;

/** From 0 to about 4. Few votes pull a score towards average, and well-known titles get a small push. */
function qualityOf(raw: Raw): number {
  const votes = raw.vote_count ?? 0;
  const fair = (votes * (raw.vote_average ?? 0) + 150 * 6.5) / (votes + 150);
  return Math.max(0, fair - 6) + 0.4 * Math.log10(votes + 1);
}

/** What someone is really known for: no cameos, guest spots, unrated or poorly rated titles. Best first. */
export function bestCredits(role: Maker['role'], credits: { cast?: RawCredit[]; crew?: RawCredit[] } | undefined): { title: NewTitle; quality: number }[] {
  const mine = role === 'actor'
    ? (credits?.cast ?? []).filter((c) => !AS_THEMSELVES.test(c.character ?? '') && !(c.genre_ids ?? []).some((g) => NOT_ACTING.includes(g))
      && (c.media_type === 'tv' ? (c.episode_count ?? 0) >= 3 : (c.order ?? 0) <= 9))
    : (credits?.crew ?? []).filter((c) => MAKER_JOBS[role].includes(c.job ?? ''));
  const good = mine.filter((c) => !c.adult && (c.media_type === 'movie' || c.media_type === 'tv')
    && (c.vote_count ?? 0) >= MIN_VOTES && (c.vote_average ?? 0) >= MIN_SCORE);
  // Someone with two jobs on a title is listed twice.
  return [...new Map(good.map((c) => [`${c.media_type}:${c.id}`, c])).values()]
    .map((c) => ({ title: toTitle(c, c.media_type as TitleType), quality: qualityOf(c) }))
    .sort((a, b) => b.quality - a.quality);
}

// Movies and shows use different genre lists. The closest match in the other one.
const TO_TV: Record<number, number> = { 28: 10759, 12: 10759, 878: 10765, 14: 10765, 10752: 10768, 53: 80, 27: 9648, 10749: 18, 36: 18, 10402: 18 };
const TO_MOVIE: Record<number, number> = { 10759: 28, 10765: 878, 10768: 10752, 10762: 10751, 10766: 18 };
const NOT_STORIES = '10763,10764,10766,10767';

export const MOODS = ['thrilled', 'happy', 'emotional', 'scared', 'inspired', 'anything'] as const;
type Mood = (typeof MOODS)[number];
type MoodRule = { genres: number[] } | { genre: string };
const MOOD_RULES: Record<Exclude<Mood, 'anything'>, Record<TitleType, MoodRule>> = {
  thrilled: { movie: { genres: [53, 80, 28] }, tv: { genres: [80, 9648, 10759] } },
  happy: { movie: { genres: [35] }, tv: { genres: [35] } },
  emotional: { movie: { genres: [18, 10749] }, tv: { genres: [18] } },
  scared: { movie: { genres: [27] }, tv: { genre: 'horror' } },
  inspired: { movie: { genre: 'biography' }, tv: { genre: 'biography' } },
};
// With the family: the same feeling, without the violence.
const FAMILY_RULES: Partial<Record<Mood, Record<TitleType, MoodRule>>> = {
  thrilled: { movie: { genres: [12, 9648] }, tv: { genres: [9648, 10765] } },
  scared: { movie: { genres: [14, 9648] }, tv: { genres: [9648, 10765] } },
};
// In India, films in Indian languages come up beside English ones.
const LANGUAGES: Record<string, string> = { IN: 'hi|ta|te|ml|kn|mr|bn|pa|en' };

const keyOf = (t: { type: TitleType; tmdbId: number }) => `${t.type}:${t.tmdbId}`;
/** A director says most about a movie, then the leads. Later names count less. */
const weighMakers = (makers: Maker[]) => {
  let billing = 0;
  return makers.map((maker) => ({ maker, weight: maker.role === 'actor' ? Math.max(0.5, 2.5 - 0.6 * billing++) : 3 }));
};

const yearOf = (date?: string | null) => (date && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null);

const dateOf = (date?: string | null) => (date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null);

export function toTitle(raw: Raw, type: TitleType): NewTitle {
  const ids = raw.genre_ids ?? raw.genres?.map((g) => g.id) ?? [];
  return {
    tmdbId: raw.id,
    type,
    name: raw.title ?? raw.name ?? 'Untitled',
    year: yearOf(raw.release_date ?? raw.first_air_date),
    posterPath: raw.poster_path ?? null,
    genres: ids.map((id) => GENRE_NAMES[id]).filter((g): g is string => Boolean(g)),
    score: raw.vote_count && raw.vote_average ? Math.round(raw.vote_average * 10) / 10 : null,
    overview: raw.overview ?? '',
    releaseDate: dateOf(raw.release_date ?? raw.first_air_date),
  };
}

function whole(value: unknown, min: number, max: number, fallback?: number): number {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(400, 'bad_request');
  }
  return value;
}
function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback?: T): T {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
    throw new ApiError(400, 'bad_request');
  }
  return value as T;
}

function countryOf(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Z]{2}$/.test(value)) throw new ApiError(400, 'bad_request');
  return value;
}

function makersOf(value: unknown): Maker[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 3) throw new ApiError(400, 'bad_request');
  return value.map((m: Partial<Maker> | null) => {
    if (typeof m?.name !== 'string' || m.name.length > 200) throw new ApiError(400, 'bad_request');
    return { id: whole(m.id, 1, 2_000_000_000), name: m.name, role: oneOf(m.role, ['director', 'creator', 'actor'] as const) };
  });
}

export async function handle(body: unknown, deps: Deps): Promise<unknown> {
  if (typeof body !== 'object' || body === null) throw new ApiError(400, 'bad_request');
  const input = body as Record<string, unknown>;
  if (!deps.token) throw new ApiError(503, 'not_configured');
  if (!(await deps.withinQuota())) throw new ApiError(429, 'too_many_requests');

  const tmdb = async <T>(path: string, params: Record<string, string | number> = {}): Promise<T> => {
    const url = new URL(BASE + path);
    for (const [key, value] of Object.entries({ language: 'en-US', ...params })) {
      url.searchParams.set(key, String(value));
    }
    let response: Response;
    try {
      response = await deps.fetch(url, {
        headers: { Authorization: `Bearer ${deps.token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new ApiError(502, 'source_unavailable');
    }
    if (response.status === 404) throw new ApiError(404, 'not_found');
    if (response.status === 401) throw new ApiError(503, 'not_configured');
    if (!response.ok) throw new ApiError(502, 'source_unavailable');
    return (await response.json()) as T;
  };

  const save = async (titles: NewTitle[]): Promise<Summary[]> => {
    const unique = [...new Map(titles.map((t) => [`${t.type}:${t.tmdbId}`, t])).values()];
    if (unique.length === 0) return [];
    const ids = await deps.saveTitles(unique);
    return unique.flatMap((t) => {
      const id = ids.get(`${t.type}:${t.tmdbId}`);
      return id === undefined ? [] : [{ id, ...t }];
    });
  };

  const page = async (raw: RawPage<Raw>, type?: TitleType): Promise<Page<Summary>> => ({
    items: await save(
      (raw.results ?? [])
        .filter((r) => !r.adult && (type || r.media_type === 'movie' || r.media_type === 'tv'))
        .map((r) => toTitle(r, type ?? (r.media_type as TitleType))),
    ),
    page: raw.page ?? 1,
    totalPages: Math.min(raw.total_pages ?? 1, 500),
    total: raw.total_results ?? 0,
  });

  const genreFilter = async (slug: string, type: TitleType): Promise<Record<string, number>> => {
    const rule = GENRE_RULES[slug]?.[type];
    if (!rule) throw new ApiError(400, 'bad_request');
    if ('genre' in rule) return { with_genres: rule.genre };
    const found = await tmdb<RawPage<{ id: number; name: string }>>('/search/keyword', { query: rule.keyword });
    const match = found.results?.find((k) => k.name.toLowerCase() === rule.keyword);
    if (!match) throw new ApiError(404, 'not_found');
    return { with_keywords: match.id };
  };

  const loadDetails = async (type: TitleType, tmdbId: number): Promise<Details> => {
    const cached = await deps.readDetails(type, tmdbId);
    const age = cached ? (deps.now?.() ?? Date.now()) - Date.parse(cached.at) : Infinity;
    const complete = cached?.details.makers !== undefined && (type === 'tv' || cached.details.cinemaDate !== undefined);
    if (cached && complete && age < FRESH_MS) return cached.details;
    try {
      const raw = await tmdb<RawDetails>(`/${type}/${tmdbId}`, {
        append_to_response: type === 'movie' ? 'credits,videos,recommendations,release_dates' : 'credits,videos,recommendations',
      });
      if (raw.adult) throw new ApiError(404, 'not_found');
      const [saved] = await save([toTitle(raw, type)]);
      if (!saved) throw new ApiError(500, 'server_error');
      const similar = await save(
        (raw.recommendations?.results ?? []).filter((r) => !r.adult).slice(0, 12)
          .map((r) => toTitle(r, r.media_type === 'tv' || r.media_type === 'movie' ? r.media_type : type)),
      );
      const details = { ...toDetails(raw, saved, similar), cinemaDate: toCinemaDate(raw.release_dates) };
      await deps.saveDetails(details);
      return details;
    } catch (error) {
      // Old details are better than none while TMDB is down.
      if (cached && error instanceof ApiError && error.code === 'source_unavailable') return cached.details;
      throw error;
    }
  };

  /** Null when it could not be loaded, so one missing part does not lose the rest. */
  const orNull = async <T>(work: Promise<T>): Promise<T | null> => {
    try {
      return await work;
    } catch (error) {
      if (error instanceof ApiError && (error.code === 'not_found' || error.code === 'source_unavailable')) return null;
      throw error;
    }
  };
  const creditsOf = (maker: Maker) => orNull(
    tmdb<{ cast?: RawCredit[]; crew?: RawCredit[] }>(`/person/${maker.id}/combined_credits`).then((raw) => bestCredits(maker.role, raw)),
  );

  switch (input.action) {
    case 'search': {
      const query = typeof input.query === 'string' ? input.query.trim() : '';
      if (query.length < 1 || query.length > 100) throw new ApiError(400, 'bad_request');
      const tab = oneOf(input.tab, ['all', 'movie', 'tv', 'person'] as const, 'all');
      const params = { query, page: whole(input.page, 1, 500, 1), include_adult: 'false' };
      if (tab === 'person') {
        const raw = await tmdb<RawPage<RawPerson & { adult?: boolean }>>('/search/person', params);
        const people: Page<Person> = {
          items: (raw.results ?? []).filter((p) => !p.adult).map(toPerson),
          page: raw.page ?? 1,
          totalPages: Math.min(raw.total_pages ?? 1, 500),
          total: raw.total_results ?? 0,
        };
        return people;
      }
      if (tab === 'all') {
        const raw = await tmdb<RawPage<Raw & Partial<RawPerson>>>('/search/multi', params);
        const people = (raw.results ?? [])
          // No photo usually means a little-known person who only happens to share the name.
          .filter((r) => r.media_type === 'person' && !r.adult && r.profile_path)
          .slice(0, 3)
          .map((r) => toPerson(r as RawPerson));
        return { ...(await page(raw)), ...(params.page === 1 && { people }) };
      }
      return page(await tmdb<RawPage<Raw>>(`/search/${tab}`, params), tab);
    }

    case 'trending':
      return page(await tmdb<RawPage<Raw>>('/trending/all/week'));

    case 'in_cinemas':
      return page(await tmdb<RawPage<Raw>>('/movie/now_playing', { region: 'IN' }), 'movie');

    case 'browse': {
      const type = oneOf(input.type, ['movie', 'tv'] as const, 'movie');
      const sort = oneOf(input.sort, ['popular', 'rating', 'newest'] as const, 'popular');
      const dateField = type === 'movie' ? 'primary_release_date' : 'first_air_date';
      const today = new Date(deps.now?.() ?? Date.now()).toISOString().slice(0, 10);
      const params: Record<string, string | number> = {
        ...(input.genre === undefined ? {} : await genreFilter(String(input.genre), type)),
        page: whole(input.page, 1, 500, 1),
        include_adult: 'false',
        sort_by: { popular: 'popularity.desc', rating: 'vote_average.desc', newest: `${dateField}.desc` }[sort],
        'vote_count.gte': { popular: 0, rating: 300, newest: 5 }[sort],
        [`${dateField}.lte`]: today,
      };
      if (input.year !== undefined) {
        params[type === 'movie' ? 'primary_release_year' : 'first_air_date_year'] = whole(input.year, 1880, 2100);
      }
      if (input.minScore !== undefined) params['vote_average.gte'] = whole(input.minScore, 1, 9);
      if (input.language !== undefined) {
        if (typeof input.language !== 'string' || !/^[a-z]{2}$/.test(input.language)) {
          throw new ApiError(400, 'bad_request');
        }
        params.with_original_language = input.language;
      }
      return page(await tmdb<RawPage<Raw>>(`/discover/${type}`, params), type);
    }

    case 'title': {
      const type = oneOf(input.type, ['movie', 'tv'] as const);
      const tmdbId = whole(input.tmdbId, 1, 2_000_000_000);
      return loadDetails(type, tmdbId);
    }

    // Other titles by the people who made one title.
    case 'more_from': {
      const makers = makersOf(input.makers);
      const except = `${oneOf(input.type, ['movie', 'tv'] as const)}:${whole(input.tmdbId, 1, 2_000_000_000)}`;
      const found = await Promise.all(makers.map(creditsOf));
      // An error is tried again later. An empty answer would be kept.
      if (found.every((f) => f === null)) throw new ApiError(502, 'source_unavailable');
      const rows = found.map((f) => (f ?? []).map((c) => c.title).filter((t) => keyOf(t) !== except).slice(0, ROW));
      const saved = new Map((await save(rows.flat())).map((t) => [keyOf(t), t]));
      return makers.map((maker, i): MakerRow => ({
        maker, titles: (rows[i] ?? []).flatMap((t) => saved.get(keyOf(t)) ?? []),
      })).filter((row) => row.titles.length > 0);
    }

    // "Can't decide?" A page of titles that fit, for the app to pick one from.
    case 'mood': {
      const mood = oneOf(input.mood, MOODS);
      const time = oneOf(input.time, ['short', 'long', 'series'] as const);
      const company = oneOf(input.company, ['alone', 'friends', 'family'] as const);
      const country = countryOf(input.country);
      const services = Array.isArray(input.services) ? input.services.slice(0, 60).map((id) => whole(id, 1, 2_000_000_000)) : [];
      const type: TitleType = time === 'series' ? 'tv' : 'movie';
      const rule = mood === 'anything' ? null : ((company === 'family' && FAMILY_RULES[mood]?.[type]) || MOOD_RULES[mood][type]);
      return page(await tmdb<RawPage<Raw>>(`/discover/${type}`, {
        ...(rule && ('genre' in rule ? await genreFilter(rule.genre, type) : { with_genres: rule.genres.join('|') })),
        without_genres: [NOT_STORIES, ...(company === 'family' ? ['27', '80', '53'] : [])].join(','),
        ...(time === 'short' && { 'with_runtime.lte': 120, 'with_runtime.gte': 60 }), ...(time === 'long' && { 'with_runtime.gte': 121 }),
        ...(services.length > 0 && { with_watch_providers: services.join('|'), watch_region: country, with_watch_monetization_types: 'flatrate|free|ads' }),
        ...(LANGUAGES[country] && { with_original_language: LANGUAGES[country] }),
        // Friends agree on what everyone has heard of. Alone, the best rated.
        sort_by: company === 'alone' ? 'vote_average.desc' : 'popularity.desc',
        'vote_count.gte': type === 'tv' ? 50 : 150, 'vote_average.gte': 6.5, include_adult: 'false', page: whole(input.page, 1, 20, 1),
      }), type);
    }

    // Shows that feel like a movie, or movies that feel like a show. TMDB only suggests the same kind.
    case 'across': {
      const type = oneOf(input.type, ['movie', 'tv'] as const);
      const other: TitleType = type === 'movie' ? 'tv' : 'movie';
      const raw = await tmdb<RawDetails>(`/${type}/${whole(input.tmdbId, 1, 2_000_000_000)}`);
      const map = type === 'movie' ? TO_TV : TO_MOVIE;
      const genres = [...new Set((raw.genres ?? []).map((g) => map[g.id] ?? g.id))].filter((id) => GENRE_NAMES[id]);
      if (genres.length === 0) return [];
      const language = /^[a-z]{2}$/.test(raw.original_language ?? '') ? raw.original_language as string : 'en';
      const find = async (params: Record<string, string | number>) => (await tmdb<RawPage<Raw>>(`/discover/${other}`, {
        with_genres: genres.join('|'), include_adult: 'false', sort_by: 'vote_average.desc', ...(other === 'tv' && { without_genres: NOT_STORIES }), ...params,
      })).results ?? [];
      // Same language first. Outside English, good shows have far fewer votes.
      const near = await find({ with_original_language: language, 'vote_count.gte': language === 'en' ? 500 : MIN_VOTES });
      const all = near.length >= 6 || language === 'en' ? near : [...near, ...(await find({ with_original_language: 'en', 'vote_count.gte': 1000 }))];
      const shared = (r: Raw) => (r.genre_ids ?? []).filter((id) => genres.includes(id)).length;
      const isNear = (r: Raw) => Number(near.includes(r));
      return save(all.filter((r) => !r.adult && (r.vote_average ?? 0) >= MIN_SCORE)
        .sort((a, b) => isNear(b) - isNear(a) || shared(b) - shared(a)).map((r) => toTitle(r, other)));
    }

    // `seeds` are titles the person likes, best first. The first `spotlight` get a row of their own.
    case 'for_you': {
      if (!Array.isArray(input.seeds) || input.seeds.length < 1 || input.seeds.length > MAX_SEEDS) throw new ApiError(400, 'bad_request');
      const seeds = input.seeds.map((s: Record<string, unknown> | null) => ({
        type: oneOf(s?.type, ['movie', 'tv'] as const), tmdbId: whole(s?.tmdbId, 1, 2_000_000_000), loved: s?.loved === true,
      }));
      const spotlight = whole(input.spotlight, 1, 2, 2);
      const loaded = await Promise.all(seeds.map(async (seed) => ({ ...seed, details: await orNull(loadDetails(seed.type, seed.tmdbId)) })));
      const liked = loaded.flatMap((s) => (s.details ? [{ ...s, details: s.details, makers: weighMakers(s.details.makers ?? []) }] : []));
      if (liked.length === 0) throw new ApiError(502, 'source_unavailable');

      // Who keeps coming back? One person can be a director in one title and an actor in another.
      const tally = new Map<string, { maker: Maker; weight: number; times: number }>();
      for (const title of liked) {
        for (const { maker, weight } of title.makers) {
          const seen = tally.get(`${maker.role}:${maker.id}`) ?? { maker, weight: 0, times: 0 };
          tally.set(`${maker.role}:${maker.id}`, { maker, weight: seen.weight + weight * (title.loved ? 1.5 : 1), times: seen.times + 1 });
        }
      }
      const regulars = [...tally.values()].filter((t) => t.times > 1).sort((a, b) => b.weight - a.weight).slice(0, 5);
      const lit = seeds.slice(0, spotlight).flatMap((seed) => liked.find((l) => keyOf(l) === keyOf(seed)) ?? []);
      const leads = (l: (typeof liked)[number]) => [...l.makers].sort((a, b) => b.weight - a.weight).slice(0, 3);
      const wanted = new Map([...lit.flatMap(leads), ...regulars].map(({ maker }) => [`${maker.role}:${maker.id}`, maker]));
      const credits = new Map(await Promise.all([...wanted].map(async ([key, maker]) => [key, (await creditsOf(maker)) ?? []] as const)));

      const known = new Set(seeds.map(keyOf));
      type Pick = { title: NewTitle; makers: Maker[]; points: number };
      const gather = (makers: { maker: Maker; weight: number }[], similar: Summary[], genres: string[]): Pick[] => {
        const picks = new Map<string, Pick>();
        for (const { maker, weight } of makers) {
          for (const { title, quality } of credits.get(`${maker.role}:${maker.id}`) ?? []) {
            const pick = picks.get(keyOf(title)) ?? { title, makers: [], points: quality };
            picks.set(keyOf(title), { ...pick, makers: [...pick.makers, maker], points: pick.points + weight });
          }
        }
        for (const { id: _, ...title } of similar) {
          if ((title.score ?? 0) < MIN_SCORE) continue;
          const pick = picks.get(keyOf(title)) ?? { title, makers: [], points: Math.max(0, (title.score ?? 0) - 6) };
          picks.set(keyOf(title), { ...pick, points: pick.points + 2.5 });
        }
        const shared = (title: NewTitle) => (genres.length ? title.genres.filter((g) => genres.includes(g)).length / genres.length : 0);
        return [...picks.values()].filter((p) => !known.has(keyOf(p.title)))
          .map((p) => ({ ...p, points: p.points + 1.5 * shared(p.title) })).sort((a, b) => b.points - a.points);
      };

      const because = lit.map((l) => ({ type: l.type, tmdbId: l.tmdbId, picks: gather(leads(l), l.details.similar, l.details.genres).slice(0, ROW) }));
      const top = regulars[0]?.weight ?? 1;
      const more = gather(regulars.map((r) => ({ maker: r.maker, weight: (3 * r.weight) / top })), [], []).slice(0, ROW);
      const saved = new Map((await save([...because.flatMap((b) => b.picks), ...more].map((p) => p.title))).map((t) => [keyOf(t), t]));
      const finish = (picks: Pick[]) => picks.flatMap((p): Suggestion[] => {
        const title = saved.get(keyOf(p.title));
        return title ? [{ ...title, makers: p.makers }] : [];
      });
      const answer: ForYou = {
        because: because.map(({ picks, ...seed }) => ({ ...seed, titles: finish(picks) })),
        people: regulars.map((r) => r.maker), more: finish(more),
      };
      return answer;
    }

    case 'season': {
      const tmdbId = whole(input.tmdbId, 1, 2_000_000_000);
      const season = whole(input.season, 0, 200);
      const raw = await tmdb<{
        episodes?: {
          episode_number: number; name: string; runtime?: number | null;
          air_date?: string | null; still_path?: string | null;
        }[];
      }>(`/tv/${tmdbId}/season/${season}`);
      return (raw.episodes ?? []).map((e): Episode => ({
        number: e.episode_number,
        name: e.name,
        runtime: e.runtime || null,
        airDate: e.air_date || null,
        stillPath: e.still_path ?? null,
      }));
    }

    // Where to watch. TMDB gets this from JustWatch, which must be credited wherever it is shown.
    case 'offers': {
      const country = countryOf(input.country);
      const ids = Array.isArray(input.titleIds) ? [...new Set(input.titleIds.map((id) => whole(id, 1, Number.MAX_SAFE_INTEGER)))] : [];
      if (ids.length < 1 || ids.length > MAX_TITLES) throw new ApiError(400, 'bad_request');
      const now = deps.now?.() ?? Date.now();
      const saved = await deps.readOffers(country, ids);
      const fresh: { titleId: number; offers: Offer[]; link: string | null }[] = [];
      const answer = await Promise.all(saved.map(async (title): Promise<Availability> => {
        const { titleId, offers, link } = title;
        if (offers && title.at && now - Date.parse(title.at) < DAY_MS) return { titleId, offers, link };
        try {
          const raw = await tmdb<{ results?: Record<string, RawOffers> }>(`/${title.type}/${title.tmdbId}/watch/providers`);
          const found = { titleId, ...toOffers(raw.results?.[country]) };
          fresh.push(found);
          return found;
        } catch (error) {
          if (error instanceof ApiError && error.code === 'not_configured') throw error;
          return { titleId, offers, link };
        }
      }));
      if (fresh.length > 0) await deps.saveOffers(country, fresh);
      return answer;
    }

    // Direct links from Streaming Availability API by Movie of the Night, credited on the About page.
    // Never fails because of that service: the app then opens a search instead.
    case 'links': {
      const country = countryOf(input.country);
      const titleId = whole(input.titleId, 1, Number.MAX_SAFE_INTEGER);
      const saved = await deps.readLinks(country, titleId);
      if (!saved) throw new ApiError(404, 'not_found');
      const now = deps.now?.() ?? Date.now();
      if (saved.links && saved.at && now - Date.parse(saved.at) < LINKS_FRESH_MS) return saved.links;
      if (!deps.linksKey || !(await deps.mayLookUpLink())) return saved.links ?? [];
      try {
        const url = new URL(`https://api.movieofthenight.com/v4/shows/${saved.type}/${saved.tmdbId}`);
        url.searchParams.set('country', country.toLowerCase());
        url.searchParams.set('series_granularity', 'show');
        const response = await deps.fetch(url, { headers: { 'X-API-Key': deps.linksKey, Accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
        // "Not known there" is an answer worth keeping too. Anything else may be better next time.
        if (!response.ok && response.status !== 404) {
          console.error('direct links refused', response.status);
          return saved.links ?? [];
        }
        const raw = response.ok ? ((await response.json()) as { streamingOptions?: Record<string, RawLink[]> }) : {};
        const links = toLinks(raw.streamingOptions?.[country.toLowerCase()]);
        await deps.saveLinks(country, titleId, links);
        return links;
      } catch (error) {
        console.error('direct links failed', error instanceof Error ? error.name : 'unknown');
        return saved.links ?? [];
      }
    }

    case 'services': {
      const country = countryOf(input.country);
      const lists = await Promise.all((['movie', 'tv'] as const).map((type) =>
        tmdb<{ results?: RawService[] }>(`/watch/providers/${type}`, { watch_region: country })));
      const rank = (s: RawService) => s.display_priorities?.[country] ?? 999;
      return [...new Map(lists.flatMap((l) => l.results ?? []).map((s) => [s.provider_id, s])).values()]
        .sort((a, b) => rank(a) - rank(b))
        .slice(0, 60)
        .map(toService);
    }

    case 'person': {
      const personId = whole(input.personId, 1, 2_000_000_000);
      const raw = await tmdb<RawPerson & { combined_credits?: { cast?: Raw[]; crew?: (Raw & { job?: string })[] } }>(
        `/person/${personId}`, { append_to_response: 'combined_credits' },
      );
      const credits = raw.known_for_department === 'Directing'
        ? (raw.combined_credits?.crew ?? []).filter((c) => c.job === 'Director')
        : (raw.combined_credits?.cast ?? []);
      const best = credits
        .filter((c) => !c.adult && (c.media_type === 'movie' || c.media_type === 'tv'))
        .sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0))
        .slice(0, 40);
      return { ...toPerson(raw), titles: await save(best.map((c) => toTitle(c, c.media_type as TitleType))) };
    }

    default:
      throw new ApiError(400, 'bad_request');
  }
}

const toService = (raw: RawService): Service => ({ id: raw.provider_id, name: raw.provider_name, logoPath: raw.logo_path ?? null });

function toOffers(raw: RawOffers | undefined): { offers: Offer[]; link: string | null } {
  const kinds: [OfferKind, RawService[] | undefined][] = [
    ['stream', raw?.flatrate], ['free', raw?.free], ['free', raw?.ads], ['rent', raw?.rent], ['buy', raw?.buy],
  ];
  const offers = kinds.flatMap(([kind, services]) => (services ?? []).map((s): Offer => ({ ...toService(s), kind })));
  return {
    offers: [...new Map(offers.map((o) => [`${o.kind}:${o.id}`, o])).values()],
    // Only ever a TMDB page, because the app opens it.
    link: raw?.link?.startsWith('https://www.themoviedb.org/') ? raw.link : null,
  };
}

function toPerson(raw: RawPerson): Person {
  const roles: Record<string, string> = { Acting: 'Actor', Directing: 'Director', Writing: 'Writer', Production: 'Producer' };
  const department = raw.known_for_department ?? '';
  return { id: raw.id, name: raw.name, photoPath: raw.profile_path ?? null, knownFor: roles[department] ?? department };
}

function toDetails(raw: RawDetails, saved: Summary, similar: Summary[]): Details {
  const videos = (raw.videos?.results ?? []).filter((v) => v.site === 'YouTube' && v.type === 'Trailer');
  const isMovie = saved.type === 'movie';
  return {
    ...saved,
    backdropPath: raw.backdrop_path ?? null,
    runtime: (isMovie ? raw.runtime : raw.episode_run_time?.[0]) || null,
    endYear: isMovie || (raw.status !== 'Ended' && raw.status !== 'Canceled') ? null : yearOf(raw.last_air_date),
    language: raw.spoken_languages?.find((l) => l.iso_639_1 === raw.original_language)?.english_name ?? null,
    directors: isMovie
      ? (raw.credits?.crew ?? []).filter((c) => c.job === 'Director').map((c) => c.name)
      : (raw.created_by ?? []).map((c) => c.name),
    cast: (raw.credits?.cast ?? []).slice(0, 5).map((c) => c.name),
    makers: [
      ...(isMovie
        ? (raw.credits?.crew ?? []).filter((c) => c.job === 'Director').map((c): Maker => ({ id: c.id, name: c.name, role: 'director' }))
        : (raw.created_by ?? []).map((c): Maker => ({ id: c.id, name: c.name, role: 'creator' }))),
      ...(raw.credits?.cast ?? []).slice(0, 5).map((c): Maker => ({ id: c.id, name: c.name, role: 'actor' })),
    ],
    budget: raw.budget || null,
    boxOffice: raw.revenue || null,
    trailerKey: (videos.find((v) => v.official) ?? videos[0])?.key ?? null,
    episodeCount: raw.number_of_episodes || null,
    seasons: (raw.seasons ?? [])
      .filter((s) => s.season_number > 0 && s.episode_count > 0)
      .map((s) => ({ number: s.season_number, name: s.name, episodeCount: s.episode_count })),
    nextEpisode: raw.next_episode_to_air?.air_date
      ? {
          season: raw.next_episode_to_air.season_number, number: raw.next_episode_to_air.episode_number,
          airDate: raw.next_episode_to_air.air_date,
        }
      : null,
    similar,
  };
}
