import type { HighlightSection as Section } from '../model/types';
import { HighlightSection } from '../model/types.ts';

/** 줄 앞에 붙는 날짜 문구. date는 YYYY-MM-DD */
export function highlightDateLabel(section: Section, days: number, date: string) {
  if (section === HighlightSection.NEW) {
    return `${Number(date.slice(5, 7))}. ${Number(date.slice(8))}.`;
  }
  if (section === HighlightSection.CLOSING && days === 0) return '오늘 마감';
  if (section === HighlightSection.OPENING && days === 1) return '내일 시작';
  return `D-${days}`;
}
