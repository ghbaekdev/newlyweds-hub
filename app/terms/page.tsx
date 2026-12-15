import TermsView from '@/views/legal-documents/ui/TermsView';

import { pageMetadata } from '../_lib/seo';

export const metadata = pageMetadata(
  '/terms',
  '이용약관',
  '내집알림 서비스 이용 조건과 운영자·이용자의 권리와 의무를 안내합니다.',
);

export default function Page() {
  return <TermsView />;
}
