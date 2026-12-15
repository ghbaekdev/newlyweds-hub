import PrivacyPolicyView from '@/views/legal-documents/ui/PrivacyPolicyView';

import { pageMetadata } from '../_lib/seo';

export const metadata = pageMetadata(
  '/privacy',
  '개인정보처리방침',
  '내집알림이 수집하는 개인정보 항목과 이용 목적, 보관 기간, 이용자의 권리를 안내합니다.',
);

export default function Page() {
  return <PrivacyPolicyView />;
}
