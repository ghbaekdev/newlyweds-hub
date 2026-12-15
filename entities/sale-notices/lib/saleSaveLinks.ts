import { indexHousingRecruitments } from '../../housing-notices/lib/indexHousingRecruitments.ts';
import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';
import type { SaleNotice } from '../model/types';
import { applyhomeLinks } from './applyhomeLinks.ts';

/**
 * 저장에 남아 있을 수 있는 slug → 청약홈 공고 id.
 * `applyhomeLinks`에 카탈로그에서 빠진 별칭과 모집 번호를 더한다. 대표 공고가 묶인 곳을 먼저 따른다.
 */
export function saleSaveLinks(
  sales: SaleNotice[],
  catalog: MyhomeCatalogItem[],
): Map<string, string> {
  const links = applyhomeLinks(sales, catalog);
  const saveLinks = new Map(links);
  for (const [key, current] of indexHousingRecruitments(catalog)) {
    const id = links.get(current.slug) ?? links.get(key);
    if (id !== undefined) saveLinks.set(key, id);
  }
  return saveLinks;
}
