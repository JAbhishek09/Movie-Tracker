import { LegalPage } from '@/features/legal/page';
import { rules } from '@/features/legal/text';

export default function Rules() {
  return <LegalPage title="Community rules" parts={rules} />;
}
