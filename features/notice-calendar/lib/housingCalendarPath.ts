import { applyhomeLinks } from '../../../entities/sale-notices/lib/applyhomeLinks.ts';
import { saleSaveKey } from '../../../entities/sale-notices/lib/saleSaveKey.ts';
import { koreanToday } from '../../../shared/lib/koreanToday.ts';
import { noticeCalendarPath } from './noticeCalendarPath.ts';
import { toCalendarNotices } from './toCalendarNotices.ts';

/** 달력에 올릴지와 날짜를 정하는 값만. 조건·관심 공고·지도 링크는 영향이 없다. */
type Input = Omit<Parameters<typeof toCalendarNotices>[0], 'household' | 'savedSlugs' | 'mapHrefs'>;

/**
 * 임대·카탈로그 분양 공고의 날짜로 여는 캘린더 주소. 달력에 없는 공고면 null.
 * 달력과 같은 `toCalendarNotices`로 판단하므로, 여는 날의 목록에 이 공고가 반드시 있다.
 */
export function housingCalendarPath(input: Input, slug: string): string | null {
  const notices = new Map(
    toCalendarNotices({ ...input, household: null, savedSlugs: [], mapHrefs: new Map() }).map(
      (notice) => [notice.key, notice],
    ),
  );
  // 청약홈 공고와 묶인 카탈로그 분양은 달력에 청약홈 공고로만 나온다.
  const linked = applyhomeLinks(input.snapshot?.notices ?? [], input.catalog).get(slug);
  const notice =
    notices.get(slug) ?? (linked === undefined ? undefined : notices.get(saleSaveKey(linked)));
  return notice ? noticeCalendarPath(notice, koreanToday(input.now)) : null;
}
