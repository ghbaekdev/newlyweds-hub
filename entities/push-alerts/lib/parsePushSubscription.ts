import type { PushDevice } from '../model/types';

/** 서버가 이 주소로 요청하므로 브라우저가 쓰는 푸시 서비스만 받는다. `push_subscriptions`의 check와 맞춘다. */
const PUSH_HOSTS = ['fcm.googleapis.com'];
const PUSH_HOST_SUFFIXES = ['.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com'];
const MAX_ENDPOINT = 2048;
const isKey = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{16,200}={0,2}$/.test(value);

function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_ENDPOINT || !URL.canParse(value))
    return false;
  const url = new URL(value);
  return (
    url.protocol === 'https:' &&
    !url.port &&
    !url.username &&
    !url.password &&
    (PUSH_HOSTS.includes(url.hostname) ||
      PUSH_HOST_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix)))
  );
}

/** 브라우저가 보낸 `PushSubscription.toJSON()`을 확인한다. */
export function parsePushSubscription(value: unknown): PushDevice | null {
  if (!value || typeof value !== 'object') return null;
  const { endpoint, keys } = value as { endpoint?: unknown; keys?: unknown };
  if (!isPushEndpoint(endpoint) || !keys || typeof keys !== 'object') return null;
  const { p256dh, auth } = keys as { p256dh?: unknown; auth?: unknown };
  return isKey(p256dh) && isKey(auth) ? { endpoint, p256dh, auth } : null;
}
