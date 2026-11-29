import type { HouseholdProfile } from '@/entities/household-profiles/model/types';
import {
  Eligibility,
  evaluateHousingNotice,
} from '@/entities/housing-notices/lib/evaluateHousingNotice';
import {
  ApplicationStatus,
  getNoticeRuleAvailability,
  getRouteApplicationStatus,
} from '@/entities/housing-notices/lib/getApplicationStatus';
import { matchNoticeRegions } from '@/entities/housing-notices/lib/matchNoticeRegions';
import { housingNoticeRules } from '@/entities/housing-notices/model/housingNoticeRules';
import type { MyhomeCatalogItem } from '@/entities/housing-notices/model/myhomeCatalog';
import { NoticeEligibility } from '@/entities/housing-notices/model/myhomeNoticeDetails';

export function summarizeHousingEligibility(
  slug: string,
  item: MyhomeCatalogItem | undefined,
  household: HouseholdProfile | null,
  now: number,
  desiredRegions?: string[],
) {
  const rule = housingNoticeRules[slug];
  if (!rule) return { label: '자격 판정 준비 중', status: NoticeEligibility.UNREVIEWED };
  const availability = getNoticeRuleAvailability(rule, item, now);
  if (availability === 'cancelled') return { label: '취소공고' };
  if (availability === 'closed') return { label: '접수 종료', regions: [...rule.regions] };
  if (availability === 'version') {
    return { label: '최신 공고문 확인 필요', status: NoticeEligibility.REVIEW };
  }

  const applicable = (region: string) =>
    !desiredRegions || matchNoticeRegions(desiredRegions, [region]).matched.length > 0;
  const candidates = evaluateHousingNotice(rule, household)
    .filter((route) => applicable(route.region))
    .filter((route) => getRouteApplicationStatus(route.period, now) !== ApplicationStatus.CLOSED);
  const eligible = candidates.filter((route) => route.status === Eligibility.MET);
  const actionable = eligible.length
    ? eligible
    : candidates.filter((route) => route.status !== Eligibility.UNMET);
  const periods = [...new Set(actionable.map((route) => route.period))];
  const unmet =
    candidates.length > 0 && candidates.every((route) => route.status === Eligibility.UNMET);
  const knownConditions = Math.max(
    0,
    ...candidates.map(
      (route) => route.conditions.filter((item) => item.status === Eligibility.MET).length,
    ),
  );
  return {
    label: eligible.length
      ? '입력한 조건 충족'
      : unmet
        ? '입력한 조건 미충족'
        : household
          ? knownConditions
            ? `확인된 자격 항목 ${knownConditions}개 · 기준일 가구 조건 추가 확인 필요`
            : '기준일 가구 조건 추가 확인 필요'
          : '가구 조건 입력 필요',
    status: eligible.length
      ? NoticeEligibility.MET
      : unmet
        ? NoticeEligibility.UNMET
        : NoticeEligibility.REVIEW,
    regions: [...rule.regions],
    periods: periods.length > 0 ? periods : undefined,
  };
}
