/** 공고 데이터 캐시 태그. 적재·게시 뒤 `/api/revalidate`나 게시 경로에서 비운다. */
export const HousingCacheTag = {
  CATALOG: 'housing-catalog',
  DETAILS: 'housing-details',
} as const;
