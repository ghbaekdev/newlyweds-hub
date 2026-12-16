'use client';

import { useEffect, useState } from 'react';

import { PushEnvironment, pushEnvironment } from '../lib/pushEnvironment';
import { enableAlerts } from './alertActions';
import { currentSubscription, isStandalone, releasePushDevice, supportsPush } from './pushDevice';

const FAILED = '알림을 켜지 못했어요. 다시 시도해 주세요.';

function detectEnvironment() {
  const hasPush = supportsPush();
  return pushEnvironment({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone: isStandalone(),
    hasPush,
    permission: hasPush ? Notification.permission : null,
  });
}

function toKeyBytes(key: string) {
  const base64 = key.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), (char) =>
    char.charCodeAt(0),
  );
}

const sameKey = (current: ArrayBuffer | null, wanted: Uint8Array) =>
  current !== null &&
  current.byteLength === wanted.byteLength &&
  new Uint8Array(current).every((byte, index) => byte === wanted[index]);

async function subscribe(publicKey: string) {
  await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
  const { pushManager } = await navigator.serviceWorker.ready;
  const applicationServerKey = toKeyBytes(publicKey);
  const existing = await pushManager.getSubscription();
  if (existing) {
    if (sameKey(existing.options.applicationServerKey, applicationServerKey)) return existing;
    // 다른 키로 만든 구독에는 보낼 수 없다.
    await existing.unsubscribe();
  }
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
}

/** 이 브라우저의 알림 상태와 켜기·끄기. 확인하기 전에는 environment와 subscribed가 null이다. */
export function usePushDevice(publicKey: string | null) {
  const [environment, setEnvironment] = useState<PushEnvironment | null>(null);
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      const subscription = await currentSubscription().catch(() => null);
      if (cancelled) return;
      setEnvironment(detectEnvironment());
      setSubscribed(subscription !== null);
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, []);

  /** 성공하면 빈 문자열, 아니면 보여줄 문구. 사파리는 누른 직후에만 권한을 물을 수 있어 가장 먼저 묻는다. */
  async function enable(): Promise<string> {
    if (!publicKey) return '지금은 알림을 켤 수 없어요. 잠시 뒤 다시 시도해 주세요.';
    setPending(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setEnvironment(detectEnvironment());
        return '알림 권한을 허용해야 켤 수 있어요.';
      }
      const subscription = await subscribe(publicKey);
      const error = await enableAlerts(subscription.toJSON()).catch(() => FAILED);
      if (error) {
        await subscription.unsubscribe();
        return error;
      }
      setSubscribed(true);
      return '';
    } catch {
      return FAILED;
    } finally {
      setPending(false);
    }
  }

  async function disable(): Promise<string> {
    setPending(true);
    try {
      await releasePushDevice();
      setSubscribed(false);
      return '';
    } catch {
      return '알림을 끄지 못했어요. 다시 시도해 주세요.';
    } finally {
      setPending(false);
    }
  }

  return { environment, subscribed, pending, enable, disable };
}
