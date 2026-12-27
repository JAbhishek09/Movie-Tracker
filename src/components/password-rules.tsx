import { StyleSheet, View } from 'react-native';

import { passwordRules } from '@/features/auth/validation';
import { colors, space } from '@/theme';

import { Icon } from './icon';
import { Txt } from './text';

export function PasswordRules({ value }: { value: string }) {
  return (
    <View style={{ gap: 6 }}>
      {passwordRules.map((rule) => {
        const met = rule.test(value);
        return (
          <View key={rule.label} accessible accessibilityLabel={`${rule.label}, ${met ? 'done' : 'not yet'}`} style={styles.row}>
            <Icon name={met ? 'check-circle' : 'circle-outline'} size={16} color={met ? colors.success : colors.muted} />
            <Txt variant="small" tone={met ? 'text' : 'muted'}>{rule.label}</Txt>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: space.sm } });
