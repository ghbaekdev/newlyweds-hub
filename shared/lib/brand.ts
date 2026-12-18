export const brand = {
  name: '내집알림',
  slogan: '나에게 맞는 집, 놓치지 않도록.',
  description: '청년과 신혼부부를 위한 주거·생활 혜택 플랫폼',
  /** 심볼 색. 설치한 앱의 상태 표시줄에도 쓴다. */
  themeColor: '#3662E3',
  /** 링크 미리보기와 카카오톡 카드에 쓰는 공통 이미지 (1200×630) */
  shareImage: '/brand/share.png',
  /** 약관·방침·푸터에 적는 운영 주체. 개인 운영이라 실명 대신 서비스명으로 적는다. */
  operator: '내집알림 운영자',
  /** 문의와 개인정보 요청을 받는 공개 주소 */
  contactEmail: 'bgh9651@gmail.com',
  /**
   * 공식 소식 채널. 여기에 더하면 푸터·홈·서비스 소개·구조화 데이터(sameAs)에 함께 실린다.
   * invite는 홈 카드의 첫 줄이다. 첫 채널은 알림을 켠 직후에도 권한다. 심볼은 shared/ui/ChannelSymbol에 id로 넣는다.
   */
  channels: [
    {
      id: 'instagram',
      name: '인스타그램',
      handle: '@my_zipalim',
      action: '팔로우하기',
      invite: '새 공고 소식, 인스타그램에서도 받아보세요',
      url: 'https://www.instagram.com/my_zipalim/',
    },
    {
      id: 'naverBlog',
      name: '네이버 블로그',
      handle: 'blog.naver.com/myzipalim',
      action: '이웃 추가하기',
      invite: '헷갈리는 자격·소득 기준, 네이버 블로그에서 쉽게 풀어드려요',
      url: 'https://blog.naver.com/myzipalim',
    },
  ],
} as const;
