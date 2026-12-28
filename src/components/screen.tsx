import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PAGE, useLayout } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

import { IconButton } from './icon';
import { Txt } from './text';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

type HeaderProps = { title?: string; subtitle?: string; onBack?: () => void; right?: ReactNode; center?: ReactNode };
export function Header({ title, subtitle, onBack, right, center }: HeaderProps) {
  return (
    <View style={styles.header}>
      {onBack ? <IconButton name="arrow-left" label="Back" onPress={onBack} /> : <View style={{ width: space.sm }} />}
      <View style={styles.headerText}>
        {center}
        {title && <Txt variant="title" numberOfLines={1}>{title}</Txt>}
        {subtitle && <Txt variant="small" tone="muted">{subtitle}</Txt>}
      </View>
      {right}
    </View>
  );
}

type Props = {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  /** Set to false when the child scrolls by itself, such as a list. */
  scroll?: boolean;
  /** Tab screens leave the bottom edge to the tab bar. */
  inTabs?: boolean;
  /**
   * Only matters on wide screens. "form" is a centred card for login and onboarding,
   * "page" uses the full width, and "text" keeps lines short enough to read.
   */
  layout?: 'form' | 'page' | 'text';
};

export function Screen({ children, header, footer, scroll = true, inTabs, layout = 'form' }: Props) {
  const { wide } = useLayout();
  const card = wide && layout === 'form';
  const column = { width: '100%', maxWidth: !wide || layout === 'page' ? PAGE : layout === 'text' ? 680 : undefined, alignSelf: 'center' } as const;
  return (
    <SafeAreaView style={[styles.fill, card && styles.stage]} edges={inTabs ? ['top'] : ['top', 'bottom']}>
      {card && <LinearGradient colors={[colors.accentDim, colors.background]} style={StyleSheet.absoluteFill} pointerEvents="none" />}
      <KeyboardAvoidingView style={card ? styles.card : styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[column, wide && !card && { paddingTop: space.md }]}>{header}</View>
        {scroll ? (
          // Full width, so the mouse wheel also works beside the column.
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[styles.content, column]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={wide}>
            {children}
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>{children}</View>
        )}
        {footer && <View style={[styles.footer, column]}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  stage: { alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: {
    width: '100%', maxWidth: 520, flexGrow: 0, flexShrink: 1, flexBasis: 780, overflow: 'hidden', padding: space.sm,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background,
  },
  header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm, gap: space.xs },
  headerText: { flex: 1, justifyContent: 'center' },
  content: { flexGrow: 1, padding: space.lg, paddingTop: space.sm, gap: space.lg },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md, gap: space.sm },
});
