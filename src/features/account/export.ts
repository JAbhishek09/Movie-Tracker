type Titled = { title: string; year: number | null; type: 'movie' | 'tv'; tmdbId: number };
export type MyData = {
  exportedAt: string;
  profile: Record<string, unknown>;
  diary: (Titled & { season: number | null; episode: number | null; watchedOn: string | null; place: string | null; loggedAt: string; tags: string[] })[];
  verdicts: (Titled & { verdict: string; stars: number | null; review: string; hasSpoiler: boolean; visibility: string; updatedAt: string })[];
  notes: (Titled & { note: string; updatedAt: string })[];
  watchlist: (Titled & { addedAt: string | null })[];
  favorites: (Titled & { addedAt: string | null })[];
  lists: { name: string; description: string; visibility: string; createdAt: string; items: (Titled & { note: string; addedAt: string })[] }[];
  friends: { name: string; username: string; status: string; since: string | null }[];
  blocked: { name: string; username: string; at: string }[];
  recommendationsSent: (Titled & { to: string; note: string; reasons: string[]; at: string })[];
  recommendationsReceived: (Titled & { from: string; note: string; reasons: string[]; status: string; at: string })[];
  comments: (Titled & { reviewBy: string; comment: string; at: string })[];
  likes: (Titled & { reviewBy: string; at: string })[];
  groups: { name: string; role: string; joinedAt: string; titlesAdded: (Titled & { addedAt: string })[]; recommendations: (Titled & { note: string; reasons: string[]; at: string })[] }[];
  /** Missing until the database has movie nights. */
  plans?: (Titled & { group: string; startedByMe: boolean; bookedByMe: boolean; going: boolean | null; showsAdded: { cinema: string; startsAt: string; price: number | null; link: string | null; note: string }[]; votedFor: string[] })[];
  reports: { kind: string; reason: string; details: string; status: string; at: string }[];
  feedback: { kind: string; body: string; at: string }[];
};

const COLUMNS = ['section', 'title', 'year', 'type', 'season', 'episode', 'date', 'verdict', 'stars', 'text', 'tags', 'list_or_group', 'person', 'details'] as const;
type Row = Partial<Record<(typeof COLUMNS)[number], string | number | null>>;

/** Quotes where needed. A leading apostrophe stops spreadsheets running text as a formula. */
export function csvCell(value: string | number | null | undefined) {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One table for everything, with a section name on each line. */
export function toCsv(data: MyData) {
  const about = (t: Titled): Row => ({ title: t.title, year: t.year, type: t.type });
  const rows: Row[] = [
    ...Object.entries(data.profile).map(([key, value]): Row => ({ section: 'profile', details: key, text: typeof value === 'object' && value !== null ? JSON.stringify(value) : (value as string) })),
    ...data.diary.map((d): Row => ({ section: 'diary', ...about(d), season: d.season, episode: d.episode, date: d.watchedOn, tags: d.tags.join('; '), details: d.place })),
    ...data.verdicts.map((v): Row => ({ section: 'verdict', ...about(v), date: v.updatedAt, verdict: v.verdict, stars: v.stars, text: v.review, details: v.visibility })),
    ...data.notes.map((n): Row => ({ section: 'note', ...about(n), date: n.updatedAt, text: n.note })),
    ...data.watchlist.map((w): Row => ({ section: 'watchlist', ...about(w), date: w.addedAt })),
    ...data.favorites.map((f): Row => ({ section: 'favorite', ...about(f), date: f.addedAt })),
    ...data.lists.flatMap((l): Row[] => [
      { section: 'list', list_or_group: l.name, text: l.description, date: l.createdAt, details: l.visibility },
      ...l.items.map((i): Row => ({ section: 'list title', ...about(i), date: i.addedAt, text: i.note, list_or_group: l.name })),
    ]),
    ...data.friends.map((f): Row => ({ section: 'friend', person: f.username, text: f.name, date: f.since, details: f.status })),
    ...data.blocked.map((b): Row => ({ section: 'blocked', person: b.username, text: b.name, date: b.at })),
    ...data.recommendationsSent.map((r): Row => ({ section: 'recommendation sent', ...about(r), date: r.at, text: r.note, person: r.to, details: r.reasons.join('; ') })),
    ...data.recommendationsReceived.map((r): Row => ({ section: 'recommendation received', ...about(r), date: r.at, text: r.note, person: r.from, details: r.status })),
    ...data.comments.map((c): Row => ({ section: 'comment', ...about(c), date: c.at, text: c.comment, person: c.reviewBy })),
    ...data.likes.map((l): Row => ({ section: 'like', ...about(l), date: l.at, person: l.reviewBy })),
    ...data.groups.flatMap((g): Row[] => [
      { section: 'group', list_or_group: g.name, date: g.joinedAt, details: g.role },
      ...g.titlesAdded.map((t): Row => ({ section: 'group title', ...about(t), date: t.addedAt, list_or_group: g.name })),
      ...g.recommendations.map((r): Row => ({ section: 'group recommendation', ...about(r), date: r.at, text: r.note, list_or_group: g.name })),
    ]),
    ...(data.plans ?? []).flatMap((p): Row[] => [
      { section: 'movie night', ...about(p), list_or_group: p.group, text: p.votedFor.join('; '), details: p.going === null ? '' : p.going ? 'going' : 'not going' },
      ...p.showsAdded.map((o): Row => ({ section: 'movie night show', ...about(p), date: o.startsAt, list_or_group: p.group, text: o.note, details: [o.cinema, o.price === null ? '' : `₹${o.price}`, o.link].filter(Boolean).join(', ') })),
    ]),
    ...data.reports.map((r): Row => ({ section: 'report', date: r.at, text: r.details, details: `${r.kind}, ${r.reason}, ${r.status}` })),
    ...data.feedback.map((f): Row => ({ section: 'feedback', date: f.at, text: f.body, details: f.kind })),
  ];
  // The mark at the start makes Excel read Hindi and other scripts correctly.
  return `\uFEFF${[COLUMNS.join(','), ...rows.map((row) => COLUMNS.map((c) => csvCell(row[c])).join(','))].join('\r\n')}\r\n`;
}
