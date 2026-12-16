const DEVICE_API = '/api/alerts/device';

export const supportsPush = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** 홈 화면에 설치한 앱으로 열었는지. 예전 iOS는 navigator.standalone만 안다. */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;

/** 이 브라우저의 구독. 서비스 워커를 등록한 적이 없으면 새로 등록하지 않는다. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!supportsPush()) return null;
  const registration = await navigator.serviceWorker.getRegistration('/');
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export function askDevice(endpoint: string, release = false) {
  return fetch(DEVICE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint, release }),
  });
}

/** 이 브라우저의 알림을 끈다. 서버 기록을 못 지워도 구독을 풀면 푸시 서비스가 더 전달하지 않는다. */
export async function releasePushDevice() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await askDevice(subscription.endpoint, true).catch(() => undefined);
  await subscription.unsubscribe();
}
