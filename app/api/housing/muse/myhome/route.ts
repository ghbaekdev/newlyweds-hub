import { myhomeSourceUrl } from '@/entities/housing-notices/lib/myhomeSourceUrl';

import { museResponse, rejectMuseRequest } from '../_lib/museRequest';

/** 해외 서버에서 열리지 않는 마이홈 공고 화면과 첨부를 서울 리전에서 대신 받는다. */
export async function GET(request: Request) {
  const rejected = rejectMuseRequest(request);
  if (rejected) return rejected;
  const source = myhomeSourceUrl(new URL(request.url).searchParams.get('url'));
  if (!source) return museResponse({ error: '마이홈 공고 주소만 받을 수 있어요.' }, 400);
  try {
    const response = await fetch(source, {
      headers: { 'user-agent': 'Mozilla/5.0' },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(25_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return museResponse({ error: `마이홈 HTTP ${response.status}` }, 502);
    }
    return new Response(response.body, {
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': response.headers.get('content-type') ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': 'sandbox',
      },
    });
  } catch (error) {
    console.error('마이홈 원문 받기 실패', error);
    const reason = error instanceof Error ? error.name : 'Error';
    return museResponse({ error: `마이홈이 응답하지 않아요. (${reason})` }, 502);
  }
}
