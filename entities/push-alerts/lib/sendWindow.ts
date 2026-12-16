const HOUR = 3600;
const KOREA_OFFSET = 9 * HOUR;
const OPENS_AT = 8 * HOUR;
const CLOSES_AT = 21 * HOUR;

/**
 * 한국 시각 08:00~21:00에만 보낸다. ttl은 21:00까지 남은 초다.
 * 꺼져 있던 기기가 밤에 켜져도 그때 알림이 뜨지 않게 푸시 서비스가 그 시각에 버리게 한다.
 */
export function sendWindow(now: number): { open: boolean; ttl: number } {
  const second = (Math.floor(now / 1000) + KOREA_OFFSET) % (24 * HOUR);
  const open = second >= OPENS_AT && second < CLOSES_AT;
  return { open, ttl: open ? CLOSES_AT - second : 0 };
}
