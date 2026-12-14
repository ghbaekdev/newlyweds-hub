import { currentHousingDetail } from '../../housing-notices/lib/currentHousingDetail.ts';
import { housingApplicationStatus } from '../../housing-notices/lib/housingApplicationPeriod.ts';
import { indexHousingRecruitments } from '../../housing-notices/lib/indexHousingRecruitments.ts';
import type { HousingFacts } from '../../housing-notices/model/housingDetail';
import type { MyhomeCatalog } from '../../housing-notices/model/myhomeCatalog';
import { MyhomePdfStatus } from '../../housing-notices/model/myhomeCatalog.ts';
import type { SavedNoticeRow } from '../model/savedNoticeRow';
import { SavedNoticeCorrection, SavedNoticeStatus } from '../model/savedNoticeRow.ts';
import type { SavedHousingNotice } from '../model/types';
import { savedNoticeChanged } from './savedNoticeChanged.ts';

type DetailRow = { notice_slug: string; document_version: string; facts: HousingFacts };

/**
 * 저장한 공고를 지금 카탈로그와 맞춰 한 줄씩 만든다.
 * 같은 모집으로 합쳐진 공고(정정·중복)는 한 줄로 묶고, 공식 링크와 원문 변경은 묶은 기록 모두에서 찾는다.
 */
export function toSavedNoticeRows(
  savedNotices: SavedHousingNotice[],
  catalog: Pick<MyhomeCatalog, 'notices' | 'verificationUnavailable'> | null | undefined,
  details: DetailRow[],
  now: number,
): SavedNoticeRow[] {
  const recruitments = indexHousingRecruitments(catalog?.notices ?? []);
  const groups = new Map<string, SavedHousingNotice[]>();
  for (const notice of savedNotices) {
    const current = recruitments.get(notice.notice_slug);
    const key = current?.recruitmentId ?? current?.slug ?? notice.notice_slug;
    const group = groups.get(key) ?? [];
    group.push(notice);
    groups.set(key, group);
  }
  const rows = new Map(details.map((row) => [row.notice_slug, row]));
  return [...groups.values()].map(([notice, ...aliases]) => {
    const current = recruitments.get(notice.notice_slug);
    const verified = catalog?.verificationUnavailable ? undefined : current;
    const correcting = current?.pdfStatus === MyhomePdfStatus.CORRECTION_PENDING;
    const facts = verified && currentHousingDetail(verified, rows.get(verified.slug))?.facts;
    return {
      ...notice,
      official_url:
        current?.resolvedOfficialUrl ??
        current?.officialUrl ??
        [notice, ...aliases].find((item) => item.official_url)?.official_url,
      notice_slug: current?.slug ?? notice.notice_slug,
      title: current?.title ?? notice.title,
      location: current?.regions.join(', ') || notice.location,
      status:
        current?.pdfStatus === MyhomePdfStatus.CANCELLED
          ? SavedNoticeStatus.CANCELLED
          : verified && !correcting
            ? housingApplicationStatus(verified, facts, now)
            : SavedNoticeStatus.NEEDS_CHECK,
      correction: correcting
        ? SavedNoticeCorrection.PENDING
        : verified?.documentRevision
          ? SavedNoticeCorrection.CORRECTED
          : undefined,
      changed: [notice, ...aliases].some(({ official_snapshot }) =>
        savedNoticeChanged(official_snapshot, verified),
      ),
      detailHref: current ? `/housing/${current.slug}` : undefined,
    };
  });
}
