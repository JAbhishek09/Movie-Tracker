import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { openReview } from '@/components/reviews';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { Poster } from '@/components/titles';
import { useNotices, useSocialActions } from '@/features/social/api';
import { type Notice, noticeText } from '@/features/social/types';
import { timeAgo } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

function openNotice({ kind, actor, title, recommendationId, author, group }: Notice) {
  if (kind === 'group_invite') router.push('/groups');
  else if (group) router.push({ pathname: '/group/[id]', params: { id: String(group.id), tab: kind.startsWith('group_plan') ? 'plans' : kind === 'group_titles' ? 'watchlist' : kind === 'group_recommended' ? 'activity' : 'overview' } });
  else if (author && title) openReview(author, title.id);
  else if (kind === 'friend_request') router.push('/friends');
  else if (kind === 'recommendation' && recommendationId) router.push({ pathname: '/recommendation/[id]', params: { id: String(recommendationId) } });
  else if (kind === 'recommendation_watched' && title) router.push({ pathname: '/title/[type]/[id]', params: { type: title.type, id: String(title.tmdbId) } });
  else router.push({ pathname: '/u/[username]', params: { username: actor.username } });
}

export default function Notifications() {
  const notices = useNotices();
  const { readNotices } = useSocialActions();
  const fresh = notices.data?.filter((n) => !n.readAt) ?? [];
  const earlier = notices.data?.filter((n) => n.readAt) ?? [];
  const row = (notice: Notice) => (
    <Pressable key={notice.id} accessibilityRole="button" accessibilityLabel={`${notice.readAt ? '' : 'Unread: '}${noticeText(notice)}`}
      onPress={() => { if (!notice.readAt) void readNotices(notice.id); openNotice(notice); }} style={styles.row}>
      {!notice.readAt && <View style={styles.dot} />}
      <Avatar path={notice.actor.photo_path} />
      <View style={{ flex: 1 }}>
        <Txt>{noticeText(notice)}</Txt>
        <Txt variant="small" tone="muted">{timeAgo(notice.createdAt)}</Txt>
      </View>
      {notice.title && <Poster path={notice.title.posterPath} name="" width={38} />}
    </Pressable>
  );
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Notifications"
      right={fresh.length > 0 && <Button kind="link" label="Mark all as read" onPress={() => void readNotices()} />} />}>
      {notices.isPending ? <Loading /> : !notices.data ? <ErrorState error={notices.error} onRetry={() => void notices.refetch()} />
        : notices.data.length === 0 ? <Empty icon="bell-outline" title="All quiet" body="Friend requests and recommendations will show up here." /> : (
          <>
            {fresh.length > 0 && <Txt variant="heading">New</Txt>}
            {fresh.map(row)}
            {earlier.length > 0 && <Txt variant="heading">Earlier</Txt>}
            {earlier.map(row)}
          </>
        )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
});
