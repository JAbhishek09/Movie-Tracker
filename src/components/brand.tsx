import { View } from 'react-native';

import { Txt } from './text';

/** The name is the question the app answers. */
export function Brand({ large }: { large?: boolean }) {
  const size = large ? 96 : 30;
  const text = { fontSize: size, lineHeight: size * (large ? 0.94 : 1.1) };
  return (
    <View accessible accessibilityLabel="Kya Dekhu">
      <Txt variant="display" maxFontSizeMultiplier={1.1} style={text}>{large ? 'Kya\nDekhu' : 'Kya Dekhu'}<Txt variant="display" tone="accentText" maxFontSizeMultiplier={1.1} style={text}>?</Txt></Txt>
    </View>
  );
}
