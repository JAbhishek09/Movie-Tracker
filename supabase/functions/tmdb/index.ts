import { withSupabase } from 'npm:@supabase/server@1';

import { ApiError, type Details, handle } from './handler.ts';

const CALLS_PER_MINUTE = 60;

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
      });
      return Response.json(result);
    } catch (error) {
      if (error instanceof ApiError) return Response.json({ code: error.code }, { status: error.status });
      console.error('tmdb function failed', error);
      return Response.json({ code: 'server_error' }, { status: 500 });
    }
  }),
};
