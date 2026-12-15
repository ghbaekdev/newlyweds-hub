import InquiryView from '@/views/inquiries/ui/InquiryView';

import { pageMetadata } from '../_lib/seo';

export const metadata = pageMetadata(
  '/contact',
  '문의하기',
  '내집알림에 공고 정보 오류, 이용 중 불편한 점, 제안을 보내 주세요.',
);

export default function Page() {
  return <InquiryView />;
}
