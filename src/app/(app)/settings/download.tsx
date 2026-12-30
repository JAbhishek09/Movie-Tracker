import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { DownloadForm } from '@/features/account/data';

export default function Download() {
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Download my data" />}>
      <Txt>One file with your diary, verdicts, reviews, notes, tags, watchlist, lists, friends, recommendations, comments, groups and movie nights.</Txt>
      <Txt tone="muted">It includes your private notes, so keep it somewhere safe.</Txt>
      <DownloadForm />
    </Screen>
  );
}
