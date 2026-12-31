import { ApiError, type Deps, type Details, type ForYou, handle, type Maker, type MakerRow } from '../../supabase/functions/tmdb/handler';

const NOW = Date.parse('2026-12-27T00:00:00Z');
const movie = {
  id: 27205, title: 'Inception', release_date: '2010-07-16', genre_ids: [28, 878], vote_average: 8.369,
  vote_count: 100, overview: 'Dreams.', poster_path: '/p.jpg', media_type: 'movie',
};
const fullMovie = {
  ...movie, genre_ids: undefined, genres: [{ id: 28, name: 'Action' }], runtime: 148, original_language: 'en',
  spoken_languages: [{ iso_639_1: 'en', english_name: 'English' }], budget: 160000000, revenue: 0,
  credits: { cast: [{ id: 6193, name: 'Leonardo DiCaprio' }], crew: [{ id: 525, name: 'Christopher Nolan', job: 'Director' }, { id: 9, name: 'X', job: 'Editor' }] },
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
    mayLookUpLink: async () => true,
    readLinks: async () => null,
    saveLinks: async () => undefined,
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
    const details = { name: 'Saved', cinemaDate: null, makers: [] as Maker[] } as Details;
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

  it('finds direct links, keeps them, and drops anything that is not a known site', async () => {
    const kept: unknown[] = [];
    const option = (id: string, type: string, link: string, more = {}) => ({ service: { id }, type, link, ...more });
    const calls: { url: URL; key: string }[] = [];
    const over = {
      linksKey: 'k',
      readLinks: async () => ({ type: 'movie' as const, tmdbId: 27205, links: null, at: null }),
      saveLinks: async (_c: string, _t: number, links: unknown) => void kept.push(links),
      fetch: (async (url: URL, init: { headers: Record<string, string> }) => {
        calls.push({ url, key: init.headers['X-API-Key'] ?? '' });
        return { ok: true, status: 200, json: async () => ({ streamingOptions: { in: [
          option('netflix', 'subscription', 'https://www.netflix.com/title/70131314/', { quality: 'hd' }), option('netflix', 'subscription', 'https://www.netflix.com/title/70131314/'),
          option('prime', 'addon', 'https://app.primevideo.com/detail?gti=1', { addon: { name: 'Crunchyroll' } }),
          option('hotstar', 'subscription', 'https://hotstar.com.evil.example/x'), option('zee5', 'subscription', 'http://www.zee5.com/x'),
          option('constructor', 'free', 'https://x.example'), option('sonyliv', 'subscription', 'nonsense'),
        ], us: [option('netflix', 'subscription', 'https://www.netflix.com/title/1/')] } }) };
      }) as unknown as typeof fetch,
    };
    const { deps } = setup({}, over);
    const links = await handle({ action: 'links', country: 'IN', titleId: 1 }, deps);
    expect(links).toEqual([
      { service: 'netflix', kind: 'subscription', channel: null, url: 'https://www.netflix.com/title/70131314/' },
      { service: 'prime', kind: 'addon', channel: 'Crunchyroll', url: 'https://app.primevideo.com/detail?gti=1' },
    ]);
    expect(kept).toEqual([links]);
    expect(calls[0]?.url.href).toBe('https://api.movieofthenight.com/v4/shows/movie/27205?country=in&series_granularity=show');
    expect(calls[0]?.key).toBe('k');
  });

  it('uses saved links while they are new, and never fails because of the links service', async () => {
    const old = [{ service: 'netflix' as const, kind: 'subscription' as const, channel: null, url: 'https://www.netflix.com/title/1' }];
    const run = async (over: Partial<Deps>, at = new Date(NOW - 15 * 86_400_000).toISOString(), links: typeof old | null = old) => {
      let asked = 0;
      const saves: unknown[] = [];
      const { deps } = setup({}, {
        linksKey: 'k', readLinks: async () => ({ type: 'tv', tmdbId: 5, links, at }), saveLinks: async (_c, _t, l) => void saves.push(l), ...over,
        fetch: (async (...args: Parameters<typeof fetch>) => { asked += 1; return (over.fetch ?? (async () => ({ ok: false, status: 429 })))(...args); }) as unknown as typeof fetch,
      });
      return { answer: await handle({ action: 'links', country: 'IN', titleId: 1 }, deps), asked, saves };
    };
    expect(await run({}, new Date(NOW - 1000).toISOString())).toEqual({ answer: old, asked: 0, saves: [] });
    expect(await run({})).toEqual({ answer: old, asked: 1, saves: [] });
    expect(await run({ fetch: (async () => { throw new Error('down'); }) as unknown as typeof fetch }, '', null)).toEqual({ answer: [], asked: 1, saves: [] });
    expect(await run({ linksKey: undefined })).toEqual({ answer: old, asked: 0, saves: [] });
    expect(await run({ mayLookUpLink: async () => false })).toEqual({ answer: old, asked: 0, saves: [] });
    expect(await run({ fetch: (async () => ({ ok: false, status: 404 })) as unknown as typeof fetch })).toEqual({ answer: [], asked: 1, saves: [[]] });
    const { deps } = setup({});
    expect(await code(handle({ action: 'links', country: 'IN', titleId: 9 }, deps))).toBe('not_found');
  });

  it('keeps the latest Indian cinema date, and asks again for details saved without one', async () => {
    const releases = { results: [
      { iso_3166_1: 'US', release_dates: [{ type: 3, release_date: '2027-01-01T00:00:00.000Z' }] },
      { iso_3166_1: 'IN', release_dates: [{ type: 1, release_date: '2026-12-30T00:00:00.000Z' }, { type: 3, release_date: '2010-07-16T00:00:00.000Z' }, { type: 3, release_date: '2026-12-18T00:00:00.000Z' }, { type: 4, release_date: '2027-02-01T00:00:00.000Z' }] },
    ] };
    const old = { id: 1, type: 'movie' } as unknown as Details;
    const { deps, urls } = setup({ '/movie/27205': { ...fullMovie, release_dates: releases } }, { readDetails: async () => ({ details: old, at: new Date(NOW - 1000).toISOString() }) });
    expect(await handle({ action: 'title', type: 'movie', tmdbId: 27205 }, deps)).toMatchObject({ cinemaDate: '2026-12-18' });
    expect(urls[0]?.searchParams.get('append_to_response')).toContain('release_dates');
    const none = setup({ '/movie/27205': fullMovie });
    expect(await handle({ action: 'title', type: 'movie', tmdbId: 27205 }, none.deps)).toMatchObject({ cinemaDate: null });
    const kept = setup({}, { readDetails: async () => ({ details: { ...old, cinemaDate: null, makers: [] }, at: new Date(NOW - 1000).toISOString() }) });
    await handle({ action: 'title', type: 'movie', tmdbId: 27205 }, kept.deps);
    expect(kept.urls).toHaveLength(0);
  });

  it('lists what is in Indian cinemas', async () => {
    const { deps, urls } = setup({ '/movie/now_playing': { results: [{ ...movie, media_type: undefined }], page: 1, total_pages: 1 } });
    expect(await handle({ action: 'in_cinemas' }, deps)).toMatchObject({ items: [{ tmdbId: 27205, type: 'movie' }] });
    expect(urls[0]?.searchParams.get('region')).toBe('IN');
  });

  const credit = (id: number, over = {}) => ({ id, title: `M${id}`, media_type: 'movie', release_date: '2014-01-01', vote_average: 8, vote_count: 5000, genre_ids: [28], order: 0, ...over });
  const nolan: Maker = { id: 525, name: 'Christopher Nolan', role: 'director' };
  const leo: Maker = { id: 6193, name: 'Leonardo DiCaprio', role: 'actor' };

  it('keeps who made a title, director first', async () => {
    const { deps } = setup({ '/movie/27205': fullMovie });
    expect(await handle({ action: 'title', type: 'movie', tmdbId: 27205 }, deps)).toMatchObject({ makers: [nolan, leo] });
    const show = setup({ '/tv/1': { id: 1, name: 'Show', created_by: [{ id: 7, name: 'Maker' }], credits: { cast: [{ id: 8, name: 'Star' }] } } });
    expect(await handle({ action: 'title', type: 'tv', tmdbId: 1 }, show.deps)).toMatchObject({ makers: [{ id: 7, role: 'creator' }, { id: 8, role: 'actor' }] });
  });

  it('finds more by the same people, without cameos, guest spots or poor titles', async () => {
    const { deps } = setup({
      '/person/525/combined_credits': { crew: [credit(27205, { job: 'Director' }), credit(1, { job: 'Director' }), credit(1, { job: 'Director' }), credit(2, { job: 'Producer' })] },
      '/person/6193/combined_credits': { cast: [
        credit(10, { vote_average: 6.5 }), credit(11, { vote_average: 8.5 }), credit(12, { order: 30 }), credit(13, { character: 'Self' }), credit(14, { vote_count: 3 }), credit(15, { vote_average: 4 }),
        credit(16, { adult: true }), credit(17, { media_type: 'tv', name: 'Guest', episode_count: 1 }), credit(18, { media_type: 'tv', name: 'Lead', episode_count: 20 }), credit(19, { media_type: 'tv', genre_ids: [10767], episode_count: 9 }),
      ] },
    });
    const rows = (await handle({ action: 'more_from', type: 'movie', tmdbId: 27205, makers: [nolan, leo] }, deps)) as MakerRow[];
    expect(rows.map((r) => r.titles.map((t) => t.tmdbId))).toEqual([[1], [11, 18, 10]]);
    expect(await code(handle({ action: 'more_from', type: 'movie', tmdbId: 1, makers: [nolan] }, setup({}).deps))).toBe('source_unavailable');
    for (const makers of [[], undefined, [nolan, nolan, nolan, nolan], [{ ...nolan, id: '5/x' }], [{ ...nolan, role: 'boss' }], [null]]) {
      expect(await code(handle({ action: 'more_from', type: 'movie', tmdbId: 1, makers }, deps))).toBe('bad_request');
    }
  });

  it('suggests from what someone likes, best match first, and says why', async () => {
    const full = (id: number, similar: unknown[] = []) => ({ ...fullMovie, id, title: `Liked ${id}`, recommendations: { results: similar } });
    const answers = {
      '/movie/100': full(100, [credit(3), credit(4, { vote_average: 3 })]), '/movie/101': full(101),
      '/person/525/combined_credits': { crew: [credit(1, { job: 'Director' }), credit(2, { job: 'Director' }), credit(101, { job: 'Director' })] },
      '/person/6193/combined_credits': { cast: [credit(2), credit(5)] },
    };
    const seeds = [{ type: 'movie', tmdbId: 100, loved: true }, { type: 'movie', tmdbId: 101, loved: false }, { type: 'movie', tmdbId: 404 }];
    const { deps } = setup(answers);
    const found = (await handle({ action: 'for_you', seeds, spotlight: 1 }, deps)) as ForYou;
    expect(found.because).toHaveLength(1);
    // Both people, then the director alone, then the similar and the actor's. Never one of the seeds, or a poor one.
    expect(found.because[0]?.titles[0]).toMatchObject({ tmdbId: 2, makers: [nolan, leo] });
    expect(found.because[0]?.titles.map((t) => t.tmdbId).sort()).toEqual([1, 2, 3, 5]);
    expect(found.because[0]?.titles.find((t) => t.tmdbId === 3)?.makers).toEqual([]);
    expect(found.people).toEqual([nolan, leo]);
    expect(found.more.map((t) => t.tmdbId)).toEqual([2, 1, 5]);
    const one = (await handle({ action: 'for_you', seeds: seeds.slice(0, 1) }, setup(answers).deps)) as ForYou;
    expect(one).toMatchObject({ people: [], more: [] });
    expect(await code(handle({ action: 'for_you', seeds: seeds.slice(2) }, setup(answers).deps))).toBe('source_unavailable');
    for (const bad of [[], undefined, [null], Array(13).fill(seeds[0]), [{ type: 'person', tmdbId: 1 }]]) expect(await code(handle({ action: 'for_you', seeds: bad }, deps))).toBe('bad_request');
  });

  it('finds web series that feel like a movie, in its language first', async () => {
    const show = (id: number, over = {}) => ({ id, name: `S${id}`, first_air_date: '2020-01-01', vote_average: 8, vote_count: 90, genre_ids: [80], ...over });
    const urls: URL[] = [];
    const { deps } = setup({}, { fetch: (async (url: URL) => {
      urls.push(url);
      const body = url.pathname.endsWith('/movie/7') ? { id: 7, title: 'King', original_language: 'hi', genres: [{ id: 28, name: 'Action' }, { id: 53, name: 'Thriller' }] }
        : { results: url.searchParams.get('with_original_language') === 'hi' ? [show(1), show(2, { genre_ids: [10759, 80] }), show(3, { vote_average: 3 })] : [show(4, { genre_ids: [10759, 80] })] };
      return { ok: true, status: 200, json: async () => body };
    }) as unknown as typeof fetch });
    const found = (await handle({ action: 'across', type: 'movie', tmdbId: 7 }, deps)) as { tmdbId: number; type: string }[];
    expect(found.map((t) => t.tmdbId)).toEqual([2, 1, 4]);
    expect(found[0]?.type).toBe('tv');
    expect(urls[1]?.pathname).toBe('/3/discover/tv');
    expect(urls[1]?.searchParams.get('with_genres')).toBe('10759|80');
    expect(await handle({ action: 'across', type: 'movie', tmdbId: 1 }, setup({ '/movie/1': { id: 1, title: 'X' } }).deps)).toEqual([]);
  });

  it('answers a mood with titles that fit the time, the company and the services', async () => {
    const ask = async (over: object) => {
      const { deps, urls } = setup({ '/discover/movie': { results: [movie] }, '/discover/tv': { results: [] }, '/search/keyword': { results: [{ id: 77, name: 'horror' }] } });
      await handle({ action: 'mood', mood: 'thrilled', time: 'short', company: 'friends', country: 'IN', services: [8, 119], ...over }, deps);
      const url = urls.at(-1);
      return { path: url?.pathname, q: Object.fromEntries(url?.searchParams ?? []) as Record<string, string> };
    };
    const short = await ask({});
    expect(short.path).toBe('/3/discover/movie');
    expect(short.q).toMatchObject({ with_genres: '53|80|28', 'with_runtime.lte': '120', with_watch_providers: '8|119', watch_region: 'IN', sort_by: 'popularity.desc' });
    expect(short.q.with_original_language).toContain('hi');
    const family = await ask({ company: 'family', time: 'long', services: [] });
    expect(family.q).toMatchObject({ with_genres: '12|9648', 'with_runtime.gte': '121' });
    expect(family.q.without_genres?.split(',')).toEqual(expect.arrayContaining(['27', '80', '53']));
    expect(family.q).not.toHaveProperty('with_watch_providers');
    expect((await ask({ mood: 'scared', time: 'series', company: 'alone', country: 'US' })).q).toMatchObject({ with_keywords: '77', sort_by: 'vote_average.desc' });
    expect((await ask({ mood: 'anything' })).q).not.toHaveProperty('with_genres');
    const { deps } = setup({});
    for (const bad of [{ mood: 'x' }, { time: 'x' }, { company: 'x' }, { country: 'india' }, { services: ['8|1'] }]) {
      expect(await code(handle({ action: 'mood', mood: 'happy', time: 'short', company: 'alone', country: 'IN', services: [], ...bad }, deps))).toBe('bad_request');
    }
  });
});
