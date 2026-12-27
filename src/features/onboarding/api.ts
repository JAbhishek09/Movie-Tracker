import { supabase } from '@/lib/supabase';

export async function saveGenres(slugs: string[]) {
  const { error } = await supabase.rpc('set_my_genres', { wanted: slugs });
  if (error) throw error;
}

export async function loadGenres(): Promise<string[]> {
  const { data, error } = await supabase.from('user_genres').select('genre');
  if (error) throw error;
  return data.map((row) => row.genre as string);
}

export async function loadFavoriteIds(): Promise<number[]> {
  const { data, error } = await supabase.from('library_entries').select('title_id').eq('favorite', true);
  if (error) throw error;
  return data.map((row) => row.title_id as number);
}

/** Makes favorites match the picks. */
export async function saveFavorites(picked: number[], before: number[]) {
  const added = picked.filter((id) => !before.includes(id));
  const removed = before.filter((id) => !picked.includes(id));
  if (added.length > 0) {
    const { error } = await supabase
      .from('library_entries')
      .insert(added.map((title_id) => ({ title_id, favorite: true })));
    if (error) throw error;
  }
  if (removed.length > 0) {
    const { error } = await supabase.from('library_entries').delete().in('title_id', removed);
    if (error) throw error;
  }
}

export async function loadSummary() {
  const [genres, favorites, people] = await Promise.all([
    supabase.from('user_genres').select('*', { count: 'exact', head: true }),
    supabase.from('library_entries').select('*', { count: 'exact', head: true }).eq('favorite', true),
    supabase.from('connections').select('*', { count: 'exact', head: true }),
  ]);
  const failed = genres.error ?? favorites.error ?? people.error;
  if (failed) throw failed;
  return { genres: genres.count ?? 0, titles: favorites.count ?? 0, people: people.count ?? 0 };
}
