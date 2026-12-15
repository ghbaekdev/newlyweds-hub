import type { MyhomeCatalogItem } from '@/entities/housing-notices/model/myhomeCatalog';
import type { SaleNotice } from '@/entities/sale-notices/model/types';

import { indexHousingRecruitments } from '../../../entities/housing-notices/lib/indexHousingRecruitments.ts';
import {
  catalogSaveKeys,
  parseSaleSaveKey,
  savedSaleKeys,
} from '../../../entities/sale-notices/lib/saleSaveKey.ts';
import { saleSaveLinks } from '../../../entities/sale-notices/lib/saleSaveLinks.ts';

/**
 * 관심 공고를 해제할 때 지울 모든 `notice_slug`.
 * 공고 목록을 못 읽었으면(빈 배열) 받은 slug만 지운다.
 */
export function noticeRemovalKeys(
  slug: string,
  sales: SaleNotice[],
  catalog: MyhomeCatalogItem[],
): string[] {
  const links = saleSaveLinks(sales, catalog);
  const applyhomeId = parseSaleSaveKey(slug);
  if (applyhomeId !== null) return savedSaleKeys(applyhomeId, links);
  const recruitments = indexHousingRecruitments(catalog);
  const current = recruitments.get(slug);
  const relatedSlugs = current
    ? [...recruitments].filter(([, notice]) => notice === current).map(([key]) => key)
    : [slug];
  // 청약홈 공고에 묶인 카탈로그 공고면 청약홈 쪽 저장도 함께 푼다.
  return catalogSaveKeys(relatedSlugs, links);
}
