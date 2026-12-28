import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { Field } from '@/components/field';
import { Icon } from '@/components/icon';
import { goBack, Header, Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { JustWatchCredit, ServiceLogo } from '@/components/where-to-watch';
import { countries, useMyServices, useSaveServices, useServices } from '@/features/services/api';
import { problemOf, problemText } from '@/lib/errors';
import { useToast } from '@/lib/toast';
import { useAction } from '@/lib/use-action';
import { colors, radius, space } from '@/theme';

export default function Services() {
  const saved = useMyServices();
  return saved.data ? <Picker saved={saved.data} /> : (
    <Screen layout="text" header={<Header onBack={goBack} title="My services" />}>
      {saved.isPending ? <Loading /> : <ErrorState error={saved.error} onRetry={() => void saved.refetch()} />}
    </Screen>
  );
}

function Picker({ saved }: { saved: { country: string; services: Record<string, number[]> } }) {
  const [country, setCountry] = useState(saved.country);
  const [picked, setPicked] = useState(saved.services);
  const [search, setSearch] = useState('');
  const all = useServices(country);
  const save = useSaveServices();
  const toast = useToast();
  const { busy, error, run } = useAction((problem) => problemText[problemOf(problem)].body);
  const mine = picked[country] ?? [];
  const shown = (all.data ?? []).filter((s) => s.name.toLowerCase().includes(search.trim().toLowerCase()));
  const toggle = (id: number) => setPicked({ ...picked, [country]: mine.includes(id) ? mine.filter((s) => s !== id) : [...mine, id] });

  return (
    <Screen layout="text" header={<Header onBack={goBack} title="My services" subtitle="What you already pay for or use" />}
      footer={
        <>
          {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
          <Button label={mine.length > 0 ? `Save (${mine.length})` : 'Save'} busy={busy}
            onPress={() => void run(async () => { await save(country, mine); toast('Services saved'); goBack(); })} />
        </>
      }>
      <Txt tone="muted">We use this to show what you can watch without paying more. Only you can see it.</Txt>
      <View style={styles.bleed}><ChipRow label="Country" options={countries} value={country} onChange={(c) => { setCountry(c); setSearch(''); }} /></View>
      <Field label="Search services" hideLabel icon="magnify" placeholder="Search services" autoCorrect={false} value={search} onChangeText={setSearch} onClear={() => setSearch('')} />
      {all.isPending ? <Loading /> : all.isError ? <ErrorState error={all.error} onRetry={() => void all.refetch()} />
        : shown.length === 0 ? <Txt tone="muted">No service has that name.</Txt> : (
          <View style={styles.grid}>
            {shown.map((service) => {
              const on = mine.includes(service.id);
              return (
                <Pressable key={service.id} accessibilityRole="checkbox" accessibilityLabel={service.name} aria-checked={on}
                  onPress={() => toggle(service.id)} style={[styles.service, on && styles.on]}>
                  <ServiceLogo service={service} size={36} />
                  <Txt variant="label" style={{ flex: 1 }} numberOfLines={2}>{service.name}</Txt>
                  <Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} color={on ? colors.accentText : colors.muted} />
                </Pressable>
              );
            })}
          </View>
        )}
      <JustWatchCredit />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -space.lg },
  grid: { gap: space.sm },
  service: {
    minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  on: { borderColor: colors.accent, backgroundColor: colors.accentDim },
});
