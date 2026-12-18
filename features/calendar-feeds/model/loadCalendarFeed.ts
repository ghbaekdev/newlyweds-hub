import 'server-only';

import { getCalendarFeedSaved } from '@/entities/calendar-feeds/api/getCalendarFeedSaved';
import { getHousingDetails } from '@/entities/housing-notices/api/getHousingDetails';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';

import { calendarFeed, type FeedResult } from './calendarFeed';

/** 실제 데이터로 구독 캘린더를 만든다. 캐시한 값을 쓰고, 실패는 삼키지 않고 calendarFeed가 unavailable로 바꾼다. */
export function loadCalendarFeed(token: string, now: number, origin: string): Promise<FeedResult> {
  return calendarFeed(
    token,
    { now, origin },
    {
      saved: getCalendarFeedSaved,
      catalog: () => getMyhomeCatalog(),
      facts: () => getHousingDetails(),
      snapshot: () => getSaleSnapshot(),
    },
  );
}
