export const ApplicationStatus = {
  OPEN: '접수 중',
  UPCOMING: '접수 예정',
  CLOSED: '접수 종료',
  UNKNOWN: '접수 일정 확인 필요',
} as const;
export type ApplicationStatus = (typeof ApplicationStatus)[keyof typeof ApplicationStatus];

type Period = {
  startsOn: string | null;
  endsOn: string | null;
  opensAt?: string;
  closesAt?: string;
};

export function getApplicationStatus(period: Period | undefined, now: number) {
  const start = period?.startsOn
    ? Date.parse(`${period.startsOn}T${period.opensAt ?? '00:00'}:00+09:00`)
    : NaN;
  const end = period?.endsOn
    ? Date.parse(
        `${period.endsOn}T${period.closesAt ?? '23:59'}:${period.closesAt ? '00' : '59'}+09:00`,
      )
    : NaN;
  if (now > end) return ApplicationStatus.CLOSED;
  if (now < start) return ApplicationStatus.UPCOMING;
  if (Number.isFinite(start) && Number.isFinite(end)) return ApplicationStatus.OPEN;
  return ApplicationStatus.UNKNOWN;
}

type ApplicationWindow = { opensOn: string; closesOn: string; opensAt: string; closesAt: string };

export function getRouteApplicationStatus(period: ApplicationWindow, now: number) {
  return getApplicationStatus(
    {
      startsOn: period.opensOn,
      endsOn: period.closesOn,
      opensAt: period.opensAt,
      closesAt: period.closesAt,
    },
    now,
  );
}
