import type { CalendarNotice } from '../model/types';

/** 막대 색을 나누는 공고 유형 묶음 */
export const NoticeTone = {
  HAPPY: '행복주택',
  PURCHASE: '매입임대',
  PUBLIC_RENTAL: '국민·영구·공공임대',
  JEONSE: '장기전세',
  PUBLIC_SALE: '공공분양',
  NEWLYWED_TOWN: '신혼희망타운',
  PRIVATE_SALE: '민영',
  OTHER: '그 밖의 유형',
} as const;
export type NoticeTone = (typeof NoticeTone)[keyof typeof NoticeTone];

// '행복주택(신혼희망)', '6년 공공임대주택'처럼 기관마다 이름이 조금씩 달라 들어 있는 말로 찾는다.
const TONE_PATTERNS: [RegExp, NoticeTone][] = [
  [/행복주택/, NoticeTone.HAPPY],
  [/매입임대/, NoticeTone.PURCHASE],
  [/국민|영구|공공임대/, NoticeTone.PUBLIC_RENTAL],
  [/장기전세|장기안심/, NoticeTone.JEONSE],
  [/공공분양/, NoticeTone.PUBLIC_SALE],
  [/신혼희망타운/, NoticeTone.NEWLYWED_TOWN],
  [/민영/, NoticeTone.PRIVATE_SALE],
];

export function noticeTone({ typeLabel }: Pick<CalendarNotice, 'typeLabel'>): NoticeTone {
  return (
    TONE_PATTERNS.find(([pattern]) => typeLabel && pattern.test(typeLabel))?.[1] ?? NoticeTone.OTHER
  );
}
