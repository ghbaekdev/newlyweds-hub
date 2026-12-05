import assert from 'node:assert/strict';
import test from 'node:test';

import { matchHousingRoutes, MatchStatus, parseHousingBudget } from './matchHousingRoutes.ts';

const period = {
  group: '일반',
  opensOn: '2026-11-30',
  closesOn: '2026-12-02',
  opensAt: '10:00',
  closesAt: '16:00',
  sourcePage: 6,
};
const now = Date.parse('2026-12-01T12:00:00+09:00');
const region = '경기도|의왕시';
const base = { id: 'general', region, period, conditions: [], options: [], costsComplete: true };
const option = (id, depositKrw, monthlyRentKrw) => ({
  id,
  label: id,
  kind: '기본',
  depositKrw,
  monthlyRentKrw,
  page: 5,
});
const match = (routes, budget = {}, desired = [region], date = now, complete = true) =>
  matchHousingRoutes(routes, desired, budget, date, complete);

test('keeps deposit and monthly rent together within a route and cost row', () => {
  const routes = [
    { ...base, options: [option('low-deposit', 10, 30), option('low-rent', 30, 10)] },
  ];
  assert.equal(match(routes, { deposit: 10, monthlyRent: 10 }).status, MatchStatus.INELIGIBLE);
});

test('matches zero and inclusive boundaries and ignores an omitted cap', () => {
  const routes = [{ ...base, options: [option('zero-rent', 20, 0), option('unknown-rent', 20)] }];
  assert.equal(match(routes, { deposit: 20, monthlyRent: 0 }).option.id, 'zero-rent');
  assert.equal(
    match([{ ...base, options: [option('deposit-only', 20)] }], { deposit: 20 }).status,
    MatchStatus.ELIGIBLE,
  );
});

test('retains unknown costs and incomplete routes', () => {
  assert.equal(
    match([{ ...base, options: [option('unknown-rent', 20)] }], { monthlyRent: 10 }).status,
    MatchStatus.UNKNOWN,
  );
  assert.equal(
    match([{ ...base, options: [], costsComplete: false }], { deposit: 10 }).status,
    MatchStatus.UNKNOWN,
  );
  assert.equal(match([], {}, [region], now, false).status, MatchStatus.UNKNOWN);
});

test('does not transfer eligibility across regions, routes or schedules', () => {
  const unknown = { label: '주거약자 요건', status: MatchStatus.UNKNOWN, page: 6 };
  const routes = [
    { ...base, region: '경기도|수원시', options: [option('outside', 10, 10)] },
    { ...base, id: 'accessible', conditions: [unknown], options: [option('accessible', 10, 10)] },
    { ...base, options: [option('expensive', 30, 30)] },
  ];
  assert.equal(match(routes, { deposit: 10 }).status, MatchStatus.UNKNOWN);
  assert.equal(
    match([base], {}, [region], Date.parse('2026-12-02T16:00:01+09:00')).status,
    MatchStatus.CLOSED,
  );
});

test('validates numeric budget parameters without losing zero', async () => {
  const { parseHousingBudget } = await import('./matchHousingRoutes.ts');
  assert.deepEqual(parseHousingBudget({ deposit: '0', monthlyRent: '' }), {
    invalid: false,
    budget: { deposit: 0 },
  });
  for (const bad of ['-1', '1.25', '1e6', '9007199254740992', ['10', '20']])
    assert.equal(parseHousingBudget({ monthlyRent: bad }).invalid, true);
});

test('saved budget applies by default and preserves zero, one-time overrides and intentional blanks', () => {
  assert.deepEqual(parseHousingBudget({}, { deposit: 0, monthlyRent: 450000 }).budget, {
    deposit: 0,
    monthlyRent: 450000,
  });
  assert.deepEqual(
    parseHousingBudget(
      { deposit: '10000000', monthlyRent: '' },
      {
        deposit: 0,
        monthlyRent: 450000,
      },
    ).budget,
    { deposit: 10000000 },
  );
  assert.equal(parseHousingBudget({ deposit: '-1' }, { deposit: 0 }).invalid, true);
});

test('reports a proven budget excess even if household eligibility still needs confirmation', () => {
  const conditions = [{ label: '가구 소득', status: MatchStatus.UNKNOWN, page: 6 }];
  const result = match([{ ...base, conditions, options: [option('over-cap', 21, 0)] }], {
    deposit: 20,
  });
  assert.equal(result.status, MatchStatus.INELIGIBLE);
  assert.ok(result.reasons.some((reason) => reason.includes('예산 초과')));
});

test('distinguishes an unchecked rent option from missing household answers', () => {
  const conditions = [{ label: '가구 소득', status: MatchStatus.UNKNOWN, page: 6 }];
  const result = match(
    [{ ...base, conditions, options: [option('unknown-deposit', undefined, 0)] }],
    { deposit: 20 },
  );
  assert.equal(result.status, MatchStatus.UNKNOWN);
  assert.ok(result.reasons.some((reason) => reason.startsWith('임대조건 추가 확인 필요')));
  assert.ok(result.reasons.some((reason) => reason.startsWith('자격 추가 확인 필요')));
});
