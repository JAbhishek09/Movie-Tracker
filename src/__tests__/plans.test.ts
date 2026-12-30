import { bookingLinks, cinemaStatus, cities, cityLabel } from '@/features/cinema/cities';
import { dayLabel, findLink, indianDay, isBookingLink, lowestPrice, nextDays, type PlanOption, readPrice, readTime, rupees, showWhen, sortOptions, toShow } from '@/features/plans/types';

const NOW = Date.parse('2026-12-29T19:00:00Z'); // half past midnight on the 30th in India
const option = (id: number, price: number | null, startsAt: string) => ({ id, price, startsAt }) as PlanOption;

test('times are read the way people write them', () => {
  expect(['7:30 pm', '7.30PM', '7pm', '12 am', '12:15 pm', '19:30', '9:05 a.m.', '00:15'].map(readTime)).toEqual(['19:30', '19:30', '19:00', '00:00', '12:15', '19:30', '09:05', '00:15']);
  expect(['7:30', '7', '25:00', '13 pm', '7:75 pm', 'evening', ''].map(readTime)).toEqual(Array(7).fill(null));
});

test('shows are kept in Indian time, wherever the phone is', () => {
  const at = toShow('2026-12-31', '19:30');
  expect(at).toBe('2026-12-31T14:00:00.000Z');
  expect(showWhen(at, NOW)).toBe('Tomorrow, 7:30 pm');
  expect(indianDay(NOW)).toBe('2026-12-30');
  expect(dayLabel('2026-12-30', NOW)).toBe('Today');
  expect(dayLabel('2027-01-02', NOW)).toBe('Sat 2 Jan');
  expect(nextDays(NOW)).toHaveLength(21);
  expect(showWhen(toShow('2026-12-30', '00:05'), NOW)).toBe('Today, 12:05 am');
});

test('prices', () => {
  expect(['350', '₹1,250', '199.50', '', ' 0 '].map(readPrice)).toEqual([350, 1250, 200, null, 0]);
  expect(['abc', '-5', '20001', '1.234'].map(readPrice)).toEqual([undefined, undefined, undefined, undefined]);
  expect([rupees(1250), rupees(0), rupees(null)]).toEqual(['₹1,250', 'Free', 'Price not known']);
});

test('the cheapest show comes first and is only praised when prices differ', () => {
  const a = option(1, 300, '2026-12-31T14:00:00Z');
  const b = option(2, 220, '2027-01-01T14:00:00Z');
  const c = option(3, null, '2026-12-30T14:00:00Z');
  const d = option(4, 220, '2026-12-31T10:00:00Z');
  expect(sortOptions([a, b, c, d], 'price').map((o) => o.id)).toEqual([4, 2, 1, 3]);
  expect(sortOptions([a, b, c, d], 'time').map((o) => o.id)).toEqual([3, 4, 1, 2]);
  expect(lowestPrice([a, b, c])).toBe(220);
  expect(lowestPrice([b, d])).toBeNull();
  expect(lowestPrice([a, c])).toBeNull();
});

test('only known booking sites are accepted', () => {
  for (const link of ['https://in.bookmyshow.com/movies/x', 'https://www.district.in/movies/x?a=1', 'https://pvrinox.com', '']) expect(isBookingLink(link)).toBe(true);
  for (const link of ['http://district.in', 'https://district.in.evil.example', 'https://evil.example/district.in', 'https://district.in@evil.example', 'javascript:alert(1)', 'district.in']) expect(isBookingLink(link)).toBe(false);
  expect(findLink('Book King on District! https://www.district.in/movies/king-MV1 See you')).toBe('https://www.district.in/movies/king-MV1');
});

test('booking buttons open the chosen city, or the front page', () => {
  expect(bookingLinks('delhi-ncr')).toEqual({ BookMyShow: 'https://in.bookmyshow.com/explore/movies-national-capital-region-ncr', District: 'https://www.district.in/movies/delhi-ncr-movie-tickets' });
  expect(bookingLinks('patna').BookMyShow).toBe('https://in.bookmyshow.com/');
  expect(bookingLinks('other').District).toBe('https://www.district.in/movies/');
  expect(cityLabel('nowhere')).toBeNull();
  expect(new Set(cities.map((c) => c.value)).size).toBe(cities.length);
  expect(cities.every((c) => /^[a-z-]{2,30}$/.test(c.value))).toBe(true);
});

test('a movie counts as in cinemas for eight weeks, and as coming for two before', () => {
  expect(['2026-12-30', '2026-11-05', '2026-11-01', '2027-01-10', '2027-01-20', null].map((d) => cinemaStatus(d, NOW))).toEqual(['now', 'now', null, 'soon', null, null]);
});
