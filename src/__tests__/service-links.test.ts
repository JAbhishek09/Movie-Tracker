import { serviceLink } from '@/features/services/links';

const url = (service: string, country = 'IN') => serviceLink(service, 'Tom & Jerry: 100%', country)?.url;

test('each service opens its own search with the name in it', () => {
  const q = 'Tom%20%26%20Jerry%3A%20100%25';
  expect(url('Netflix')).toBe(`https://www.netflix.com/search?q=${q}`);
  expect(url('Netflix basic with Ads')).toBe(url('Netflix'));
  for (const name of ['Prime Video', 'Amazon Prime Video', 'Amazon Video', 'Amazon Prime Video with Ads', 'Crunchyroll Amazon Channel']) {
    expect(url(name)).toBe(`https://www.primevideo.com/search/?phrase=${q}`);
  }
  expect(url('Apple TV Store')).toBe(`https://tv.apple.com/in/search?term=${q}`);
});

test('sites that ignore the name say so, and unknown ones have no link', () => {
  expect(serviceLink('JioHotstar', 'Loki', 'IN')).toEqual({ url: 'https://www.hotstar.com/in/search', filled: false });
  expect(serviceLink('Sony Liv', 'Scam', 'IN')?.filled).toBe(false);
  expect(serviceLink('JioHotstar', 'Loki', 'US')).toBeNull();
  expect(serviceLink('Some New Service', 'Loki', 'IN')).toBeNull();
  expect(serviceLink('Amazon MX Player', 'Loki', 'IN')).toBeNull();
});
