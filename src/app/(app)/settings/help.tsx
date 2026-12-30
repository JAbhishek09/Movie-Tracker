import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { Field } from '@/components/field';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { type FeedbackKind, sendFeedback } from '@/features/safety/api';
import { CONTACT_EMAIL } from '@/lib/app';
import { problemOf, problemText } from '@/lib/errors';
import { useToast } from '@/lib/toast';
import { useAction } from '@/lib/use-action';
import { space } from '@/theme';

const questions = [
  ['Who can see what I watch?', 'Nobody, unless you share it. Friends see verdicts and lists you set to “Friends”. A group sees whether you watched the titles in that group.'],
  ['How do I add a friend?', 'Open Friends and search for their username, or share your own link. They have to accept.'],
  ['Someone is bothering me. What can I do?', 'Open the menu on their page to block or report them. They are not told.'],
  ['Why can’t I post this?', 'Slurs and sexual abuse are not allowed in anything other people can see. Change the text and try again.'],
  ['How do I get the app on an iPhone?', 'Open the website in Safari, tap Share, then “Add to Home Screen”.'],
  ['How are suggestions chosen?', 'From titles you marked as Favorite, Must Watch or Worth It. We look for the same directors, creators and actors, then similar titles. Only you see your suggestions, and anything you have watched is left out.'],
  ['Where does the movie information come from?', 'From TMDB. Where to watch comes from JustWatch. If something is wrong there, it will be wrong here too.'],
] as const;

export default function Help() {
  const [kind, setKind] = useState<FeedbackKind>('problem');
  const [body, setBody] = useState('');
  const toast = useToast();
  const { busy, error, run } = useAction((problem) => problemText[problemOf(problem)].body);
  const send = () => void run(async () => {
    await sendFeedback(kind, body, `${Constants.expoConfig?.version ?? ''} ${Platform.OS}`);
    setBody('');
    toast('Thank you. We read every message');
  });
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Help and feedback" />}>
      {questions.map(([question, answer]) => (
        <View key={question} style={{ gap: 4 }}>
          <Txt variant="heading">{question}</Txt>
          <Txt tone="muted">{answer}</Txt>
        </View>
      ))}
      <View style={{ gap: space.md, paddingTop: space.md }}>
        <Txt variant="title">Tell us something</Txt>
        <ChipRow<FeedbackKind> wrap label="About" value={kind} onChange={setKind} options={[{ value: 'problem', label: 'A problem' }, { value: 'idea', label: 'An idea' }, { value: 'other', label: 'Something else' }]} />
        <Field label="Your message" multiline maxLength={1000} value={body} onChangeText={setBody} hint={<Txt variant="small" tone="muted">{body.length} of 1,000</Txt>} />
        {error && <Txt variant="small" tone="accentText">{error}</Txt>}
        <Button icon="send" label="Send" busy={busy} disabled={!body.trim()} onPress={send} />
      </View>
      <Txt tone="muted">If you need a reply, write to {CONTACT_EMAIL}.</Txt>
      <Button kind="outline" icon="email-outline" label="Write an email" onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAIL}`)} />
    </Screen>
  );
}
