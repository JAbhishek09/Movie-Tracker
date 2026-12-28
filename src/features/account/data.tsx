import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { Field } from '@/components/field';
import { Txt } from '@/components/text';
import { logOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { currentPasswordMessage } from '@/lib/errors';
import { saveFile } from '@/lib/save-file';
import { useAction } from '@/lib/use-action';

import { confirmPassword, deleteAccount, loadMyData, useHasPassword } from './api';
import { toCsv } from './export';

const NO_PASSWORD = 'You log in with Google. If this does not work, log out, log in again, and come straight back here.';

function useProof() {
  const email = useSession().session?.user.email ?? '';
  const hasPassword = useHasPassword();
  const [password, setPassword] = useState('');
  return {
    ready: !hasPassword || password !== '',
    prove: async () => { if (hasPassword) await confirmPassword(email, password); },
    clear: () => setPassword(''),
    field: hasPassword
      ? <Field label="Your password" icon="lock-outline" password autoCapitalize="none" autoComplete="current-password" value={password} onChangeText={setPassword} />
      : <Txt variant="small" tone="muted">{NO_PASSWORD}</Txt>,
  };
}

type Format = 'json' | 'csv';
export function DownloadForm() {
  const [format, setFormat] = useState<Format>('csv');
  const [done, setDone] = useState(false);
  const proof = useProof();
  const { busy, error, run } = useAction(currentPasswordMessage);
  const download = () => void run(async () => {
    setDone(false);
    await proof.prove();
    const data = await loadMyData();
    const name = `kya-dekhu-${data.exportedAt.slice(0, 10)}.${format}`;
    if (format === 'csv') await saveFile(name, toCsv(data), 'text/csv');
    else await saveFile(name, JSON.stringify(data, null, 2), 'application/json');
    proof.clear();
    setDone(true);
  });
  return (
    <>
      <ChipRow<Format> wrap label="File type" value={format} onChange={setFormat} options={[{ value: 'csv', label: 'Spreadsheet (CSV)' }, { value: 'json', label: 'JSON' }]} />
      <Txt variant="small" tone="muted">{format === 'csv' ? 'Opens in Excel and Google Sheets.' : 'For developers and other apps.'}</Txt>
      {proof.field}
      {error && <Txt variant="small" tone="accentText">{error}</Txt>}
      {done && <Txt variant="small" tone="success" accessibilityLiveRegion="polite">Your file is ready.</Txt>}
      <Button icon="download-outline" label="Download" busy={busy} disabled={!proof.ready} onPress={download} />
    </>
  );
}

export function DeleteForm() {
  const [typed, setTyped] = useState('');
  const proof = useProof();
  const { busy, error, run } = useAction(currentPasswordMessage);
  const remove = () => void run(async () => {
    await proof.prove();
    await deleteAccount();
    // Opens a page that needs no login, before the login ends.
    router.replace('/delete-account?done=1');
    await logOut();
  });
  return (
    <>
      {proof.field}
      <Field label="Type DELETE to confirm" autoCapitalize="characters" autoCorrect={false} autoComplete="off" value={typed} onChangeText={setTyped} />
      {error && <Txt variant="small" tone="accentText">{error}</Txt>}
      <Button icon="delete-outline" label="Delete my account forever" busy={busy} disabled={!proof.ready || typed.trim().toUpperCase() !== 'DELETE'} onPress={remove} />
    </>
  );
}
