const formatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });

/** 한국 날짜 YYYY-MM-DD */
export function koreanToday(now: number) {
  return formatter.format(now);
}
