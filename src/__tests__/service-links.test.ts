import { linkService, pickLink, serviceLink } from '@/features/services/links';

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

test('a direct link matches the service and what was tapped', () => {
  const at = (service: 'netflix' | 'prime', kind: 'subscription' | 'rent' | 'addon', url: string, channel: string | null = null) => ({ service, kind, channel, url });
  const links = [at('prime', 'rent', 'rent'), at('prime', 'subscription', 'prime'), at('prime', 'addon', 'lions', 'Lionsgate Play'), at('netflix', 'subscription', 'netflix')];
  expect(pickLink(links, 'Netflix Standard with Ads', 'stream')).toBe('netflix');
  expect(pickLink(links, 'Amazon Prime Video', 'stream')).toBe('prime');
  expect(pickLink(links, 'Amazon Video', 'rent')).toBe('rent');
  expect(pickLink(links, 'Lionsgate Play Amazon Channel', 'stream')).toBe('lions');
  expect(pickLink(links, 'JioHotstar', 'stream')).toBeNull();
  expect(pickLink(links, 'Some New Service', 'stream')).toBeNull();
  expect(linkService('Amazon MX Player')).toBeNull();
});
