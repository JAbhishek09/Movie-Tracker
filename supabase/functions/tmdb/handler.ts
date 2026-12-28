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
export type Details = Summary & {
  backdropPath: string | null;
  runtime: number | null;
  endYear: number | null;
  language: string | null;
  directors: string[];
  cast: string[];
  budget: number | null;
  boxOffice: number | null;
  trailerKey: string | null;
  episodeCount: number | null;
  seasons: { number: number; name: string; episodeCount: number }[];
  similar: Summary[];
};
export type Episode = {
  number: number;
  name: string;
  runtime: number | null;
  airDate: string | null;
  stillPath: string | null;
};
export type Page<T> = {
  items: T[];
  page: number;
  totalPages: number;
  total: number;
  /** Actors and directors matching an "all" search. First page only. */
  people?: Person[];
};

export type NewTitle = Omit<Summary, 'id'>;
export type Deps = {
  token: string | undefined;
  fetch: typeof fetch;
  withinQuota: () => Promise<boolean>;
  /** Saves titles and returns their ids, keyed `type:tmdbId`. */
  saveTitles: (titles: NewTitle[]) => Promise<Map<string, number>>;
  readDetails: (type: TitleType, tmdbId: number) => Promise<{ details: Details; at: string } | null>;
  saveDetails: (details: Details) => Promise<void>;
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
const FRESH_MS = 7 * 24 * 60 * 60 * 1000;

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
type RawVideo = { site: string; type: string; key: string; official?: boolean };
type RawDetails = Raw & {
  backdrop_path?: string | null;
  runtime?: number | null;
  episode_run_time?: number[];
  last_air_date?: string | null;
  status?: string;
  original_language?: string;
  spoken_languages?: { iso_639_1: string; english_name: string }[];
  created_by?: { name: string }[];
  credits?: { cast?: { name: string }[]; crew?: { name: string; job: string }[] };
  budget?: number;
  revenue?: number;
  videos?: { results?: RawVideo[] };
  number_of_episodes?: number;
  seasons?: { season_number: number; name: string; episode_count: number }[];
  recommendations?: RawPage<Raw>;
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
      const cached = await deps.readDetails(type, tmdbId);
      const age = cached ? (deps.now?.() ?? Date.now()) - Date.parse(cached.at) : Infinity;
      if (cached && age < FRESH_MS) return cached.details;
      try {
        const raw = await tmdb<RawDetails>(`/${type}/${tmdbId}`, {
          append_to_response: 'credits,videos,recommendations',
        });
        if (raw.adult) throw new ApiError(404, 'not_found');
        const [saved] = await save([toTitle(raw, type)]);
        if (!saved) throw new ApiError(500, 'server_error');
        const similar = await save(
          (raw.recommendations?.results ?? []).filter((r) => !r.adult).slice(0, 12)
            .map((r) => toTitle(r, r.media_type === 'tv' || r.media_type === 'movie' ? r.media_type : type)),
        );
        const details = toDetails(raw, saved, similar);
        await deps.saveDetails(details);
        return details;
      } catch (error) {
        // Old details are better than none while TMDB is down.
        if (cached && error instanceof ApiError && error.code === 'source_unavailable') return cached.details;
        throw error;
      }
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
    budget: raw.budget || null,
    boxOffice: raw.revenue || null,
    trailerKey: (videos.find((v) => v.official) ?? videos[0])?.key ?? null,
    episodeCount: raw.number_of_episodes || null,
    seasons: (raw.seasons ?? [])
      .filter((s) => s.season_number > 0 && s.episode_count > 0)
      .map((s) => ({ number: s.season_number, name: s.name, episodeCount: s.episode_count })),
    similar,
  };
}
