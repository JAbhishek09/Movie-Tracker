import { useQuery } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';

export type PersonState = 'none' | 'sent' | 'received' | 'friends';
export type AppPerson = {
  id: string;
  username: string;
  name: string;
  photo_path: string | null;
  state: PersonState;
};

export async function searchPeople(term: string): Promise<AppPerson[]> {
  const { data, error } = await supabase.rpc('search_people', { term });
  if (error) throw error;
  return data as AppPerson[];
}

export async function myPeople(): Promise<AppPerson[]> {
  const { data, error } = await supabase.rpc('my_people');
  if (error) throw error;
  return data as AppPerson[];
}

export async function requestConnection(personId: string): Promise<PersonState> {
  const { data, error } = await supabase.rpc('request_connection', { target: personId });
  if (error) throw error;
  return data as PersonState;
}

/** Photos are private to signed-in users, so each one needs a short-lived link. */
export function usePhotoUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ['photo', path],
    enabled: Boolean(path),
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from('avatars').createSignedUrl(path as string, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  }).data;
}

/** Returns a square photo resized for upload, or null when nothing was chosen. */
export async function choosePhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  const asset = result.assets?.[0];
  if (!asset) return null;
  // Saving a fresh JPEG also drops hidden data such as where it was taken.
  const image = await ImageManipulator.manipulate(asset.uri).resize({ width: 512, height: 512 }).renderAsync();
  return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri;
}

export async function uploadPhoto(userId: string, uri: string): Promise<string> {
  const body = await (await fetch(uri)).arrayBuffer();
  const path = `${userId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage.from('avatars').upload(path, body, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}
