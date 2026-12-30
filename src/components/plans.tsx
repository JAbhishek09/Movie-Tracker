import { Pressable, StyleSheet, View } from 'react-native';

import { openPlan } from '@/features/plans/sheets';
import { chosenOption, lowestPrice, type Plan, planStatus, planTime, rupees, showWhen } from '@/features/plans/types';
import { joinFacts, plural } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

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
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${plan.title.name}. ${planStatus(plan)}. ${when}`} onPress={() => openPlan(groupId, plan.id)}
      style={({ pressed }) => [styles.card, live && { borderColor: colors.accent }, pressed && { opacity: 0.7 }]}>
      <Poster path={plan.title.posterPath} name="" width={56} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="small" tone={live ? 'accentText' : 'muted'}>{planStatus(plan)}</Txt>
        <Txt variant="label" numberOfLines={2}>{plan.title.name}</Txt>
        <Txt variant="small">{when}</Txt>
        {detail && <Txt variant="small" tone="muted" numberOfLines={1}>{detail}</Txt>}
        {chosen && going > 0 && <Txt variant="small" tone="success">{going} going</Txt>}
      </View>
      <Icon name="chevron-right" color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
});
