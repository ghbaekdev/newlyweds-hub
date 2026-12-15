import type { SaleNotice, SalePeriod, SaleRankPeriod } from '@/entities/sale-notices/model/types';

import type { CalendarStage } from '../model/types';

type Stages = Pick<SaleNotice, 'special' | 'firstRank' | 'secondRank' | 'winnersOn' | 'contract'>;
/** 같은 날 일정의 순서를 정한다. */
type Ordered = CalendarStage & { order: number };

/** 하루면 한 일정, 이틀 이상이면 시작과 마감 */
function periodStages(label: string, { startsOn, endsOn }: SalePeriod, order: number): Ordered[] {
  if (startsOn === endsOn) return [{ label, on: startsOn, order }];
  return [
    { label: `${label} 시작`, on: startsOn, order },
    { label: `${label} 마감`, on: endsOn, order },
  ];
}

/** 기간이 같은 거주 지역끼리 묶는다. 묶음이 하나뿐이면 지역은 붙이지 않는다. */
function rankStages(label: string, periods: SaleRankPeriod[], order: number): Ordered[] {
  const groups = new Map<string, { period: SalePeriod; areas: string[] }>();
  for (const { area, startsOn, endsOn } of periods) {
    const key = `${startsOn}~${endsOn}`;
    const group = groups.get(key) ?? { period: { startsOn, endsOn }, areas: [] };
    group.areas.push(area);
    groups.set(key, group);
  }
  return [...groups.values()].flatMap(({ period, areas }) =>
    periodStages(groups.size > 1 ? `${label}(${areas.join('·')})` : label, period, order),
  );
}

/** 청약홈 분양 공고의 일정을 날짜순으로 펼친다. 같은 날은 특별공급·1순위·2순위·당첨자 발표·계약 순 */
export function saleStages({
  special,
  firstRank,
  secondRank,
  winnersOn,
  contract,
}: Stages): CalendarStage[] {
  const stages: Ordered[] = [
    ...(special ? periodStages('특별공급', special, 0) : []),
    ...rankStages('1순위', firstRank, 1),
    ...rankStages('2순위', secondRank, 2),
    ...(winnersOn ? [{ label: '당첨자 발표', on: winnersOn, order: 3 }] : []),
    ...(contract ? periodStages('계약', contract, 4) : []),
  ];
  return stages
    .map((stage, index) => ({ ...stage, index }))
    .sort((a, b) => a.on.localeCompare(b.on) || a.order - b.order || a.index - b.index)
    .map(({ label, on }) => ({ label, on }));
}
