import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';

const CORRECTION = /\[[^\]]*정정[^\]]*\]/;

/**
 * 공급기관이 원공고와 연결하지 않은 정정공고를 알아보는 값.
 * 정정 표시를 뗀 제목, 공급기관, 공고일이 같으면 같은 공고다.
 */
export const announcementKey = ({ title, supplier, announceDate }: MyhomeCatalogItem) =>
  [supplier, announceDate, title.replace(CORRECTION, '').replace(/\s/g, '')].join('|');

/** 정정공고를 원공고보다, 나중 번호를 먼저 번호보다 앞에 둔다. */
export function latestCorrectionFirst(a: MyhomeCatalogItem, b: MyhomeCatalogItem) {
  const corrected = (item: MyhomeCatalogItem) => Number(CORRECTION.test(item.title));
  return corrected(b) - corrected(a) || b.slug.localeCompare(a.slug);
}
