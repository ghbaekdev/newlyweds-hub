import type { HousingConditions } from '../../household-profiles/model/types';
import type { MyhomeNoticeDetail } from '../model/myhomeNoticeDetails';
import { ApplicationStatus, getRouteApplicationStatus } from './getApplicationStatus.ts';
import { matchNoticeRegions } from './matchNoticeRegions.ts';

export const MatchStatus = {
  ELIGIBLE: '입력한 조건 충족',
  INELIGIBLE: '입력한 조건 미충족',
  UNKNOWN: '추가 확인 필요',
  CLOSED: '접수 종료',
} as const;

export type MatchStatus = (typeof MatchStatus)[keyof typeof MatchStatus];

export type HousingBudget = { deposit?: number; monthlyRent?: number };

export type HousingRentOption = {
  id: string;
  label: string;
  kind: string;
  depositKrw?: number;
  monthlyRentKrw?: number;
  page: number;
  sourceUrl?: string;
};

export type HousingMatchRoute = {
  id: string;
  label: string;
  region: string;
  period: MyhomeNoticeDetail['applicationPeriods'][number];
  conditions: { label: string; status: MatchStatus; page: number }[];
  options: HousingRentOption[];
  costsComplete: boolean;
};

export type HousingMatch = {
  status: MatchStatus;
  reasons: string[];
  applicationStatus?: (typeof ApplicationStatus)[keyof typeof ApplicationStatus];
  route?: HousingMatchRoute;
  option?: HousingRentOption;
  alternatives?: { route: HousingMatchRoute; option: HousingRentOption }[];
};

export function savedHousingBudget(conditions?: HousingConditions | null): HousingBudget {
  return {
    ...(conditions?.depositCapKrw != null ? { deposit: conditions.depositCapKrw } : {}),
    ...(conditions?.monthlyRentCapKrw != null ? { monthlyRent: conditions.monthlyRentCapKrw } : {}),
  };
}

export function parseHousingBudget(
  query: Record<string, string | string[] | undefined>,
  saved: HousingBudget = {},
) {
  const budget: HousingBudget = {};
  for (const key of ['deposit', 'monthlyRent'] as const) {
    const value = query[key];
    if (value === undefined && saved[key] !== undefined) budget[key] = saved[key];
    if (value === undefined || value === '') continue;
    if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
      return { budget: {}, invalid: true } as const;
    }
    budget[key] = Number(value);
  }
  return { budget, invalid: false } as const;
}

export function matchHousingBudget(option: HousingRentOption, budget: HousingBudget) {
  const checks = [
    [budget.deposit, option.depositKrw],
    [budget.monthlyRent, option.monthlyRentKrw],
  ];
  if (checks.some(([cap, cost]) => cap !== undefined && cost !== undefined && cost > cap))
    return MatchStatus.INELIGIBLE;
  if (checks.some(([cap, cost]) => cap !== undefined && cost === undefined))
    return MatchStatus.UNKNOWN;
  return MatchStatus.ELIGIBLE;
}

export function matchHousingRoutes(
  routes: HousingMatchRoute[],
  desired: string[],
  budget: HousingBudget,
  now: number,
  complete: boolean,
): HousingMatch {
  const candidates = routes.flatMap((route) => {
    const { matched, approximate } = matchNoticeRegions(desired, [route.region]);
    if (desired.length && !matched.length && !approximate.length) return [];
    return [
      {
        route,
        approximate: desired.length > 0 && !matched.length,
        applicationStatus: getRouteApplicationStatus(route.period, now),
      },
    ];
  });
  const active = candidates.filter(
    ({ applicationStatus }) => applicationStatus !== ApplicationStatus.CLOSED,
  );
  if (complete && candidates.length && !active.length)
    return { status: MatchStatus.CLOSED, reasons: [], applicationStatus: ApplicationStatus.CLOSED };

  const hasBudget = budget.deposit !== undefined || budget.monthlyRent !== undefined;
  const budgetExceeded = '예산 초과 · 보증금·월세 상한 안에 드는 임대조건이 없어요.';
  if (
    hasBudget &&
    complete &&
    active.length &&
    active.every(
      ({ route, approximate }) =>
        !approximate &&
        route.costsComplete &&
        route.options.length > 0 &&
        route.options.every(
          (option) => matchHousingBudget(option, budget) === MatchStatus.INELIGIBLE,
        ),
    )
  )
    return { status: MatchStatus.INELIGIBLE, reasons: [budgetExceeded] };
  const reasons = new Set<string>(complete ? [] : ['일부 신청 경로를 확인해야 해요.']);
  const failures = new Set<string>();
  const alternatives: NonNullable<HousingMatch['alternatives']> = [];
  let match: HousingMatch | undefined;
  let preview: Pick<HousingMatch, 'route' | 'option' | 'applicationStatus'> | undefined;
  for (const { route, applicationStatus, approximate } of active) {
    if (approximate) reasons.add('신청 경로의 공급 지역을 확인해야 해요.');
    const failed = route.conditions.filter(({ status }) => status === MatchStatus.INELIGIBLE);
    if (failed.length) {
      for (const { label } of failed) failures.add(label);
      continue;
    }
    const costs = route.options.map((option) => ({
      option,
      status: matchHousingBudget(option, budget),
    }));
    const eligibleCosts = costs.filter(({ status }) => status === MatchStatus.ELIGIBLE);
    const affordable = eligibleCosts[0]?.option;
    const costUnknown =
      hasBudget &&
      !affordable &&
      (!route.costsComplete ||
        !costs.length ||
        costs.some(({ status }) => status === MatchStatus.UNKNOWN));
    if (hasBudget && !affordable && !costUnknown) {
      failures.add(budgetExceeded);
      continue;
    }
    const pending = route.conditions.filter(({ status }) => status === MatchStatus.UNKNOWN);
    if (costUnknown)
      reasons.add('임대조건 추가 확인 필요 · 주택형별 비용 또는 적용 범위를 확인해야 해요.');
    if (applicationStatus === ApplicationStatus.UNKNOWN)
      reasons.add('신청 경로의 접수 일정을 확인해야 해요.');
    if (pending.length)
      reasons.add(`자격 추가 확인 필요 · ${pending.map(({ label }) => label).join(', ')}`);
    if (!preview && !approximate) preview = { route, option: affordable, applicationStatus };
    if (
      !approximate &&
      !costUnknown &&
      !pending.length &&
      applicationStatus !== ApplicationStatus.UNKNOWN
    ) {
      for (const { option } of eligibleCosts) alternatives.push({ route, option });
      if (
        !match ||
        (match.applicationStatus !== ApplicationStatus.OPEN &&
          applicationStatus === ApplicationStatus.OPEN)
      )
        match = {
          status: MatchStatus.ELIGIBLE,
          reasons: [
            hasBudget ? '검토된 신청 자격과 임대 예산을 충족해요.' : '검토된 신청 자격을 충족해요.',
          ],
          applicationStatus,
          route,
          option: affordable,
        };
    }
  }
  if (match)
    return {
      ...match,
      alternatives: alternatives.filter(
        ({ route, option }) => route.id !== match?.route?.id || option.id !== match?.option?.id,
      ),
    };
  if (reasons.size || !candidates.length)
    return {
      ...preview,
      status: MatchStatus.UNKNOWN,
      reasons: reasons.size ? [...reasons] : ['해당 지역의 신청 경로를 확인해야 해요.'],
    };
  return { status: MatchStatus.INELIGIBLE, reasons: [...failures] };
}
