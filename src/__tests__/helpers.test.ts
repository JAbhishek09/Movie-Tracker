import { cleanUsername, isAdult, isEmail, isStrongPassword, isUsername, maskEmail, toBirthDate } from '@/features/auth/validation';
import { genres } from '@/features/onboarding/genres';
import { greeting, longDate, money, plural, runtime, years } from '@/features/titles/format';
import { addRecent } from '@/features/titles/recent';
import { authMessage, problemOf } from '@/lib/errors';
import { layoutFor } from '@/lib/use-layout';

import { GENRE_RULES } from '../../supabase/functions/tmdb/handler';

jest.mock('@react-native-async-storage/async-storage', () => ({}));
const today = new Date(2026, 11, 27);

test('password needs length, both cases and a number', () => {
  expect(isStrongPassword('Movies123')).toBe(true);
  for (const bad of ['Movie12', 'movies123', 'MOVIES123', 'MoviesABC']) expect(isStrongPassword(bad)).toBe(false);
});

test('birth dates must be real and in the past', () => {
  expect(toBirthDate('29', '2', '2000', today)).toBe('2000-02-29');
  for (const [d, m, y] of [['29', '2', '2001'], ['31', '4', '2000'], ['1', '13', '2000'], ['28', '12', '2026'], ['1', '1', '1800'], ['', '1', '2000']] as const) {
    expect(toBirthDate(d, m, y, today)).toBeNull();
  }
});

test('18th birthday counts, the day before does not', () => {
  expect(isAdult('2008-12-27', today)).toBe(true);
  expect(isAdult('2008-12-28', today)).toBe(false);
  expect(isAdult('2009-01-01', today)).toBe(false);
});

test('usernames and emails', () => {
  expect(cleanUsername(' @Aarav_M ')).toBe('aarav_m');
  expect(isUsername('a.b_9')).toBe(true);
  for (const bad of ['ab', 'has space', 'a'.repeat(21), 'Émile']) expect(isUsername(bad)).toBe(false);
  expect(isEmail('a@b.co')).toBe(true);
  expect(isEmail('a@b')).toBe(false);
  expect(maskEmail('aarav@example.com')).toBe('a••••@example.com');
});

test('title facts read well and hide missing values', () => {
  expect([runtime(148), runtime(60), runtime(45), runtime(null)]).toEqual(['2h 28m', '1h', '45m', null]);
  expect([money(836_800_000), money(2_068_223_624), money(5000), money(0)]).toEqual(['$837M', '$2.07B', '$5,000', null]);
  expect(longDate('2010-07-16')).toBe('16 July 2010');
  expect(longDate(null)).toBeNull();
  expect(years({ type: 'tv', year: 2008, endYear: 2013 })).toBe('2008–2013');
  expect(years({ type: 'tv', year: 2022, endYear: null })).toBe('2022–');
  expect([plural(1, 'title'), plural(0, 'person', 'people')]).toEqual(['1 title', '0 people']);
  expect([4, 5, 12, 17].map(greeting)).toEqual(['Good evening', 'Good morning', 'Good afternoon', 'Good evening']);
});

test('recent searches keep 8, newest first, without repeats', () => {
  expect(addRecent(['dune', 'Heat'], 'heat')).toEqual(['heat', 'dune']);
  expect(addRecent(['1', '2', '3', '4', '5', '6', '7', '8'], 'new')).toHaveLength(8);
});

test('login errors do not reveal whether an account exists', () => {
  expect(authMessage({ code: 'invalid_credentials', status: 400 })).toBe('That email and password do not match.');
  expect(authMessage({ message: 'user not found', status: 400 })).not.toMatch(/found|exist/i);
  expect(problemOf(new TypeError('Network request failed'))).toBe('offline');
});

test('every genre in the app works for both movies and TV', () => {
  expect(Object.keys(GENRE_RULES).sort()).toEqual(genres.map((g) => g.slug).sort());
});

test('wide layout starts at 900px and never drops below two columns', () => {
  expect(layoutFor(360)).toEqual({ wide: false, page: 360, columns: 2 });
  expect(layoutFor(899).wide).toBe(false);
  expect(layoutFor(900)).toEqual({ wide: true, page: 660, columns: 3 });
  expect(layoutFor(1920)).toEqual({ wide: true, page: 1160, columns: 6 });
});
