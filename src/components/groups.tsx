import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { arts, eventText, type Group, type GroupEvent, type MyGroup } from '@/features/groups/types';
import { usePhotoUrl } from '@/features/people/api';
import { joinFacts, plural, timeAgo } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

import { Avatar } from './avatar';
import { Icon } from './icon';
import { Txt } from './text';
import { Poster } from './titles';
import { Stars, VerdictBadge } from './verdict';

type PictureProps = { group: Pick<Group, 'art' | 'photoPath'>; localUri?: string | null; size: number };
/** The group's photo, or a drawing made for this app. */
export function GroupPicture({ group, localUri, size }: PictureProps) {
  const signed = usePhotoUrl(localUri ? null : group.photoPath);
  const uri = localUri ?? signed;
  const art = arts.find((a) => a.value === group.art) ?? arts[0];
  const shape = { width: size, height: size, borderRadius: size > 60 ? radius.lg : radius.md };
  return (
    <LinearGradient colors={art.colors} style={[styles.picture, shape]}>
      <Icon name={art.icon} size={size * 0.5} color="rgba(255,255,255,0.92)" />
      {uri && <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />}
    </LinearGradient>
  );
}

export function Faces({ people, total }: { people: { id: string; name?: string; photo_path: string | null }[]; total: number }) {
  return (
    <View style={styles.faces} aria-hidden>
      {people.map((p, i) => <View key={p.id} style={i > 0 && { marginLeft: -8 }}><Avatar name={p.name} path={p.photo_path} size={28} /></View>)}
      {total > people.length && <Txt variant="small" tone="muted" style={{ marginLeft: 6 }}>+{total - people.length}</Txt>}
    </View>
  );
}

export function GroupCard({ item }: { item: MyGroup }) {
  const { group, latest } = item;
  return (
    <Link href={{ pathname: '/group/[id]', params: { id: String(group.id) } }} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`${group.name}, ${plural(group.members, 'member')}`} style={styles.card}>
        <GroupPicture group={group} size={76} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="heading" numberOfLines={1}>{group.name}</Txt>
          <Txt variant="small" tone="muted">{joinFacts([plural(group.members, 'member'), plural(item.titles, 'title')])}</Txt>
          {latest && <Txt variant="small" tone="accentText" numberOfLines={1}>{latest.person.name} {eventText(latest)}</Txt>}
          <Faces people={item.faces} total={group.members} />
        </View>
        <Icon name="chevron-right" color={colors.muted} />
      </Pressable>
    </Link>
  );
}

type EventProps = { event: GroupEvent; me?: string; where?: { id: number; name: string } };
/** One thing that happened. Opens the title, or the group when shown outside it. */
export function EventRow({ event, me, where }: EventProps) {
  const { person, title } = event;
  const text = `${person.id === me ? 'You' : person.name} ${eventText(event)}`;
  const open = () => {
    if (where) router.push({ pathname: '/group/[id]', params: { id: String(where.id), tab: 'activity' } });
    else if (title) router.push({ pathname: '/title/[type]/[id]', params: { type: title.type, id: String(title.tmdbId) } });
    else router.push({ pathname: '/u/[username]', params: { username: person.username } });
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={where ? `${text}, in ${where.name}` : text} onPress={open} style={styles.event}>
      <Avatar name={person.name} path={person.photo_path} size={38} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt>{text}</Txt>
        {event.verdict && (
          <View style={styles.line}><VerdictBadge value={event.verdict} />{event.stars !== null && <Stars value={event.stars} />}</View>
        )}
        {event.note !== '' && <Txt variant="small">“{event.note}”</Txt>}
        <Txt variant="small" tone="muted">{joinFacts([where?.name, timeAgo(event.at)])}</Txt>
      </View>
      {title && <Poster path={title.posterPath} name="" width={38} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  picture: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  faces: { flexDirection: 'row', alignItems: 'center' },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md,
    borderRadius: radius.lg, backgroundColor: colors.card,
  },
  event: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
});
