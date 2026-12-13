#!/usr/bin/env node
// Supabase에 게시한 뒤 운영 화면의 캐시를 비운다.
//   node --env-file=.env.local scripts/revalidate-cache.mjs housing-catalog housing-details
// 필요 env: SITE_URL, CACHE_REVALIDATE_TOKEN. 없으면 건너뛰고, 캐시는 cacheLife 만료로 갱신된다.

export async function revalidateCache(tags) {
  const site = process.env.SITE_URL;
  const token = process.env.CACHE_REVALIDATE_TOKEN;
  if (!site || !token) {
    console.log('SITE_URL 또는 CACHE_REVALIDATE_TOKEN이 없어 캐시를 비우지 않았어요.');
    return;
  }
  const response = await fetch(new URL('/api/revalidate', site), {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ tags }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`캐시 비우기 실패 (${response.status}): ${body}`);
  console.log(`캐시를 비웠어요: ${tags.join(', ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const tags = process.argv.slice(2);
  if (tags.length === 0) {
    console.error('비울 캐시 태그를 적어 주세요.');
    process.exit(1);
  }
  await revalidateCache(tags);
}
