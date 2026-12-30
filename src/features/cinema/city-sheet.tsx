import { useState } from 'react';
import { View } from 'react-native';

import { Field } from '@/components/field';
import { ChoiceRow } from '@/components/rows';
import { Sheet } from '@/components/sheet';
import { Txt } from '@/components/text';
import { useSession } from '@/features/auth/session';
import { problemOf, problemText } from '@/lib/errors';
import { useAction } from '@/lib/use-action';

import { saveCity, useCity } from './api';
import { cities, OTHER } from './cities';

export function CitySheet({ onClose, onSaved }: { onClose: () => void; onSaved?: (city: string) => void }) {
  const userId = useSession().session?.user.id ?? '';
  const current = useCity().data;
  const [search, setSearch] = useState('');
  const { busy, error, run } = useAction((problem) => problemText[problemOf(problem)].body);
  const pick = (city: string) => void run(async () => { await saveCity(userId, city); onClose(); onSaved?.(city); });
  const shown = cities.filter((c) => c.label.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <Sheet title="Your city" subtitle="So booking opens the right cinemas. Only you can see it." onClose={onClose}
      footer={error && <Txt variant="small" tone="accentText" center>{error}</Txt>}>
      <Field label="Search cities" hideLabel icon="magnify" placeholder="Search cities" autoCorrect={false} value={search} onChangeText={setSearch} onClear={() => setSearch('')} />
      <View accessibilityRole="radiogroup" accessibilityLabel="City">
        {shown.map((c) => <ChoiceRow key={c.value} role="radio" label={c.label} on={c.value === current} disabled={busy} onPress={() => pick(c.value)} />)}
        <ChoiceRow role="radio" label="Another city" detail="You choose the city on the booking site." on={current === OTHER} disabled={busy} onPress={() => pick(OTHER)} />
      </View>
    </Sheet>
  );
}
