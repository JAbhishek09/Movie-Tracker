type Target = { url: string; /** False when the site opens its search page but ignores the name. */ filled: boolean };
type Rule = { match: RegExp; filled?: boolean; only?: string; url: (name: string, country: string) => string };

// Our movie data has no direct links, so each service opens on its own search. First match wins.
const rules: Rule[] = [
  // Includes channels sold inside Prime Video, such as "Crunchyroll Amazon Channel".
  { match: /amazon (video|prime|channel)|amazon.*channel|prime video/i, url: (q) => `https://www.primevideo.com/search/?phrase=${q}` },
  { match: /^netflix/i, url: (q) => `https://www.netflix.com/search?q=${q}` },
  { match: /hotstar/i, only: 'IN', filled: false, url: () => 'https://www.hotstar.com/in/search' },
  { match: /^sony ?liv/i, only: 'IN', filled: false, url: () => 'https://www.sonyliv.com/search' },
  { match: /^zee ?5/i, url: (q) => `https://www.zee5.com/search?q=${q}` },
  { match: /^youtube/i, url: (q) => `https://www.youtube.com/results?search_query=${q}` },
  { match: /^google play/i, url: (q, country) => `https://play.google.com/store/search?q=${q}&c=movies&gl=${country}` },
  { match: /^apple tv/i, url: (q, country) => `https://tv.apple.com/${country.toLowerCase()}/search?term=${q}` },
  { match: /^crunchyroll$/i, url: (q) => `https://www.crunchyroll.com/search?q=${q}` },
];

/** Where tapping a service leads. Null when we do not know its search page. */
export function serviceLink(service: string, title: string, country: string): Target | null {
  const rule = rules.find((r) => r.match.test(service) && (!r.only || r.only === country));
  return rule ? { url: rule.url(encodeURIComponent(title), country), filled: rule.filled ?? true } : null;
}
