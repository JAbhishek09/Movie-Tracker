import { ApiError, type Deps, type Details, handle } from '../../supabase/functions/tmdb/handler';

const NOW = Date.parse('2026-12-27T00:00:00Z');
const movie = {
  id: 27205, title: 'Inception', release_date: '2010-07-16', genre_ids: [28, 878], vote_average: 8.369,
  vote_count: 100, overview: 'Dreams.', poster_path: '/p.jpg', media_type: 'movie',
};
const fullMovie = {
  ...movie, genre_ids: undefined, genres: [{ id: 28, name: 'Action' }], runtime: 148, original_language: 'en',
  spoken_languages: [{ iso_639_1: 'en', english_name: 'English' }], budget: 160000000, revenue: 0,
  credits: { cast: [{ name: 'Leonardo DiCaprio' }], crew: [{ name: 'Christopher Nolan', job: 'Director' }, { name: 'X', job: 'Editor' }] },
  videos: { results: [{ site: 'YouTube', type: 'Teaser', key: 'no' }, { site: 'YouTube', type: 'Trailer', key: 'yes', official: true }] },
  recommendations: { results: [{ ...movie, id: 2, title: 'Other' }, { ...movie, id: 3, adult: true }] },
};

function setup(responses: Record<string, unknown>, over: Partial<Deps> = {}) {
  const urls: URL[] = [];
  const saved: Details[] = [];
  const deps: Deps = {
    token: 'secret',
    fetch: (async (input: URL) => {
      urls.push(input);
      const body = responses[input.pathname.replace('/3', '')];
      return { ok: body !== undefined, status: body === undefined ? 404 : 200, json: async () => body };
    }) as unknown as typeof fetch,
    withinQuota: async () => true,
    saveTitles: async (titles) => new Map(titles.map((t) => [`${t.type}:${t.tmdbId}`, t.tmdbId + 1000])),
    readDetails: async () => null,
    saveDetails: async (details) => void saved.push(details),
    readOffers: async () => [],
    saveOffers: async () => undefined,
    now: () => NOW,
    ...over,
  };
  return { deps, urls, saved };
}
const code = async (promise: Promise<unknown>) => {
  try { await promise; } catch (error) { return (error as ApiError).code; }
  return 'no error';
};

describe('movie data function', () => {
  it('searches everything but returns only movies and shows', async () => {
    const { deps, urls } = setup({
      '/search/multi': { results: [movie, { id: 9, name: 'A person', media_type: 'person' }, { ...movie, id: 5, adult: true }], total_pages: 3, page: 1 },
    });
    const result = await handle({ action: 'search', query: ' inception ' }, deps);
    expect(result).toMatchObject({
      totalPages: 3,
      items: [{ id: 28205, tmdbId: 27205, type: 'movie', year: 2010, genres: ['Action', 'Sci-Fi'], score: 8.4 }],
    });
    expect((result as { items: unknown[] }).items).toHaveLength(1);
    expect(urls[0]?.host).toBe('api.tmdb.org');
    expect(urls[0]?.searchParams.get('query')).toBe('inception');
    expect(urls[0]?.searchParams.get('include_adult')).toBe('false');
  });

  it('puts up to three known people in an "all" search, on the first page only', async () => {
    const person = (id: number, photo: string | null) => ({ id, name: `P${id}`, media_type: 'person', profile_path: photo, known_for_department: 'Acting' });
    const results = [movie, person(1, null), person(2, '/a.jpg'), person(3, '/b.jpg'), person(4, '/c.jpg'), person(5, '/d.jpg')];
    const { deps } = setup({ '/search/multi': { results, page: 1, total_pages: 2 } });
    const first = (await handle({ action: 'search', query: 'shah rukh' }, deps)) as { items: unknown[]; people: unknown[] };
    expect(first.items).toHaveLength(1);
    expect(first.people).toHaveLength(3);
    expect(first.people[0]).toEqual({ id: 2, name: 'P2', photoPath: '/a.jpg', knownFor: 'Actor' });
    expect(await handle({ action: 'search', query: 'shah rukh', page: 2 }, deps)).not.toHaveProperty('people');
  });

  it('refuses bad input without calling TMDB', async () => {
    const { deps, urls } = setup({});
    const bad = [
      null, {}, { action: 'delete' }, { action: 'search', query: '' }, { action: 'search', query: 'x'.repeat(101) },
      { action: 'search', query: 'a', page: 0 }, { action: 'title', type: 'movie', tmdbId: '1/../../account' },
      { action: 'title', type: 'person', tmdbId: 1 }, { action: 'browse', genre: 'cooking' },
      { action: 'browse', genre: 'action', language: 'english' }, { action: 'season', tmdbId: 1 },
    ];
    for (const body of bad) expect(await code(handle(body, deps))).toBe('bad_request');
    expect(urls).toHaveLength(0);
  });

  it('stops when over the limit or not set up', async () => {
    expect(await code(handle({ action: 'trending' }, setup({}, { withinQuota: async () => false }).deps))).toBe('too_many_requests');
    expect(await code(handle({ action: 'trending' }, setup({}, { token: undefined }).deps))).toBe('not_configured');
  });

  it('builds full details, hides missing facts, and saves them', async () => {
    const { deps, saved } = setup({ '/movie/27205': fullMovie });
    const details = await handle({ action: 'title', type: 'movie', tmdbId: 27205 }, deps);
    expect(details).toMatchObject({
      runtime: 148, language: 'English', directors: ['Christopher Nolan'], cast: ['Leonardo DiCaprio'],
      budget: 160000000, boxOffice: null, trailerKey: 'yes', genres: ['Action'],
    });
    expect((details as Details).similar.map((t) => t.name)).toEqual(['Other']);
    expect(saved).toHaveLength(1);
  });

  it('uses fresh saved details, and old ones only while TMDB is down', async () => {
    const details = { name: 'Saved' } as Details;
    const day = 86_400_000;
    const saved = (ageDays: number) => async () => ({ details, at: new Date(NOW - ageDays * day).toISOString() });
    const request = { action: 'title', type: 'movie', tmdbId: 27205 };

    const fresh = setup({}, { readDetails: saved(1) });
    expect(await handle(request, fresh.deps)).toBe(details);
    expect(fresh.urls).toHaveLength(0);

    const down = (async () => { throw new Error('down'); }) as unknown as typeof fetch;
    expect(await handle(request, setup({}, { readDetails: saved(30), fetch: down }).deps)).toBe(details);
    expect(await code(handle(request, setup({}, { fetch: down }).deps))).toBe('source_unavailable');

    const renewed = await handle(request, setup({ '/movie/27205': fullMovie }, { readDetails: saved(30) }).deps);
    expect(renewed).toMatchObject({ name: 'Inception' });
  });

  it('browses by genre, using a keyword where TMDB has no genre', async () => {
    const { deps, urls } = setup({
      '/search/keyword': { results: [{ id: 1, name: 'horror film' }, { id: 77, name: 'horror' }] },
      '/discover/tv': { results: [{ id: 4, name: 'Show', first_air_date: '' }] },
      '/discover/movie': { results: [movie] },
    });
    const shows = await handle({ action: 'browse', genre: 'horror', type: 'tv', sort: 'newest' }, deps);
    expect(urls[1]?.searchParams.get('with_keywords')).toBe('77');
    expect(urls[1]?.searchParams.get('first_air_date.lte')).toBe('2026-12-27');
    expect(shows).toMatchObject({ items: [{ type: 'tv', name: 'Show', year: null, score: null }] });

    await handle({ action: 'browse', genre: 'action', year: 2010, minScore: 7, language: 'hi' }, deps);
    const params = urls[2]?.searchParams;
    expect([params?.get('with_genres'), params?.get('primary_release_year'), params?.get('vote_average.gte'), params?.get('with_original_language')])
      .toEqual(['28', '2010', '7', 'hi']);
  });

  it('lists a director’s films, most voted first', async () => {
    const { deps } = setup({
      '/person/525': {
        id: 525, name: 'Christopher Nolan', known_for_department: 'Directing',
        combined_credits: { cast: [{ ...movie, id: 1 }], crew: [{ ...movie, id: 2, job: 'Director', vote_count: 5 }, { ...movie, id: 3, job: 'Director', vote_count: 50 }, { ...movie, id: 4, job: 'Writer' }] },
      },
    });
    const person = (await handle({ action: 'person', personId: 525 }, deps)) as { knownFor: string; titles: { tmdbId: number }[] };
    expect(person.knownFor).toBe('Director');
    expect(person.titles.map((t) => t.tmdbId)).toEqual([3, 2]);
  });

  it('finds where to watch, merges free options and keeps the answer', async () => {
    const service = (provider_id: number, provider_name: string) => ({ provider_id, provider_name, logo_path: '/l.jpg' });
    const kept: unknown[] = [];
    const known = { type: 'movie' as const, tmdbId: 27205, offers: null, link: null, at: null };
    const { deps, urls } = setup({
      '/movie/27205/watch/providers': { results: {
        IN: { link: 'https://www.themoviedb.org/movie/27205/watch?locale=IN', flatrate: [service(8, 'Netflix')], ads: [service(9, 'Free TV')], free: [service(9, 'Free TV')], buy: [service(8, 'Netflix')] },
        US: { link: 'https://evil.example', rent: [service(2, 'Shop')] },
      } },
    }, {
      readOffers: async () => [
        { ...known, titleId: 1 },
        { ...known, titleId: 2, tmdbId: 5, offers: [], at: new Date(NOW - 1000).toISOString() },
        { ...known, titleId: 3, tmdbId: 404 },
      ],
      saveOffers: async (_country, rows) => void kept.push(...rows),
    });
    const result = (await handle({ action: 'offers', country: 'IN', titleIds: [1, 2, 3] }, deps)) as { offers: { kind: string; name: string }[] | null; link: string | null }[];
    expect(result[0]?.offers?.map((o) => `${o.kind} ${o.name}`)).toEqual(['stream Netflix', 'free Free TV', 'buy Netflix']);
    expect(result[1]?.offers).toEqual([]);
    expect(result[2]?.offers).toBeNull();
    expect(urls.map((u) => u.pathname)).not.toContain('/3/movie/5/watch/providers');
    expect(kept).toHaveLength(1);
    const us = (await handle({ action: 'offers', country: 'US', titleIds: [1] }, deps)) as { link: string | null }[];
    expect(us[0]?.link).toBeNull();
    for (const bad of [{ country: 'India', titleIds: [1] }, { country: 'IN', titleIds: [] }, { country: 'IN', titleIds: ['1'] }, { country: 'IN', titleIds: Array.from({ length: 21 }, (_, n) => n + 1) }]) {
      expect(await code(handle({ action: 'offers', ...bad }, deps))).toBe('bad_request');
    }
  });

  it('lists the services of a country, most used first and without repeats', async () => {
    const one = { provider_id: 1, provider_name: 'One', display_priorities: { IN: 5 } };
    const two = { provider_id: 2, provider_name: 'Two', logo_path: '/2.jpg', display_priorities: { IN: 1 } };
    const { deps, urls } = setup({ '/watch/providers/movie': { results: [one, two] }, '/watch/providers/tv': { results: [one] } });
    expect(await handle({ action: 'services', country: 'IN' }, deps)).toEqual([{ id: 2, name: 'Two', logoPath: '/2.jpg' }, { id: 1, name: 'One', logoPath: null }]);
    expect(urls[0]?.searchParams.get('watch_region')).toBe('IN');
  });
});
