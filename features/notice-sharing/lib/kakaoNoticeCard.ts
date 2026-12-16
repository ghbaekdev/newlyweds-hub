import type { KakaoFeed } from '@/shared/lib/kakao/loadKakaoShare';

type Input = {
  title: string;
  /** 화면에 보이는 신청 기간. 모르면 비운다. */
  period?: string | null;
  url: string;
  imageUrl: string;
};

/** 카카오톡으로 보내는 공고 카드 */
export function kakaoNoticeCard({ title, period, url, imageUrl }: Input): KakaoFeed {
  const link = { mobileWebUrl: url, webUrl: url };
  return {
    objectType: 'feed',
    content: {
      title,
      ...(period && { description: `신청 기간 ${period}` }),
      imageUrl,
      link,
    },
    buttons: [{ title: '공고 보기', link }],
  };
}
