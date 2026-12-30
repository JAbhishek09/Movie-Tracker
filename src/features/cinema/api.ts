import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { type Page, type Summary, tmdb } from '@/features/titles/api';
import { queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';

const HOUR = 60 * 60 * 1000;
export const useInCinemas = (enabled: boolean) =>
  useQuery({ queryKey: ['in-cinemas'], enabled, staleTime: 6 * HOUR, queryFn: () => tmdb<Page<Summary>>({ action: 'in_cinemas' }) });

export function useCity() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['city', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('city').eq('id', userId as string).maybeSingle();
      if (error) throw error;
      return (data?.city ?? null) as string | null;
    },
  });
}
export async function saveCity(userId: string, city: string) {
  const { error } = await supabase.from('profiles').update({ city }).eq('id', userId);
  if (error) throw error;
  queryClient.setQueryData(['city', userId], city);
}
