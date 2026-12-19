import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Vercel에서 요청 사이에 남지 않는 기본 메모리 캐시를 대신한다 (docs/state-management.md)
  cacheHandlers: { default: require.resolve('./cache-handlers/memory.mjs') },
  // useMemo/useCallback 대신 컴파일러가 메모이제이션한다 (docs/conventions.md)
  reactCompiler: true,
  partialPrefetching: true,
  experimental: {
    // 동적 페이지도 한 번 받은 화면을 60초 동안 다시 쓴다. 탭을 오갈 때 서버에 다시 요청하지 않는다.
    // 서버 액션의 revalidatePath는 이 캐시도 함께 비운다.
    staleTimes: { dynamic: 60 },
  },
  // 대기 목록 주소가 실행 중에 읽는 Muse 작업 지시문
  outputFileTracingIncludes: {
    '/api/housing/muse/queue': ['./entities/housing-notices/data/muse-task.md'],
    '/api/housing/muse/daily': ['./entities/housing-notices/data/muse-daily.md'],
  },
  async headers() {
    // 서비스 워커를 고치면 다음 방문부터 바로 새 파일을 쓰게 한다.
    return [
      {
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }],
      },
    ];
  },
  // 지도는 주택 공고 탭에서 공통 내비게이션으로 옮겼다. 예전 주소와 공유된 링크는 쿼리째 넘긴다.
  async redirects() {
    return [{ source: '/housing/map', destination: '/map', permanent: true }];
  },
  logging: {
    // 개발 서버가 서버 액션 인자(문의 이메일·내용 등)를 로그에 찍지 않게 한다.
    serverFunctions: false,
    incomingRequests: {
      ignore: [
        /\/auth\/callback(?:[/?]|$)/,
        /\/my-page\/withdrawal\/verify\/callback(?:[/?]|$)/,
        // 구독 주소의 토큰이 로그에 남지 않게 한다.
        /\/api\/calendar\//,
      ],
    },
  },
};

export default nextConfig;
