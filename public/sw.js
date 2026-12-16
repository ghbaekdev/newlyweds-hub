// 푸시 알림만 받는다. 페이지 요청은 가로채지 않는다.
// fetch를 처리하면 로그인한 사람의 화면이나 지난 공고가 캐시에서 나올 수 있다.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const { title, body, url, tag } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      data: { url },
    }),
  );
});

/** 이 사이트의 주소만 연다. */
function siteUrl(value) {
  const { origin } = self.location;
  const url = new URL(value || '/', origin);
  return url.origin === origin ? url.href : `${origin}/`;
}

async function openNotice(url) {
  const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (open) {
    try {
      const focused = await open.focus();
      await focused.navigate(url);
      return;
    } catch {
      // 이 워커가 맡지 않은 창은 옮길 수 없다. 새 창으로 연다.
    }
  }
  await self.clients.openWindow(url);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openNotice(siteUrl(event.notification.data?.url)));
});
