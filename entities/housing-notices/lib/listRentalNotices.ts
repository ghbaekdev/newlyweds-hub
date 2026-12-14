import type { HousingFacts } from '../model/housingDetail';
import type { HousingNoticeSummary } from '../model/housingNotice';
import type { MyhomeCatalogItem } from '../model/myhomeCatalog';
import { currentHousingDetail } from './currentHousingDetail.ts';
import { isRentalListTarget } from './isRentalListTarget.ts';
import { toHousingNoticeSummary } from './toHousingNoticeSummary.ts';

type DetailRow = { notice_slug: string; document_version: string; facts: HousingFacts };

/** 임대 목록에 보여줄 공고와, 지금 원문으로 정리한 상세, 목록용 요약 */
export function listRentalNotices(
  notices: MyhomeCatalogItem[],
  details: DetailRow[],
  now: number,
): { notice: MyhomeCatalogItem; facts: HousingFacts | undefined; summary: HousingNoticeSummary }[] {
  const rows = new Map(details.map((row) => [row.notice_slug, row]));
  return notices.flatMap((notice) => {
    const facts = currentHousingDetail(notice, rows.get(notice.slug))?.facts;
    return isRentalListTarget(notice, facts, now)
      ? [{ notice, facts, summary: toHousingNoticeSummary(notice, facts, now) }]
      : [];
  });
}
