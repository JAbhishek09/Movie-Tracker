import { csvCell, type MyData, toCsv } from '@/features/account/export';
import { currentPasswordMessage, problemOf } from '@/lib/errors';

import { handle } from '../../supabase/functions/account/handler';

const setup = (photos: string[], recent = true) => {
  const done: string[] = [];
  return {
    done,
    deps: {
      loggedInRecently: async () => recent,
      listPhotos: async () => photos.slice(0, 2),
      removePhotos: async (paths: string[]) => { done.push(...photos.splice(0, paths.length)); },
      deleteUser: async () => void done.push('user'),
    },
  };
};

test('photos go first, all of them, and then the account', async () => {
  const { done, deps } = setup(['a', 'b', 'c']);
  await expect(handle({ action: 'delete' }, deps)).resolves.toEqual({ deleted: true });
  expect(done).toEqual(['a', 'b', 'c', 'user']);
});

test('nothing is deleted without a recent login, a clear request, or when photos fail', async () => {
  const old = setup(['a'], false);
  await expect(handle({ action: 'delete' }, old.deps)).rejects.toMatchObject({ status: 403, code: 'login_again' });
  const vague = setup(['a']);
  for (const body of [null, {}, { action: 'x' }]) await expect(handle(body, vague.deps)).rejects.toMatchObject({ status: 400 });
  const stuck = setup(['a']);
  await expect(handle({ action: 'delete' }, { ...stuck.deps, removePhotos: async () => { throw new Error('storage'); } })).rejects.toThrow('storage');
  await expect(handle({ action: 'delete' }, { ...stuck.deps, removePhotos: async () => undefined })).rejects.toThrow('not going away');
  expect([...old.done, ...vague.done, ...stuck.done]).toEqual([]);
});

test('spreadsheet cells keep their text and cannot run as formulas', () => {
  expect(csvCell('a "b", c')).toBe('"a ""b"", c"');
  expect(csvCell('two\nlines')).toBe('"two\nlines"');
  expect(csvCell('=1+1')).toBe("'=1+1");
  expect(csvCell('@me')).toBe("'@me");
  expect(csvCell(-3)).toBe('-3');
  expect(csvCell(null)).toBe('');
});

test('the spreadsheet has every section and equal columns', () => {
  const t = { title: 'Dune, Part Two', year: 2024, type: 'movie' as const, tmdbId: 1 };
  const data: MyData = {
    exportedAt: '2026-12-28', profile: { name: 'अभिषेक', genres: ['drama'] },
    diary: [{ ...t, season: null, episode: null, watchedOn: '2026-01-01', place: 'home', loggedAt: '', tags: ['a', 'b'] }],
    verdicts: [{ ...t, verdict: 'skip', stars: 2, review: 'Meh', hasSpoiler: false, visibility: 'friends', updatedAt: '' }],
    notes: [{ ...t, note: 'n', updatedAt: '' }], watchlist: [{ ...t, addedAt: null }], favorites: [{ ...t, addedAt: null }],
    lists: [{ name: 'L', description: '', visibility: 'only_me', createdAt: '', items: [{ ...t, note: '', addedAt: '' }] }],
    friends: [{ name: 'B', username: 'b', status: 'accepted', since: null }], blocked: [{ name: 'C', username: 'c', at: '' }],
    recommendationsSent: [{ ...t, to: 'b', note: '', reasons: ['story'], at: '' }], recommendationsReceived: [{ ...t, from: 'b', note: '', reasons: [], status: 'inbox', at: '' }],
    comments: [{ ...t, reviewBy: 'b', comment: 'x', at: '' }], likes: [{ ...t, reviewBy: 'b', at: '' }],
    groups: [{ name: 'G', role: 'owner', joinedAt: '', titlesAdded: [{ ...t, addedAt: '' }], recommendations: [{ ...t, note: '', reasons: [], at: '' }] }],
    plans: [{ ...t, group: 'G', startedByMe: true, bookedByMe: false, going: true, showsAdded: [{ cinema: 'PVR', startsAt: '', price: 350, link: null, note: '' }], votedFor: ['PVR'] }],
    reports: [{ kind: 'person', reason: 'spam', details: '', status: 'open', at: '' }], feedback: [{ kind: 'idea', body: 'x', at: '' }],
  };
  const lines = toCsv(data).trim().split('\r\n');
  expect(lines).toHaveLength(1 + 2 + 5 + 2 + 2 + 2 + 2 + 3 + 2 + 2);
  const commas = lines.map((line) => line.replace(/"(?:[^"]|"")*"/g, '').split(',').length);
  expect(new Set(commas).size).toBe(1);
  expect(lines[1]).toContain('अभिषेक');
  expect(lines[3]).toBe('diary,"Dune, Part Two",2024,movie,,,2026-01-01,,,,a; b,,,home');
});

test('refusals from the database get their own message', () => {
  expect(problemOf({ code: 'P0422' })).toBe('words');
  expect(problemOf({ code: 'P0401' })).toBe('login_again');
  expect(currentPasswordMessage({ code: 'invalid_credentials', status: 400 })).toBe('That password is not right.');
  expect(currentPasswordMessage({ code: 'same_password', status: 422 })).toMatch(/not used here before/);
  expect(currentPasswordMessage({ message: 'Failed to fetch' })).toMatch(/internet/);
  expect(currentPasswordMessage({ code: 'P0401' })).toMatch(/within 10 minutes/);
});
