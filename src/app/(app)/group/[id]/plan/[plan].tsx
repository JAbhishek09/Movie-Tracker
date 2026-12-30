import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Faces } from '@/components/groups';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleRow } from '@/components/titles';
import { useSession } from '@/features/auth/session';
import { useLibraryItem } from '@/features/library/api';
import { useSheet } from '@/features/library/sheets';
import { usePlanActions, usePlans } from '@/features/plans/api';
import { ShowSheet } from '@/features/plans/sheets';
import { chosenOption, lowestPrice, type Plan, type PlanOption, planStatus, rupees, showWhen, sortOptions, type SortBy } from '@/features/plans/types';
import { ReportButton } from '@/features/safety/report';
import { firstName, type Person } from '@/features/social/types';
import { joinFacts, timeAgo } from '@/features/titles/format';
import { problemOf } from '@/lib/errors';
import { openLink } from '@/lib/open-link';
import { useToast } from '@/lib/toast';
import { colors, radius, space } from '@/theme';

export default function PlanScreen() {
  const { id, plan: planId } = useLocalSearchParams<{ id: string; plan: string }>();
  const plans = usePlans(Number(id));
  const plan = plans.data?.find((p) => p.id === Number(planId));
  // Leaving the group must also hide what was already on screen.
  const gone = plans.isError && problemOf(plans.error) === 'not_found';
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Movie night" subtitle={plan && !gone ? planStatus(plan) : undefined} />}>
      {plans.isPending ? <Loading /> : gone || (plans.data && !plan) ? <Empty icon="calendar-remove-outline" title="Plan not found" body="It may have been deleted, or you are no longer in this group." />
        : !plan ? <ErrorState error={plans.error} onRetry={() => void plans.refetch()} /> : <Body plan={plan} />}
    </Screen>
  );
}

type Asking = { kind: 'add' } | { kind: 'edit' | 'remove' | 'choose'; option: PlanOption } | { kind: 'reopen' | 'cancel' } | null;
const names = (people: Person[], me?: string) => people.map((p) => (p.id === me ? 'you' : firstName(p))).join(', ');

function Body({ plan }: { plan: Plan }) {
  const [sort, setSort] = useState<SortBy>('price');
  const [asking, setAsking] = useState<Asking>(null);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const me = useSession().session?.user.id;
  const actions = usePlanActions();
  const toast = useToast();
  const chosen = chosenOption(plan);
  const best = lowestPrice(plan.options);
  const others = sortOptions(plan.options.filter((o) => o.id !== chosen?.id), sort);
  const open = plan.status === 'open' && !plan.over;
  const quick = (work: Promise<unknown>) => { setBusy(true); void work.finally(() => setBusy(false)); };
  const close = () => setAsking(null);

  const card = (option: PlanOption) => {
    const voted = option.voters.some((v) => v.id === me);
    const passed = Date.parse(option.startsAt) < now;
    return (
      <View key={option.id} style={[styles.card, option.id === chosen?.id && { borderColor: colors.accent }]}>
        <View style={styles.line}>
          <Txt variant="heading" style={{ flex: 1 }}>{option.cinema}</Txt>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt variant="heading" tone={option.price === null ? 'muted' : 'text'}>{rupees(option.price)}</Txt>
            {best !== null && option.price === best && <View style={styles.best}><Txt variant="small" tone="success">Lowest price</Txt></View>}
          </View>
        </View>
        <Txt variant="label">{showWhen(option.startsAt)}</Txt>
        {option.note !== '' && <Txt>{option.note}</Txt>}
        <Txt variant="small" tone="muted">{joinFacts([`Added by ${option.mine ? 'you' : option.addedBy?.name ?? 'a member'}`, `price from ${timeAgo(option.pricedAt).replace(/^on /, '')}`])}</Txt>
        {plan.status === 'open' && option.voters.length > 0 && (
          <View style={styles.line}><Faces people={option.voters.slice(0, 5)} total={option.voters.length} /><Txt variant="small" style={{ flex: 1 }}>Works for {names(option.voters, me)}</Txt></View>
        )}
        {open && (
          <View style={styles.line}>
            <View style={{ flex: 1 }}><Button about={option.cinema} kind={voted ? 'primary' : 'outline'} icon={voted ? 'check' : undefined} label={voted ? 'Works for me' : 'I can go to this'} disabled={busy || passed} onPress={() => quick(actions.vote(option, !voted))} /></View>
            {plan.canLead && !passed && <View style={{ flex: 1 }}><Button about={option.cinema} kind="outline" label="Choose this" disabled={busy} onPress={() => setAsking({ kind: 'choose', option })} /></View>}
          </View>
        )}
        {!plan.over && (
          <View style={styles.links}>
            {option.link && <Button about={option.cinema} kind="link" icon="open-in-new" label="Booking page" onPress={() => void openLink(option.link ?? '').catch(() => toast('Could not open that page'))} />}
            {option.mine && plan.status !== 'booked' && <Button about={option.cinema} kind="link" label="Edit" onPress={() => setAsking({ kind: 'edit', option })} />}
            {(option.mine || plan.canLead) && option.id !== chosen?.id && plan.options.length > 1 && <Button about={option.cinema} kind="link" label="Remove" onPress={() => setAsking({ kind: 'remove', option })} />}
            {!option.mine && option.addedBy && <ReportButton label={`Report the show at ${option.cinema}`} target={{ kind: 'plan_option', id: option.id }} person={option.addedBy} />}
          </View>
        )}
      </View>
    );
  };

  return (
    <>
      <TitleRow title={plan.title} />
      <Txt variant="small" tone="muted">Planned by {plan.madeBy ? (plan.madeBy.id === me ? 'you' : plan.madeBy.name) : 'a member'}</Txt>
      {chosen && (
        <>
          <Txt variant="heading">{plan.over ? 'The show' : 'The chosen show'}</Txt>
          {card(chosen)}
          <Answers plan={plan} me={me} busy={busy} onAnswer={(going) => quick(actions.answer(plan, going))} />
          {plan.status === 'booked' ? (
            <View style={styles.card}>
              <Txt variant="label" tone="success">Booked by {plan.bookedBy ? (plan.bookedBy.id === me ? 'you' : plan.bookedBy.name) : 'a member'}</Txt>
              {!plan.over && (plan.canLead || plan.bookedBy?.id === me) && <Button kind="link" label="Not booked after all" disabled={busy} onPress={() => quick(actions.book(plan, false))} />}
            </View>
          ) : plan.status === 'chosen' && !plan.over && <Button icon="ticket-confirmation-outline" label="I booked the tickets" disabled={busy} onPress={() => quick(actions.book(plan, true))} />}
          {plan.over && plan.status !== 'cancelled' && <AfterShow plan={plan} me={me} />}
        </>
      )}
      {others.length > 0 && !(chosen && plan.over) && (
        <>
          <Txt variant="heading">{chosen ? 'Other shows' : 'Pick what works for you'}</Txt>
          {others.length > 1 && <ChipRow<SortBy> wrap label="Sort by" value={sort} onChange={setSort} options={[{ value: 'price', label: 'Lowest price' }, { value: 'time', label: 'Earliest' }]} />}
          {others.map(card)}
        </>
      )}
      {open && plan.options.length < 10 && <Button kind="outline" icon="plus" label="Found a better price? Add a show" onPress={() => setAsking({ kind: 'add' })} />}
      {!plan.over && <Txt variant="small" tone="muted">Prices are typed in by members and can change. Check before you pay. Kya Dekhu does not handle money.</Txt>}
      {plan.canLead && !plan.over && (
        <View>
          {plan.status === 'chosen' && <Button kind="link" label="Choose again" onPress={() => setAsking({ kind: 'reopen' })} />}
          <Button kind="link" label="Cancel this movie night" onPress={() => setAsking({ kind: 'cancel' })} />
        </View>
      )}

      {asking?.kind === 'add' && <ShowSheet title="Add a show" subtitle={plan.title.name} action="Add show" onClose={close} onSave={(input) => actions.addOption(plan, input)} />}
      {asking?.kind === 'edit' && <ShowSheet title="Edit show" subtitle={plan.title.name} action="Save" old={asking.option} onClose={close} onSave={(input) => actions.editOption(asking.option, input)} />}
      {asking?.kind === 'remove' && <ConfirmSheet title="Remove this show?" action="Remove" onClose={close} onConfirm={() => actions.removeOption(asking.option)}>{`${asking.option.cinema}, ${showWhen(asking.option.startsAt)}. Its votes go too.`}</ConfirmSheet>}
      {asking?.kind === 'choose' && <ConfirmSheet title="Choose this show?" action="Choose it" onClose={close} onConfirm={() => actions.choose(plan, asking.option)}>{`${asking.option.cinema}, ${showWhen(asking.option.startsAt)}. Everyone is asked whether they are going.`}</ConfirmSheet>}
      {asking?.kind === 'reopen' && <ConfirmSheet title="Choose again?" action="Choose again" onClose={close} onConfirm={() => actions.choose(plan, null)}>Everyone can vote and add shows again. The answers so far are cleared.</ConfirmSheet>}
      {asking?.kind === 'cancel' && <ConfirmSheet title="Cancel this movie night?" action="Cancel it" onClose={close} onConfirm={async () => { await actions.cancel(plan); toast('Movie night cancelled'); }}>{`The group is told.${plan.status === 'booked' ? ' Tickets are not cancelled or refunded. Do that on the booking site.' : ''}`}</ConfirmSheet>}
    </>
  );
}

function Answers({ plan, me, busy, onAnswer }: { plan: Plan; me?: string; busy: boolean; onAnswer: (going: boolean) => void }) {
  const mine = plan.answers.find((a) => a.person.id === me)?.going;
  const going = plan.answers.filter((a) => a.going).map((a) => a.person);
  const not = plan.answers.filter((a) => !a.going).map((a) => a.person);
  return (
    <View style={styles.card}>
      {!plan.over && (
        <View style={styles.line} accessibilityRole="radiogroup" accessibilityLabel="Are you going?">
          <View style={{ flex: 1 }}><Button kind={mine === true ? 'primary' : 'outline'} icon={mine === true ? 'check' : undefined} label="Going" disabled={busy} onPress={() => onAnswer(true)} /></View>
          <View style={{ flex: 1 }}><Button kind={mine === false ? 'primary' : 'outline'} icon={mine === false ? 'check' : undefined} label="Can’t go" disabled={busy} onPress={() => onAnswer(false)} /></View>
        </View>
      )}
      {going.length > 0 ? <View style={styles.line}><Faces people={going.slice(0, 5)} total={going.length} /><Txt variant="small" tone="success" style={{ flex: 1 }}>{plan.over ? 'Went' : 'Going'}: {names(going, me)}</Txt></View>
        : <Txt variant="small" tone="muted">Nobody has said yes yet.</Txt>}
      {not.length > 0 && <Txt variant="small" tone="muted">Can’t go: {names(not, me)}</Txt>}
    </View>
  );
}

function AfterShow({ plan, me }: { plan: Plan; me?: string }) {
  const { item } = useLibraryItem(plan.title.id);
  const open = useSheet();
  if (item?.verdict || !plan.answers.some((a) => a.person.id === me && a.going)) return null;
  return <Button icon="check-circle-outline" label="How was it? Give your verdict" onPress={() => open({ kind: 'watch', title: plan.title })} />;
}

const styles = StyleSheet.create({
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm },
  best: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.success },
});
