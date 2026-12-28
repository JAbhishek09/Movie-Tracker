// Deletes an account. No Deno or Supabase imports here, so it can be tested in Node.

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

export type Deps = {
  /** False when the password was not entered in the last few minutes. The database decides. */
  loggedInRecently: () => Promise<boolean>;
  /** Up to 100 paths of this person's files at a time. */
  listPhotos: () => Promise<string[]>;
  removePhotos: (paths: string[]) => Promise<void>;
  deleteUser: () => Promise<void>;
};

export async function handle(body: unknown, deps: Deps) {
  if ((body as { action?: unknown } | null)?.action !== 'delete') throw new ApiError(400, 'bad_request');
  if (!(await deps.loggedInRecently())) throw new ApiError(403, 'login_again');
  // Photos first. If that fails the account is still there, so the person can try again.
  for (let round = 0; ; round += 1) {
    const paths = await deps.listPhotos();
    if (paths.length === 0) break;
    if (round >= 50) throw new Error('photos are not going away');
    await deps.removePhotos(paths);
  }
  // Every table row goes with the account (see the database rules).
  await deps.deleteUser();
  return { deleted: true };
}
