import { View } from 'react-native';

import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { space } from '@/theme';

import { type Part, UPDATED } from './text';

export function Bullets({ items }: { items: string[] }) {
  return (
    <View style={{ gap: space.sm }}>
      {items.map((item) => (
        <View key={item} style={{ flexDirection: 'row', gap: space.sm }}>
          <Txt tone="accentText" aria-hidden>•</Txt>
          <Txt style={{ flex: 1 }}>{item}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Opens without logging in, because app stores and new people need to read it. */
export function LegalPage({ title, parts }: { title: string; parts: Part[] }) {
  return (
    <Screen layout="text" header={<Header onBack={goBack} title={title} />}>
      <Txt variant="small" tone="muted">Last changed {UPDATED}</Txt>
      {parts.map((part) => (
        <View key={part.heading} style={{ gap: space.sm }}>
          <Txt variant="heading">{part.heading}</Txt>
          {part.text?.map((text) => <Txt key={text}>{text}</Txt>)}
          {part.bullets && <Bullets items={part.bullets} />}
        </View>
      ))}
    </Screen>
  );
}
