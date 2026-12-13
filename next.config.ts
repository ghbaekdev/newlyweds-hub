import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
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
  },
  // 지도는 주택 공고 탭에서 공통 내비게이션으로 옮겼다. 예전 주소와 공유된 링크는 쿼리째 넘긴다.
  async redirects() {
    return [{ source: '/housing/map', destination: '/map', permanent: true }];
  },
  logging: {
    incomingRequests: {
      ignore: [/\/auth\/callback(?:[/?]|$)/, /\/my-page\/withdrawal\/verify\/callback(?:[/?]|$)/],
    },
  },
};

export default nextConfig;
