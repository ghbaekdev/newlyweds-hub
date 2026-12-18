import type { AlertSettings, SentAlert } from '@/entities/push-alerts/model/types';

import { AlertKind, MATCH_TARGET_ON } from '../../../entities/push-alerts/model/types.ts';
import { daysBetween } from '../../../shared/lib/calendarDate.ts';
import { koreanToday } from '../../../shared/lib/koreanToday.ts';
import type { AlertNotice, PlannedAlert } from '../model/types';

/** 마감 며칠 전부터 알릴지 */
const CLOSING_DAYS = 3;
/** 당일에 못 보낸 일정은 다음 날까지 알린다 */
const LATE_DAYS = 1;
/** 상세가 정리되기를 기다리는 날 수. 지나면 지역만 보고 알린다 */
const DETAIL_WAIT_DAYS = 2;

type Input = {
  today: string;
  settings: AlertSettings;
  notices: AlertNotice[];
  sent: SentAlert[];
  /** 발송 기록의 slug를 지금 공고 키로 바꾼다 */
  currentKey: (slug: string) => string;
};

/** 오늘 보낼 일정이면 그 날짜, 아니면 null. 새 공고는 고정값 */
function targetOf(
  kind: AlertKind,
  notice: AlertNotice,
  today: string,
  enabledOn: string,
): string | null {
  const { opensOn, closesOn, winnersOn, announcedOn } = notice;
  if (kind === AlertKind.MATCHES) {
    const canApply =
      (closesOn !== null && closesOn >= today) || (opensOn !== null && opensOn > today);
    if (!notice.matches || !canApply || announcedOn === null || announcedOn < enabledOn)
      return null;
    const ready = notice.detailReady || daysBetween(announcedOn, today) >= DETAIL_WAIT_DAYS;
    return ready ? MATCH_TARGET_ON : null;
  }
  if (!notice.saved || !notice.datesReliable) return null;
  const isDue = (day: string) => {
    const late = daysBetween(day, today);
    return late >= 0 && late <= LATE_DAYS;
  };
  if (kind === AlertKind.OPENS)
    return opensOn !== null && isDue(opensOn) && (closesOn === null || closesOn >= today)
      ? opensOn
      : null;
  if (kind === AlertKind.WINNERS) return winnersOn !== null && isDue(winnersOn) ? winnersOn : null;
  const left = closesOn === null ? 0 : daysBetween(today, closesOn);
  return left >= 1 && left <= CLOSING_DAYS ? closesOn : null;
}

/** 한 사람에게 지금 보낼 알림. 종류마다 하루 한 통이고, 이미 보낸 공고는 뺀다. */
export function planAlerts({ today, settings, notices, sent, currentKey }: Input): PlannedAlert[] {
  const sentToday = new Set<AlertKind>();
  const done = new Set<string>();
  for (const row of sent) {
    if (koreanToday(Date.parse(row.sent_at)) === today) sentToday.add(row.kind);
    done.add(`${row.kind} ${row.target_on} ${currentKey(row.notice_slug)}`);
  }

  return Object.values(AlertKind).flatMap((kind): PlannedAlert[] => {
    if (!settings[kind] || sentToday.has(kind)) return [];
    const items = notices.flatMap((notice) => {
      const targetOn = targetOf(kind, notice, today, settings.matches_enabled_on);
      return targetOn === null || done.has(`${kind} ${targetOn} ${notice.key}`)
        ? []
        : [{ key: notice.key, targetOn, notice }];
    });
    if (items.length === 0) return [];
    items.sort((a, b) =>
      kind === AlertKind.MATCHES
        ? (b.notice.announcedOn ?? '').localeCompare(a.notice.announcedOn ?? '')
        : a.targetOn.localeCompare(b.targetOn),
    );
    return [{ kind, items }];
  });
}
