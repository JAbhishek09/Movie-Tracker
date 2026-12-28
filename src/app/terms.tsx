import { LegalPage } from '@/features/legal/page';
import { terms } from '@/features/legal/text';

export default function Terms() {
  return <LegalPage title="Terms of Use" parts={terms} />;
}
