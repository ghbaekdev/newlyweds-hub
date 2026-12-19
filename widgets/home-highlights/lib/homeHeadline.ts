import type { HomeHighlightGroup } from '../model/types';
import { HighlightSection } from '../model/types.ts';

/** 공고 소식이 없을 때의 첫 문장 */
export const DEFAULT_HEADLINE = '신혼부부 지원 찾기';

/** 첫 화면 맨 위 한 문장. 마감이 가까운 공고를 먼저 말하고, 없으면 곧 시작하는 공고를 말한다. */
export function homeHeadline(groups: HomeHighlightGroup[] | null) {
  const total = (section: HighlightSection) =>
    groups?.find((group) => group.section === section)?.total ?? 0;
  const closing = total(HighlightSection.CLOSING);
  if (closing) return `이번 주 마감하는 공고가 ${closing}건 있어요`;
  const opening = total(HighlightSection.OPENING);
  if (opening) return `이번 주 접수를 시작하는 공고가 ${opening}건 있어요`;
  const fresh = total(HighlightSection.NEW);
  if (fresh) return `새로 올라온 공고가 ${fresh}건 있어요`;
  return DEFAULT_HEADLINE;
}
