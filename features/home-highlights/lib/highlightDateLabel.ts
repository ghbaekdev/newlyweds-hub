import type { HighlightSection as Section } from '../model/types';
import { HighlightSection } from '../model/types.ts';

/** 줄 앞에 붙는 날짜 문구. date는 YYYY-MM-DD */
export function highlightDateLabel(section: Section, days: number, date: string) {
  // 접수일로 읽히지 않게 공고일임을 적는다.
  if (section === HighlightSection.NEW) return `${date.slice(5).replace('-', '.')} 공고`;
  if (section === HighlightSection.CLOSING && days === 0) return '오늘 마감';
  if (section === HighlightSection.OPENING && days === 0) return '오늘 시작';
  if (section === HighlightSection.OPENING && days === 1) return '내일 시작';
  return `D-${days}`;
}
