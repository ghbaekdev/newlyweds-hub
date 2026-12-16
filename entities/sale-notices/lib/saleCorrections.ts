import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';
import { MyhomePdfStatus } from '../../housing-notices/model/myhomeCatalog.ts';
import { MyhomeKind } from '../../housing-notices/model/types.ts';

const CORRECTION = /\[[^\]]*정정[^\]]*\]/g;

/**
 * 공급기관이 원공고와 연결하지 않은 정정공고를 알아보는 값.
 * 정정 표시를 뗀 제목, 공급기관, 공고일이 같으면 같은 공고다.
 */
export const announcementKey = ({ title, supplier, announceDate }: MyhomeCatalogItem) =>
  [supplier, announceDate, title.replace(CORRECTION, '').replace(/\s/g, '')].join('|');

const corrections = ({ title }: MyhomeCatalogItem) => title.match(CORRECTION)?.length ?? 0;

/** 정정 표시가 많은 공고를 앞에, 같으면 나중 번호를 먼저 번호보다 앞에 둔다. */
export function latestCorrectionFirst(a: MyhomeCatalogItem, b: MyhomeCatalogItem) {
  return corrections(b) - corrections(a) || b.slug.localeCompare(a.slug);
}

/**
 * 목록에 보이는 카탈로그 분양 공고(`announcementKey` → 공고).
 * 원공고와 정정공고가 따로 남아 있으면 마지막 정정공고만 남긴다.
 */
export function latestCatalogSales(catalog: MyhomeCatalogItem[]): Map<string, MyhomeCatalogItem> {
  const latest = new Map<string, MyhomeCatalogItem>();
  for (const notice of catalog) {
    if (
      notice.kind !== MyhomeKind.SALE ||
      notice.duplicateOf ||
      notice.pdfStatus === MyhomePdfStatus.CANCELLED
    )
      continue;
    const key = announcementKey(notice);
    const other = latest.get(key);
    if (!other || latestCorrectionFirst(notice, other) < 0) latest.set(key, notice);
  }
  return latest;
}
