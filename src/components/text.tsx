import { Text, type TextProps } from 'react-native';

import { colors, type } from '@/theme';

type Tone = 'text' | 'muted' | 'accentText' | 'success';
type Props = TextProps & { variant?: keyof typeof type; tone?: Tone; center?: boolean };

export function Txt({ variant = 'body', tone = 'text', center, style, ...rest }: Props) {
  const heading = variant === 'hero' || variant === 'title' || variant === 'heading';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      maxFontSizeMultiplier={heading ? 1.4 : 1.8}
      {...rest}
      style={[type[variant], { color: colors[tone] }, center && { textAlign: 'center' }, style]}
    />
  );
}
