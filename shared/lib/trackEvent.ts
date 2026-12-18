/** GTM dataLayer에 이벤트를 쌓는다. 개인을 알아볼 수 있는 값은 넣지 않는다. */
export function trackEvent(event: string, params: Record<string, string | number> = {}) {
  (window as { dataLayer?: unknown[] }).dataLayer?.push({ event, ...params });
}
