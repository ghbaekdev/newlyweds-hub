'use client';

import { useEffect } from 'react';

import { DeviceOwnership } from '../lib/deviceOwnership';
import { askDevice, currentSubscription } from '../model/pushDevice';

/**
 * 사이트를 열 때 이 브라우저의 알림이 지금 로그인한 사람의 것인지 확인한다.
 * 로그아웃을 거치지 않고 계정이 바뀐 기기에 앞사람의 알림이 오지 않게 한다.
 */
export default function PushOwnerCheck() {
  useEffect(() => {
    async function check() {
      const subscription = await currentSubscription();
      if (!subscription) return;
      const response = await askDevice(subscription.endpoint);
      if (!response.ok) return;
      const { ownership } = (await response.json()) as { ownership?: DeviceOwnership };
      if (ownership === DeviceOwnership.DROP) await subscription.unsubscribe();
    }
    // 확인하지 못했으면 다음에 열 때 다시 본다.
    check().catch(() => undefined);
  }, []);
  return null;
}
