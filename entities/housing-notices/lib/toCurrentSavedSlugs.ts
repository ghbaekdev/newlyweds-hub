import type { MyhomeCatalogItem } from '../model/myhomeCatalog';
import { indexHousingRecruitments } from './indexHousingRecruitments.ts';

/** 저장은 모집 공고 slug로 남아 있을 수 있어 목록·지도와 같은 대표 공고 slug로 바꾼다. */
export function toCurrentSavedSlugs(
  notices: MyhomeCatalogItem[],
  saved: { notice_slug: string }[],
): string[] {
  const recruitments = indexHousingRecruitments(notices);
  return saved.map(({ notice_slug }) => recruitments.get(notice_slug)?.slug ?? notice_slug);
}
