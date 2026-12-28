import { type ReactNode, useState } from 'react';

import { problemOf, problemText } from '@/lib/errors';
import { useAction } from '@/lib/use-action';

import { Button } from './button';
import { Field } from './field';
import { Sheet } from './sheet';
import { Txt } from './text';

type Props = {
  title: string; children: ReactNode; action: string; onConfirm: (typed: string) => Promise<unknown>; onClose: () => void;
  /** Has to be typed before the button works. For things that cannot be undone. */
  mustType?: string;
};

/** Asks before something that is hard to take back. Stays open when it fails. */
export function ConfirmSheet({ title, children, action, onConfirm, onClose, mustType }: Props) {
  const [typed, setTyped] = useState('');
  const { busy, error, run } = useAction((problem) => problemText[problemOf(problem)].body);
  const ready = !mustType || typed.trim().toLowerCase() === mustType.toLowerCase();
  return (
    <Sheet title={title} onClose={onClose} footer={
      <>
        {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
        <Button label={action} busy={busy} disabled={!ready} onPress={() => void run(async () => { await onConfirm(typed); onClose(); })} />
        <Button kind="link" label="Cancel" disabled={busy} onPress={onClose} />
      </>
    }>
      <Txt tone="muted">{children}</Txt>
      {mustType && <Field label={`Type “${mustType}” to confirm`} autoCorrect={false} value={typed} onChangeText={setTyped} />}
    </Sheet>
  );
}
