/**
 * 애플 캘린더가 있는 기기(아이폰·아이패드·맥)인지. `webcal:` 주소는 이 기기들에서만 캘린더 앱을 연다.
 * 안드로이드·윈도우의 브라우저도 AppleWebKit이라고 적으므로 기기 이름만 본다.
 */
export function isAppleDevice(userAgent: string | null) {
  return /iPhone|iPad|iPod|Macintosh/.test(userAgent ?? '');
}
