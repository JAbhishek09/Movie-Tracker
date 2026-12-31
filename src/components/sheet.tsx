import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLayout } from '@/lib/use-layout';
import { colors, space } from '@/theme';

import { IconButton } from './icon';
import { Txt } from './text';

type Props = { title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; big?: boolean };

/** Slides up from the bottom on phones, and opens in the middle of wide screens. */
export function Sheet({ title, subtitle, onClose, children, footer, big }: Props) {
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  return (
    <Modal transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView style={[styles.fill, wide && styles.middle]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityLabel="Close" style={[StyleSheet.absoluteFill, styles.scrim]} onPress={onClose} />
        <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: insets.bottom + space.md }, wide && styles.dialog]}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Txt variant={big ? 'display' : 'title'} numberOfLines={2}>{title}</Txt>
              {subtitle && <Txt variant="small" tone="muted">{subtitle}</Txt>}
            </View>
            <IconButton name="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>{children}</ScrollView>
          {footer && <View style={styles.footer}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  middle: { justifyContent: 'center' },
  scrim: { backgroundColor: 'rgba(0,0,0,0.65)' },
  sheet: {
    maxHeight: '90%', width: '100%', maxWidth: 520, alignSelf: 'center', paddingTop: space.lg, backgroundColor: colors.card,
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
  },
  dialog: { borderRadius: 28 },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: space.lg, paddingRight: space.sm },
  body: { gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.xs },
});
