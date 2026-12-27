import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export type Genre = { slug: string; label: string; icon: IconName };

export const genres: Genre[] = [
  { slug: 'action', label: 'Action', icon: 'run-fast' },
  { slug: 'thriller', label: 'Thriller', icon: 'eye-outline' },
  { slug: 'sci-fi', label: 'Sci-Fi', icon: 'rocket-launch-outline' },
  { slug: 'comedy', label: 'Comedy', icon: 'emoticon-lol-outline' },
  { slug: 'drama', label: 'Drama', icon: 'drama-masks' },
  { slug: 'horror', label: 'Horror', icon: 'ghost-outline' },
  { slug: 'romance', label: 'Romance', icon: 'heart-outline' },
  { slug: 'mystery', label: 'Mystery', icon: 'magnify' },
  { slug: 'crime', label: 'Crime', icon: 'police-badge-outline' },
  { slug: 'adventure', label: 'Adventure', icon: 'compass-outline' },
  { slug: 'fantasy', label: 'Fantasy', icon: 'wizard-hat' },
  { slug: 'animation', label: 'Animation', icon: 'palette-outline' },
  { slug: 'documentary', label: 'Documentary', icon: 'file-document-outline' },
  { slug: 'biography', label: 'Biography', icon: 'account-outline' },
];
