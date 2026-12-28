import { createContext, type ReactNode, use, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/text';
import { colors, radius, space } from '@/theme';

import { useLayout } from './use-layout';

type Toast = { id: number; text: string; undo?: () => void };
type Show = (text: string, undo?: () => void) => void;

const ToastContext = createContext<Show>(() => undefined);
export const useToast = () => use(ToastContext);

const SHORT = 3000;
// Long enough to read, decide and reach the button.
const WITH_UNDO = 7000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? WITH_UNDO : SHORT);
    return () => clearTimeout(timer);
  }, [toast]);

  const show: Show = (text, undo) => setToast((old) => ({ id: (old?.id ?? 0) + 1, text, undo }));

  return (
    <ToastContext value={show}>
      {children}
      {toast && (
        <View pointerEvents="box-none" style={[styles.place, { bottom: insets.bottom + (wide ? space.xl : 76) }]}>
          <View style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Txt style={{ flexShrink: 1 }}>{toast.text}</Txt>
            {toast.undo && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Undo"
                style={styles.undo}
                onPress={() => {
                  toast.undo?.();
                  setToast(null);
                }}>
                <Txt variant="label" tone="accentText">Undo</Txt>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </ToastContext>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: space.md, right: space.md, alignItems: 'center' },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, maxWidth: 480, minHeight: 50, paddingLeft: space.lg, paddingRight: space.md,
    paddingVertical: 4, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.raised,
  },
  undo: { minHeight: 44, minWidth: 56, alignItems: 'center', justifyContent: 'center' },
});
