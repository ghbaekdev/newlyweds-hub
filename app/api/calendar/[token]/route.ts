import { loadCalendarFeed } from '@/features/calendar-feeds/model/loadCalendarFeed';

import { siteOrigin } from '../../../_lib/seo';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };

export async function GET(request: Request, ctx: RouteContext<'/api/calendar/[token]'>) {
  const { token } = await ctx.params;
  const origin = siteOrigin ?? new URL(request.url).origin;
  try {
    const result = await loadCalendarFeed(token, Date.now(), origin);
    if (result.status === 'ok') {
      return new Response(result.body, {
        headers: {
          ...HEADERS,
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': 'inline; filename="zipalim.ics"',
        },
      });
    }
    if (result.status === 'not_found') return new Response(null, { status: 404, headers: HEADERS });
  } catch {
    console.error('calendar feed failed');
  }
  return new Response(null, { status: 503, headers: { ...HEADERS, 'Retry-After': '3600' } });
}
