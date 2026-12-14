import 'server-only';

/**
 * 마이홈 공고 화면·첨부를 받는다. 주소는 `myhomeSourceUrl`로 검사한 것만 넘긴다.
 * 본문은 읽지 않고 응답을 그대로 돌려준다.
 */
export async function fetchMyhomeSource(source: string): Promise<Response> {
  return fetch(source, {
    headers: { 'user-agent': 'Mozilla/5.0' },
    cache: 'no-store',
    redirect: 'manual',
    signal: AbortSignal.timeout(25_000),
  });
}
