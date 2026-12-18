import 'server-only';

import { getHousingDetails } from '@/entities/housing-notices/api/getHousingDetails';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { claimAlerts } from '@/entities/push-alerts/api/claimAlerts';
import { getAlertInput } from '@/entities/push-alerts/api/getAlertInput';
import { getAlertRecipients } from '@/entities/push-alerts/api/getAlertRecipients';
import { markPushDelivered } from '@/entities/push-alerts/api/markPushDelivered';
import { releaseAlerts } from '@/entities/push-alerts/api/releaseAlerts';
import { removePushSubscription } from '@/entities/push-alerts/api/removePushSubscription';
import { requireVapidKeys } from '@/entities/push-alerts/api/requireVapidKeys';
import { sendPush } from '@/entities/push-alerts/api/sendPush';
import { sendWindow } from '@/entities/push-alerts/lib/sendWindow';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';

import { koreanToday } from '@/shared/lib/koreanToday';
import { mapLimit } from '@/shared/lib/mapLimit';

import { planAlerts } from '../lib/planAlerts';
import { currentNoticeKeys, toAlertNotices } from '../lib/toAlertNotices';
import { deliverAlerts, type DeliveryCounts, type DeliveryPorts } from './deliverAlerts';

const CONCURRENT_USERS = 10;

const ports: DeliveryPorts = {
  claim: claimAlerts,
  release: releaseAlerts,
  send: sendPush,
  removeDevice: removePushSubscription,
  markDelivered: markPushDelivered,
};

export type SendSummary = DeliveryCounts & {
  /** 알림을 켠 사람 수 */
  users: number;
  /** 처리하다 오류가 난 사람 수 */
  failedUsers: number;
};

/** 지금 보낼 알림을 사람마다 계산해 보낸다. 여러 번 불러도 같은 알림은 한 번만 나간다. */
export async function sendAlerts(
  now: number,
): Promise<SendSummary | { skippedReason: 'quiet_hours' }> {
  const { open, ttl } = sendWindow(now);
  if (!open) return { skippedReason: 'quiet_hours' };

  const summary = { users: 0, sent: 0, skipped: 0, failed: 0, removedDevices: 0, failedUsers: 0 };
  const recipients = await getAlertRecipients();
  if (recipients.length === 0) return summary;
  // 키가 없으면 기록을 넣기 전에 멈춘다.
  requireVapidKeys();

  const [catalog, facts, snapshot] = await Promise.all([
    getMyhomeCatalog(true),
    getHousingDetails(true),
    getSaleSnapshot(true),
  ]);
  // 로컬 파일로 대신 읽은 카탈로그의 날짜로는 알리지 않는다.
  if (!catalog || catalog.verificationUnavailable)
    throw new Error('게시된 카탈로그를 읽지 못했어요.');
  const notices = catalog.notices;
  const currentKey = currentNoticeKeys(notices, snapshot);
  const today = koreanToday(now);

  summary.users = recipients.length;
  await mapLimit(recipients, CONCURRENT_USERS, async ({ userId, devices }) => {
    try {
      const input = await getAlertInput(userId, now);
      if (!input) return;
      const alerts = planAlerts({
        today,
        settings: input.settings,
        sent: input.sent,
        currentKey,
        notices: toAlertNotices({
          catalog: notices,
          facts,
          snapshot,
          household: input.household,
          saved: input.saved,
          now,
        }),
      });
      const counts = await deliverAlerts(userId, devices, alerts, today, ttl, ports);
      summary.sent += counts.sent;
      summary.skipped += counts.skipped;
      summary.failed += counts.failed;
      summary.removedDevices += counts.removedDevices;
    } catch (error) {
      // 한 사람의 실패로 나머지 알림을 막지 않는다.
      summary.failedUsers += 1;
      console.error('알림 발송 실패:', error instanceof Error ? error.message : error);
    }
  });
  return summary;
}
