import { useState } from 'react';

/** Runs one async action at a time and keeps its error message. */
export function useAction(toMessage: (error: unknown) => string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError(toMessage(problem));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}
