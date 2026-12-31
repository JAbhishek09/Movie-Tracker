import { Pressable, StyleSheet, View } from 'react-native';

import { openPlan } from '@/features/plans/sheets';
import { chosenOption, lowestPrice, type Plan, planStatus, planTime, rupees, showWhen } from '@/features/plans/types';
import { joinFacts, plural } from '@/features/titles/format';
import { colors, fonts, radius, space } from '@/theme';

import { Icon } from './icon';
import { Txt } from './text';
import { Poster } from './titles';

export function PlanCard({ plan, groupId }: { plan: Plan; groupId: number }) {
  const chosen = chosenOption(plan);
  const going = plan.answers.filter((a) => a.going).length;
  const live = !plan.over;
  const best = lowestPrice(plan.options);
  const when = chosen ? showWhen(chosen.startsAt) : plan.over ? showWhen(planTime(plan)) : plural(plan.options.length, 'show') + ' to choose from';
  const detail = chosen ? joinFacts([chosen.cinema, rupees(chosen.price)]) : best !== null ? `From ${rupees(best)}` : null;
  const ink = live ? 'ink' : 'text';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${plan.title.name}. ${planStatus(plan)}. ${when}`} onPress={() => openPlan(groupId, plan.id)}
      style={({ pressed }) => [styles.card, live && styles.ticket, pressed && { opacity: 0.8 }]}>
      <View style={[styles.main, { height: TOP }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="small" tone={live ? 'ink' : 'muted'} style={{ fontFamily: fonts.bold }}>{planStatus(plan)}</Txt>
          <Txt variant="display" tone={ink} numberOfLines={2} style={styles.name}>{plan.title.name}</Txt>
        </View>
        <Poster path={plan.title.posterPath} name="" width={58} />
      </View>
      {live && <View style={[styles.notch, { left: -11 }]} />}
      {live && <View style={[styles.notch, { right: -11 }]} />}
      <View style={[styles.tear, !live && { borderColor: colors.border }]} />
      <View style={styles.main}>
        <View style={{ flex: 1 }}>
          <Txt variant="label" tone={ink}>{when}</Txt>
          {detail && <Txt variant="small" tone={ink} numberOfLines={1}>{detail}</Txt>}
        </View>
        {chosen && going > 0 && <Txt variant="label" tone={ink}>{going} going</Txt>}
        <Icon name="chevron-right" color={live ? colors.ink : colors.muted} />
      </View>
    </Pressable>
  );
}

const TOP = 112;
const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, backgroundColor: colors.card, overflow: 'hidden' },
  ticket: { backgroundColor: colors.star },
  main: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12 },
  name: { fontSize: 32, lineHeight: 33 },
  // The holes and the line where a cinema ticket tears.
  notch: { position: 'absolute', top: TOP - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.background },
  tear: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(20,18,22,0.45)', marginHorizontal: space.xl },
});
