import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  // useMemo/useCallback 대신 컴파일러가 메모이제이션한다 (docs/conventions.md)
  reactCompiler: true,
  partialPrefetching: true,
  // 대기 목록 주소가 실행 중에 읽는 Muse 작업 지시문
  outputFileTracingIncludes: {
    '/api/housing/muse/queue': ['./entities/housing-notices/data/muse-task.md'],
  },
  logging: {
    incomingRequests: {
      ignore: [/\/auth\/callback(?:[/?]|$)/, /\/my-page\/withdrawal\/verify\/callback(?:[/?]|$)/],
    },
  },
};

export default nextConfig;
