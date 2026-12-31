import { useAvailability, useMyServices } from '@/features/services/api';
import { useRecommendations } from '@/features/social/api';
import { firstName } from '@/features/social/types';
import type { Offer } from '@/features/titles/api';
import { useTrending } from '@/features/titles/api';
import { today, useLibrary } from '@/features/library/api';

import { useForYou } from './api';
import { type Card, dealCards, isDone } from './pick';

export function useDeck() {
  const items = useLibrary().data;
  const { rows, loading } = useForYou('all');
  const trending = useTrending();
  const sent = (useRecommendations().data ?? []).filter((r) => r.status === 'inbox').map((r): Card => ({ title: r.title, reason: `${firstName(r.sender)} says watch it` }));
  const done = new Set((items ?? []).filter((item) => isDone(item) || item.inWatchlist).map((item) => item.id));
  const cards = loading ? [] : dealCards(sent, rows, trending.data?.items ?? [], done);
  const mine = useMyServices().data;
  const offers = useAvailability(mine?.country, cards.map((c) => c.title.id)).data ?? [];
  const services = (mine && mine.services[mine.country]) ?? [];
  // A different one in front each day.
  const start = cards.length > 0 ? Math.floor(Date.parse(today()) / 86_400_000) % Math.min(cards.length, 3) : 0;
  return {
    cards: [...cards.slice(start), ...cards.slice(0, start)], loading: loading || (cards.length === 0 && trending.isPending), country: mine?.country, services,
    offersOf: (id: number): { offers: Offer[] | null; link: string | null } | undefined => offers.find((o) => o.titleId === id),
  };
}
