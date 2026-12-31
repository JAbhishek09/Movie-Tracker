import { Image } from 'expo-image';
import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Person, Summary } from '@/features/titles/api';
import { joinFacts } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

import { Icon, IconButton } from './icon';
import { Txt } from './text';

export const imageUrl = (path: string, size: 'w92' | 'w185' | 'w342' | 'w780' | 'w1280') =>
  `https://image.tmdb.org/t/p/${size}${path}`;

export function Poster({ path, name, width, rounded }: { path: string | null; name: string; width: number | '100%'; rounded?: boolean }) {
  return (
    <View style={[styles.poster, { width }, rounded && { borderRadius: 18 }]}>
      {/* Shown underneath, so a missing or slow poster still says what it is. */}
      <View style={styles.fallback}>
        <Icon name="movie-open-outline" color={colors.muted} />
        <Txt variant="small" tone="muted" center numberOfLines={3}>{name}</Txt>
      </View>
      {path && (
        <Image
          source={{ uri: imageUrl(path, width === '100%' || width > 130 ? 'w342' : 'w185') }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          accessible={false}
        />
      )}
    </View>
  );
}

export function Score({ value }: { value: number | null }) {
  if (value === null) return null;
  return (
    <View accessible accessibilityLabel={`TMDB score ${value} out of 10`} style={styles.score}>
      <Icon name="star" size={14} color={colors.star} />
      <Txt variant="small">{value.toFixed(1)}</Txt>
    </View>
  );
}

const linkTo = (title: Summary) =>
  ({ pathname: '/title/[type]/[id]', params: { type: title.type, id: String(title.tmdbId) } }) as const;

export function TitleCard({ title, width, detail, plain }: { title: Summary; width: number | '100%'; detail?: string; plain?: boolean }) {
  return (
    <Link href={linkTo(title)} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={joinFacts([title.name, title.year, detail ?? null])} style={{ width, gap: 6 }}>
        <Poster path={title.posterPath} name={title.name} width="100%" />
        <Txt variant="label" numberOfLines={1}>{title.name}</Txt>
        {!plain && (
          <View style={styles.line}>
            <Txt variant="small" tone="muted">{title.year ?? 'Date unknown'}</Txt>
            <Score value={title.score} />
          </View>
        )}
        {detail && <Txt variant="small" tone="muted" numberOfLines={plain ? 3 : 2} style={plain && { paddingRight: 28 }}>{detail}</Txt>}
      </Pressable>
    </Link>
  );
}

type RowProps = {
  title: Summary;
  /** Shown instead of the story. */
  extra?: ReactNode;
  /** Replaces opening the details page. */
  onPress?: () => void;
  onMenu?: () => void;
  menuLabel?: string;
};

export function TitleRow({ title, extra, onPress, onMenu, menuLabel }: RowProps) {
  const content = (
    <>
      <Poster path={title.posterPath} name={title.name} width={78} />
      <View style={styles.rowText}>
        <Txt variant="heading" numberOfLines={2}>{title.name}</Txt>
        <Txt variant="small" tone="muted" numberOfLines={1}>
          {joinFacts([title.type === 'tv' ? 'TV' : null, title.year, title.genres.slice(0, 2).join(', ')])}
        </Txt>
        <Score value={title.score} />
        {extra ?? (title.overview !== '' && <Txt variant="small" tone="muted" numberOfLines={2}>{title.overview}</Txt>)}
      </View>
    </>
  );
  return (
    <View style={styles.row}>
      {onPress ? (
        <Pressable accessibilityRole="button" onPress={onPress} style={styles.rowMain}>{content}</Pressable>
      ) : (
        <Link href={linkTo(title)} asChild>
          <Pressable accessibilityRole="link" style={styles.rowMain}>{content}</Pressable>
        </Link>
      )}
      {/* Beside the link, not inside it, so both work with a keyboard and a screen reader. */}
      {onMenu && (
        <View style={styles.menu}>
          <IconButton name="dots-vertical" label={menuLabel ?? `Options for ${title.name}`} color={colors.muted} onPress={onMenu} />
        </View>
      )}
    </View>
  );
}

export function PersonRow({ person }: { person: Person }) {
  return (
    <Link href={{ pathname: '/person/[id]', params: { id: String(person.id) } }} asChild>
      <Pressable accessibilityRole="link" style={styles.personRow}>
        <Portrait path={person.photoPath} size={56} />
        <View style={styles.rowText}>
          <Txt variant="heading">{person.name}</Txt>
          <Txt variant="small" tone="muted">{person.knownFor}</Txt>
        </View>
        <Icon name="chevron-right" color={colors.muted} />
      </Pressable>
    </Link>
  );
}

export function Portrait({ path, size }: { path: string | null; size: number }) {
  return (
    <View style={[styles.portrait, { width: size, height: size, borderRadius: size / 2 }]}>
      {path ? (
        <Image source={{ uri: imageUrl(path, 'w185') }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" />
      ) : (
        <Icon name="account" color={colors.muted} size={size * 0.6} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { aspectRatio: 2 / 3, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.raised },
  fallback: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.card },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.card },
  rowMain: { flex: 1, flexDirection: 'row', gap: space.md },
  menu: { marginVertical: -space.sm, marginRight: -space.sm, marginLeft: -space.sm },
  rowText: { flex: 1, gap: 4 },
  portrait: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised },
});
