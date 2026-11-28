import regions from '@/data/regions.json';

import type { HousingEligibilityAnswers } from '@/entities/housing-notices/model/housingEligibility';

type Question<K extends keyof HousingEligibilityAnswers> = {
  name: K;
  label: string;
  help?: string;
};

type Field =
  | (Question<
      | 'confirmProfile'
      | 'canRegisterMarriage'
      | 'homeless'
      | 'applicantEligible'
      | 'newborn'
      | 'childUnderThree'
      | 'childUnderSeven'
      | 'supportedSingleParent'
      | 'dualIncome'
      | 'disability'
      | 'senior'
      | 'noRestrictions'
      | 'advanceWinner'
      | 'advanceWaived'
      | 'advanceHomeless'
      | 'advanceResidence'
      | 'saleResidenceEligible'
      | 'subscriptionSixMonths'
    > & { type: 'boolean' })
  | (Question<
      'householdSize' | 'monthlyIncome' | 'assets' | 'car' | 'payments' | 'dependentChildren'
    > & { type: 'number'; min?: number })
  | (Question<'marriedOn' | 'provinceSince' | 'districtSince' | 'homelessScoreSince'> & {
      type: 'date';
      allowNone?: boolean;
    })
  | (Question<
      | 'family'
      | 'residenceProvince'
      | 'residenceDistrict'
      | 'benefit'
      | 'relief'
      | 'remarriageBand'
      | 'saleRegionPriority'
    > & {
      type: 'select';
      options: [string, string][];
    });

export function housingEligibilityFields(kind: 'rental' | 'sale') {
  const rental = kind === 'rental';
  const fields: Field[] = [
    {
      name: 'confirmProfile',
      type: 'boolean',
      label: '가구 프로필의 혼인·가구원 수·거주 정보가 기준일에도 맞나요?',
      help: '예를 선택하면 비워 둔 해당 항목에 저장된 정보를 사용합니다. 공고에서 정한 가구 범위가 프로필과 다르면 아래에 다시 입력하세요.',
    },
  ];
  if (!rental)
    fields.push(
      { name: 'advanceWinner', type: 'boolean', label: '이 블록의 사전청약에 당첨됐나요?' },
      {
        name: 'advanceWaived',
        type: 'boolean',
        label: '사전청약 당첨 후 전용 접수에 신청하지 않았거나 기한 내 포기했나요?',
      },
      {
        name: 'advanceHomeless',
        type: 'boolean',
        label: '2021-12-29부터 세대 전원 무주택을 유지했고 다른 분양에 당첨된 적이 없나요?',
        help: '사전청약 당첨자 항목입니다. 원문 15쪽의 상속 예외와 세대 범위를 확인하세요.',
      },
      {
        name: 'advanceResidence',
        type: 'boolean',
        label: '사전청약 당시 지역우선 기간을 충족했거나 본청약 기준일까지 충족했나요?',
        help: '사전청약 당첨자 항목입니다. 원문 15쪽의 2년 요건과 국외 체류 기준을 확인하세요.',
      },
    );
  fields.push(
    {
      name: 'family',
      type: 'select',
      label: '가구 유형',
      options: [
        ['married', '혼인 중'],
        ['prospective', '예비신혼부부'],
        ['singleParent', '한부모가족'],
        ['other', '그 외'],
      ],
    },
    { name: 'marriedOn', type: 'date', label: '혼인신고일' },
    {
      name: 'applicantEligible',
      type: 'boolean',
      label: rental
        ? '배우자 국내 거주·외국인 등록 요건에 신청 제한이 없나요?'
        : '성년이거나 원문의 미성년 세대주 예외에 해당하나요?',
      help: rental
        ? '배우자가 없거나, 배우자가 국내에 거주하고 필요한 외국인 등록을 마쳤다면 예를 선택하세요.'
        : '미성년자 예외는 원문 2쪽의 자녀 또는 형제자매 부양·등본 조건을 확인하세요.',
    },
    {
      name: 'canRegisterMarriage',
      type: 'boolean',
      label: rental
        ? '입주일 전일까지 혼인신고가 가능한가요?'
        : '전 배우자와의 재혼에 해당하지 않고 입주 시까지 혼인 사실을 증명할 수 있나요?',
      help: rental
        ? undefined
        : '청약에 입력한 예비배우자와 혼인해야 합니다. 전 배우자와의 재혼은 원문 17쪽의 취소 사유입니다.',
    },
    {
      name: 'homeless',
      type: 'boolean',
      label: '공고에서 정한 세대원 전원이 무주택인가요?',
      help: '분양권과 분리 세대 배우자 등을 포함합니다. 예비신혼부부는 혼인으로 구성할 세대를 기준으로 답하세요.',
    },
    {
      name: 'noRestrictions',
      type: 'boolean',
      label: rental
        ? '중복 신청·동일 유형 신청·해당 시군 기계약 제한에 해당하지 않나요?'
        : '특별공급 기당첨·재당첨·중복 신청 제한을 모두 충족하나요?',
      help: rental
        ? '원문 1쪽에 해당하는 신청 제한이 없으면 예를 선택하세요.'
        : '원문 16~18쪽의 제한과 예외를 확인한 뒤 답하세요.',
    },
    {
      name: 'childUnderSeven',
      type: 'boolean',
      label: '공고 기준에 해당하는 6세 이하 자녀 또는 태아가 있나요?',
    },
    {
      name: 'dependentChildren',
      type: 'number',
      label: '공고 기준 미성년 자녀 수 (태아·입양 포함)',
      help: '해당 자녀가 없으면 0을 입력하세요. 재혼·예비신혼부부의 자녀 인정 범위는 배점표를 확인하세요.',
    },
    {
      name: 'relief',
      type: 'select',
      label: '출산가구 완화 적용 자녀 수',
      help: '2023-03-28 이후 출생·입양 또는 기준일 당시 태아가 있으면 원문의 세대·증빙 조건에 따라 기존 자녀를 합산할 수 있습니다.',
      options: [
        ['0', '완화 대상 아님'],
        ['1', '1명 · 10%p 완화'],
        ['2', '2명 이상 · 20%p 완화'],
      ],
    },
    { name: 'householdSize', type: 'number', min: 1, label: '공고 기준 가구원 수' },
    {
      name: 'monthlyIncome',
      type: 'number',
      label: '공고 기준 세대 월평균소득 합계 (원)',
      help: '공고에서 정한 모든 세대원의 근로·사업·재산·기타소득을 합산한 금액입니다. 소득이 없으면 0을 입력하세요.',
    },
    {
      name: 'dualIncome',
      type: 'boolean',
      label: '공고 기준으로 신청자와 배우자 모두 소득이 있나요?',
      help: rental ? undefined : '두 사람 모두 근로소득 또는 사업소득이 있는 경우 해당합니다.',
    },
    { name: 'assets', type: 'number', label: '공고 기준 세대 총자산 (원)' },
    { name: 'payments', type: 'number', label: '신청자 청약저축 납입 인정 횟수' },
    {
      name: 'residenceProvince',
      type: 'select',
      label: '신청자 거주 시·도',
      options: Object.keys(regions).map((name) => [name, name]),
    },
  );
  if (rental)
    fields.push(
      {
        name: 'newborn',
        type: 'boolean',
        label: '2024-11-19 이후 출생·입양한 자녀 또는 태아가 있나요?',
      },
      {
        name: 'supportedSingleParent',
        type: 'boolean',
        label: '공고에서 정한 지원대상 한부모가족인가요?',
      },
      {
        name: 'benefit',
        type: 'select',
        label: '신청자 수급·차상위 해당 여부',
        options: [
          ['recipient', '생계·의료·주거·교육급여 수급자'],
          ['nearPoor', '차상위계층'],
          ['none', '해당 없음'],
        ],
      },
      { name: 'car', type: 'number', label: '공고 기준 자동차가액 (원)' },
      {
        name: 'residenceDistrict',
        type: 'select',
        label: '신청자 거주 시·군',
        options: [
          ...regions['경기도'].map((name): [string, string] => [name, name]),
          ['other', '경기도 외 또는 기타'],
        ],
      },
      {
        name: 'districtSince',
        type: 'date',
        label: '해당 시·군 연속 거주 시작일',
        help: '전출·등록 말소 이력이 있으면 마지막 재전입·재등록일부터 계산합니다.',
      },
      {
        name: 'disability',
        type: 'boolean',
        label: '신청자 또는 원문에 해당하는 배우자가 장애 등록됐나요?',
      },
      { name: 'senior', type: 'boolean', label: '세대에 등록된 65세 이상 직계존속을 부양하나요?' },
    );
  else
    fields.push(
      {
        name: 'remarriageBand',
        type: 'select',
        label: '동일 배우자와 재혼한 경우 합산 혼인기간',
        help: '재혼하지 않았다면 혼인신고일만 입력하세요.',
        options: [
          ['upToTwo', '2년 이내'],
          ['upToSeven', '2년 초과 7년 이내'],
          ['overSeven', '7년 초과'],
        ],
      },
      { name: 'childUnderThree', type: 'boolean', label: '만 3세 미만 자녀 또는 태아가 있나요?' },
      {
        name: 'saleResidenceEligible',
        type: 'boolean',
        label: '수도권 거주 요건을 충족하거나 장기복무군인 예외에 해당하나요?',
        help: '원문 16~18쪽의 거주 범위와 국외 체류를 확인하세요.',
      },
      {
        name: 'saleRegionPriority',
        type: 'select',
        label: '본청약 신규 신청자의 지역우선 구간',
        help: '원문 10쪽의 등본·연속 거주·해외체류 기준과 장기복무 예외를 확인하세요.',
        options: [
          ['ansan', '안산시 1년 이상 또는 국방부 추천 25년 이상 장기복무 예외'],
          ['gyeonggi', '경기도 6개월 이상'],
          ['metro', '기타 수도권 또는 10년 이상 장기복무 예외'],
        ],
      },
      {
        name: 'subscriptionSixMonths',
        type: 'boolean',
        label: '청약통장 가입 후 6개월이 지났나요?',
      },
      { name: 'provinceSince', type: 'date', label: '경기도 연속 거주 시작일' },
      {
        name: 'homelessScoreSince',
        type: 'date',
        allowNone: true,
        label: '배점용 무주택기간 시작일',
        help: '만 30세 또는 그 전에 혼인했다면 최초 혼인신고일부터 계산합니다. 세대원 전원의 연속 무주택기간이 적용됩니다.',
      },
    );
  return fields;
}

export function parseHousingEligibilityAnswers(
  form: FormData,
  kind: 'rental' | 'sale',
  asOf: string,
) {
  const answers: Record<string, string | boolean | number> = {};
  for (const field of housingEligibilityFields(kind)) {
    const value = form.get(field.name);
    if (typeof value !== 'string' || !value) continue;
    switch (field.type) {
      case 'boolean':
        if (value === 'yes' || value === 'no') answers[field.name] = value === 'yes';
        break;
      case 'number': {
        const amount = Number(value);
        if (/^\d+$/.test(value) && Number.isSafeInteger(amount) && amount >= (field.min ?? 0))
          answers[field.name] = amount;
        break;
      }
      case 'select':
        if (field.options.some(([key]) => key === value))
          answers[field.name] = field.name === 'relief' ? Number(value) : value;
        break;
      case 'date': {
        if (field.allowNone && value === 'none') {
          answers[field.name] = value;
          break;
        }
        const date = new Date(`${value}T00:00:00Z`);
        if (
          /^\d{4}-\d{2}-\d{2}$/.test(value) &&
          value <= asOf &&
          !Number.isNaN(date.getTime()) &&
          date.toISOString().startsWith(value)
        )
          answers[field.name] = value;
        break;
      }
    }
  }
  return answers as HousingEligibilityAnswers;
}
