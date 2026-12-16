import UsageGuideView from '@/views/service-guides/ui/UsageGuideView';

import { pageMetadata } from '../_lib/seo';

export const metadata = pageMetadata(
  '/guide',
  '이용 가이드',
  '내집알림에서 임대·분양 공고를 찾고, 내 조건을 등록해 비교하고, 지도로 보고, 알림을 받는 방법을 안내합니다.',
);

export default function Page() {
  return <UsageGuideView />;
}
