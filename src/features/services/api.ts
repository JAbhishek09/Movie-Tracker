import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { type Availability, type DirectLink, type Offer, type OfferKind, type Service, tmdb } from '@/features/titles/api';
import { queryClient } from '@/lib/query';
import { call } from '@/lib/supabase';

type MyServices = { country: string; services: Record<string, number[]> };

export const countries = [
  { value: 'IN', label: 'India' }, { value: 'US', label: 'United States' }, { value: 'GB', label: 'United Kingdom' },
  { value: 'CA', label: 'Canada' }, { value: 'AU', label: 'Australia' }, { value: 'AE', label: 'UAE' },
  { value: 'SG', label: 'Singapore' }, { value: 'DE', label: 'Germany' }, { value: 'FR', label: 'France' },
];
/** With "the" where English needs it, to follow "in". */
export const countryName = (code: string) =>
  ({ US: 'the United States', GB: 'the United Kingdom', AE: 'the UAE' })[code] ?? countries.find((c) => c.value === code)?.label ?? code;

const DAY = 24 * 60 * 60 * 1000;
const BATCH = 20;
const key = (userId: string | undefined) => ['my-services', userId] as const;

export function useMyServices() {
  const userId = useSession().session?.user.id;
  return useQuery({ queryKey: key(userId), enabled: Boolean(userId), queryFn: () => call<MyServices>('my_services') });
}

export function useSaveServices() {
  const userId = useSession().session?.user.id;
  return async (country: string, services: number[]) => {
    await call('set_my_services', { p_country: country, p_services: services });
    await queryClient.invalidateQueries({ queryKey: key(userId) });
  };
}

export const useServices = (country: string) =>
  useQuery({ queryKey: ['services', country], staleTime: DAY, queryFn: () => tmdb<Service[]>({ action: 'services', country }) });

/** Where a set of titles can be watched. Asks for 20 at a time, which is the server's limit. */
export function useAvailability(country: string | undefined, titleIds: number[], enabled = true) {
  const ids = [...titleIds].sort((a, b) => a - b);
  return useQuery({
    queryKey: ['availability', country, ids],
    enabled: enabled && country !== undefined && ids.length > 0,
    staleTime: DAY / 2,
    queryFn: async () => {
      const found: Availability[] = [];
      for (let i = 0; i < ids.length; i += BATCH) {
        found.push(...(await tmdb<Availability[]>({ action: 'offers', country, titleIds: ids.slice(i, i + BATCH) })));
      }
      return found;
    },
  });
}

/** Looked up only when someone taps a service, because each look-up counts. */
export const loadLinks = (country: string, titleId: number) =>
  queryClient.fetchQuery({ queryKey: ['links', country, titleId], staleTime: DAY, retry: false, queryFn: () => tmdb<DirectLink[]>({ action: 'links', country, titleId }) });

/** Services a person has where the title is included, not rented or bought. */
export const includedOn = (offers: Offer[] | null | undefined, mine: number[]) =>
  [...new Set((offers ?? []).filter((o) => (o.kind === 'stream' || o.kind === 'free') && mine.includes(o.id)).map((o) => o.name))];

export const offerKinds: { value: OfferKind; label: string }[] = [
  { value: 'stream', label: 'Included with a subscription' }, { value: 'free', label: 'Free or with ads' },
  { value: 'rent', label: 'Rent' }, { value: 'buy', label: 'Buy' },
];
