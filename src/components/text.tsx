import { createContext, use } from 'react';
import { Text, type TextProps } from 'react-native';

import { colors, type } from '@/theme';

type Tone = 'text' | 'muted' | 'accentText' | 'success' | 'ink';
type Props = TextProps & { variant?: keyof typeof type; tone?: Tone; center?: boolean };

const InsideText = createContext(false);

export function Txt({ variant = 'body', tone = 'text', center, style, ...rest }: Props) {
  // A coloured word inside a heading is part of that heading, not a second one.
  const nested = use(InsideText);
  const heading = variant === 'hero' || variant === 'display' || variant === 'title' || variant === 'heading';
  return (
    <InsideText value={true}>
      <Text
        accessibilityRole={heading && !nested ? 'header' : undefined}
        maxFontSizeMultiplier={heading ? 1.4 : 1.8}
        {...rest}
        style={[type[variant], { color: colors[tone] }, center && { textAlign: 'center' }, style]}
      />
    </InsideText>
  );
}
