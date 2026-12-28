import { LegalPage } from '@/features/legal/page';
import { privacy } from '@/features/legal/text';

export default function Privacy() {
  return <LegalPage title="Privacy Policy" parts={privacy} />;
}
