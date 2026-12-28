import { withSupabase } from 'npm:@supabase/server@1';

import { ApiError, handle } from './handler.ts';

const LOGIN_TOO_OLD = 'P0401';

export default {
  fetch: withSupabase({ auth: 'user' }, async (request, ctx) => {
    const userId = ctx.userClaims?.id;
    if (!userId) return Response.json({ code: 'signed_out' }, { status: 401 });
    if (request.method !== 'POST') return Response.json({ code: 'bad_request' }, { status: 405 });
    const photos = ctx.supabaseAdmin.storage.from('avatars');

    try {
      const body: unknown = await request.json().catch(() => null);
      const result = await handle(body, {
        // Runs as the caller, so it checks the caller's own login.
        loggedInRecently: async () => {
          const { error } = await ctx.supabase.rpc('check_recent_login');
          if (error?.code === LOGIN_TOO_OLD) return false;
          if (error) throw error;
          return true;
        },
        listPhotos: async () => {
          const { data, error } = await photos.list(userId, { limit: 100 });
          if (error) throw error;
          return data.map((file) => `${userId}/${file.name}`);
        },
        removePhotos: async (paths) => {
          const { error } = await photos.remove(paths);
          if (error) throw error;
        },
        deleteUser: async () => {
          const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(userId);
          if (error) throw error;
        },
      });
      return Response.json(result);
    } catch (error) {
      if (error instanceof ApiError) return Response.json({ code: error.code }, { status: error.status });
      console.error('account function failed', error);
      return Response.json({ code: 'server_error' }, { status: 500 });
    }
  }),
};
