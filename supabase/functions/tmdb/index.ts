import { withSupabase } from 'npm:@supabase/server@1';

import { ApiError, type Details, type DirectLink, handle, type Offer, type TitleType } from './handler.ts';

const CALLS_PER_MINUTE = 60;
// The free plan for direct links stops at 1,000 a month.
const LINKS_PER_DAY = 40;
const LINKS_PER_MONTH = 950;

export default {
  fetch: withSupabase({ auth: 'user' }, async (request, ctx) => {
    const userId = ctx.userClaims?.id;
    if (!userId) return Response.json({ code: 'signed_out' }, { status: 401 });
    if (request.method !== 'POST') return Response.json({ code: 'bad_request' }, { status: 405 });
    const db = ctx.supabaseAdmin;

    try {
      const body: unknown = await request.json().catch(() => null);
      const result = await handle(body, {
        token: Deno.env.get('TMDB_TOKEN'),
        fetch,
        linksKey: Deno.env.get('WATCH_LINKS_KEY'),
        mayLookUpLink: async () => {
          const { data, error } = await db.rpc('use_link_lookup', { for_user: userId, per_day: LINKS_PER_DAY, per_month: LINKS_PER_MONTH });
          if (error) throw error;
          return data === true;
        },
        readLinks: async (country, titleId) => {
          const [title, saved] = await Promise.all([
            db.from('titles').select('type, tmdb_id').eq('id', titleId).maybeSingle(),
            db.from('title_links').select('links, checked_at').eq('country', country).eq('title_id', titleId).maybeSingle(),
          ]);
          if (title.error) throw title.error;
          if (saved.error) throw saved.error;
          return title.data && {
            type: title.data.type as TitleType, tmdbId: title.data.tmdb_id as number,
            links: (saved.data?.links ?? null) as DirectLink[] | null, at: (saved.data?.checked_at ?? null) as string | null,
          };
        },
        saveLinks: async (country, titleId, links) => {
          const { error } = await db.from('title_links').upsert(
            { title_id: titleId, country, links, checked_at: new Date().toISOString() }, { onConflict: 'title_id,country' });
          if (error) throw error;
        },
        withinQuota: async () => {
          const { data, error } = await db.rpc('use_tmdb_quota', { for_user: userId, per_minute: CALLS_PER_MINUTE });
          if (error) throw error;
          return data === true;
        },
        saveTitles: async (titles) => {
          const { data, error } = await db
            .from('titles')
            .upsert(
              titles.map((t) => ({
                tmdb_id: t.tmdbId, type: t.type, name: t.name, year: t.year, poster_path: t.posterPath,
                genres: t.genres, score: t.score, overview: t.overview, release_date: t.releaseDate, cached_at: new Date().toISOString(),
              })),
              { onConflict: 'type,tmdb_id' },
            )
            .select('id, type, tmdb_id');
          if (error) throw error;
          return new Map(data.map((row) => [`${row.type}:${row.tmdb_id}`, row.id as number]));
        },
        readDetails: async (type, tmdbId) => {
          const { data, error } = await db
            .from('titles').select('details, details_at').eq('type', type).eq('tmdb_id', tmdbId).maybeSingle();
          if (error) throw error;
          return data?.details && data.details_at
            ? { details: data.details as Details, at: data.details_at as string }
            : null;
        },
        saveDetails: async (details) => {
          const { error } = await db
            .from('titles').update({ details, details_at: new Date().toISOString() }).eq('id', details.id);
          if (error) throw error;
        },
        readOffers: async (country, titleIds) => {
          const [titles, offers] = await Promise.all([
            db.from('titles').select('id, type, tmdb_id').in('id', titleIds),
            db.from('title_providers').select('title_id, offers, link, checked_at').eq('country', country).in('title_id', titleIds),
          ]);
          if (titles.error) throw titles.error;
          if (offers.error) throw offers.error;
          const byTitle = new Map(offers.data.map((row) => [row.title_id as number, row]));
          return titles.data.map((title) => {
            const row = byTitle.get(title.id as number);
            return {
              titleId: title.id as number, type: title.type as TitleType, tmdbId: title.tmdb_id as number,
              offers: (row?.offers ?? null) as Offer[] | null, link: (row?.link ?? null) as string | null,
              at: (row?.checked_at ?? null) as string | null,
            };
          });
        },
        saveOffers: async (country, rows) => {
          const { error } = await db.from('title_providers').upsert(
            rows.map((r) => ({ title_id: r.titleId, country, offers: r.offers, link: r.link, checked_at: new Date().toISOString() })),
            { onConflict: 'title_id,country' },
          );
          if (error) throw error;
        },
      });
      return Response.json(result);
    } catch (error) {
      if (error instanceof ApiError) return Response.json({ code: error.code }, { status: error.status });
      console.error('tmdb function failed', error);
      return Response.json({ code: 'server_error' }, { status: 500 });
    }
  }),
};
