import type { AlertTarget, PushDevice } from '@/entities/push-alerts/model/types';

import type { AlertKind } from '../../../entities/push-alerts/model/types.ts';
import { PushResult } from '../../../entities/push-alerts/model/types.ts';
import type { AlertMessage } from '../lib/alertMessage.ts';
import { alertMessage } from '../lib/alertMessage.ts';
import type { PlannedAlert } from './types';

export type DeliveryPorts = {
  /** 발송 기록에 넣고, 새로 들어간 공고만 돌려준다 */
  claim(userId: string, kind: AlertKind, items: AlertTarget[]): Promise<AlertTarget[]>;
  release(userId: string, kind: AlertKind, items: AlertTarget[]): Promise<void>;
  send(device: PushDevice, message: AlertMessage, ttl: number): Promise<PushResult>;
  removeDevice(endpoint: string): Promise<void>;
  markDelivered(endpoints: string[]): Promise<void>;
};

export type DeliveryCounts = {
  sent: number;
  skipped: number;
  failed: number;
  removedDevices: number;
};

/**
 * 한 사람의 알림을 켠 기기 모두에 보낸다. 기록을 먼저 넣어 동시에 두 번 불려도 한 번만 나가고,
 * 어느 기기에도 닿지 않았으면 기록을 지워 다음 실행이 다시 보내게 한다.
 */
export async function deliverAlerts(
  userId: string,
  devices: PushDevice[],
  alerts: PlannedAlert[],
  today: string,
  ttl: number,
  ports: DeliveryPorts,
): Promise<DeliveryCounts> {
  const counts = { sent: 0, skipped: 0, failed: 0, removedDevices: 0 };
  let active = devices;

  for (const { kind, items } of alerts) {
    if (active.length === 0) break;
    const claimed = await ports.claim(userId, kind, items);
    const keys = new Set(claimed.map(({ key, targetOn }) => `${targetOn} ${key}`));
    const mine = items.filter(({ key, targetOn }) => keys.has(`${targetOn} ${key}`));
    if (mine.length === 0) {
      counts.skipped += 1;
      continue;
    }

    const message = alertMessage({ kind, items: mine }, today);
    const results = await Promise.all(
      active.map(async (device) => ({ device, result: await ports.send(device, message, ttl) })),
    );
    const endpoints = (wanted: PushResult) =>
      results.filter(({ result }) => result === wanted).map(({ device }) => device.endpoint);

    const delivered = endpoints(PushResult.DELIVERED);
    if (delivered.length > 0) {
      counts.sent += 1;
      await ports.markDelivered(delivered);
    } else {
      counts.failed += 1;
      await ports.release(userId, kind, mine);
    }

    const gone = endpoints(PushResult.GONE);
    for (const endpoint of gone) await ports.removeDevice(endpoint);
    counts.removedDevices += gone.length;
    active = active.filter(({ endpoint }) => !gone.includes(endpoint));
  }
  return counts;
}
