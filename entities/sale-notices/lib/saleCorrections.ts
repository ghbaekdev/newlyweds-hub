import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';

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
