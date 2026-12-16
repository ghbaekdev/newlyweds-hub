import assert from 'node:assert/strict';
import test from 'node:test';

import { planAlerts } from './planAlerts.ts';

const today = '2026-12-16';
const settings = {
  opens: true,
  closes: true,
  winners: true,
  matches: true,
  matches_enabled_on: '2026-12-10',
};
const base = {
  key: 'rent-1',
  href: '/housing/rent-1',
  title: '서초 행복주택',
  opensOn: null,
  closesOn: null,
  winnersOn: null,
  announcedOn: null,
  saved: true,
  matches: false,
  datesReliable: true,
  detailReady: true,
};
const fresh = {
  ...base,
  saved: false,
  matches: true,
  opensOn: '2026-12-20',
  closesOn: '2026-12-25',
  announcedOn: '2026-12-15',
};
const plan = (notices, extra = {}) =>
  planAlerts({ today, settings, notices, sent: [], currentKey: (slug) => slug, ...extra });
const kinds = (fields, extra) => plan([{ ...base, ...fields }], extra).map(({ kind }) => kind);
const sentRow = (fields) => ({
  notice_slug: 'rent-1',
  kind: 'closes',
  target_on: '2026-12-19',
  sent_at: '2026-12-01T08:00:00Z',
  ...fields,
});

test('announces the opening on the day and one day late', () => {
  assert.deepEqual(kinds({ opensOn: '2026-12-16' }), ['opens']);
  assert.deepEqual(kinds({ opensOn: '2026-12-15' }), ['opens']);
  assert.deepEqual(kinds({ opensOn: '2026-12-14' }), []);
  assert.deepEqual(kinds({ opensOn: '2026-12-17' }), []);
  assert.deepEqual(kinds({ opensOn: '2026-12-15', closesOn: '2026-12-15' }), []);
});

test('warns from three days to one day before closing', () => {
  for (const closesOn of ['2026-12-19', '2026-12-18', '2026-12-17'])
    assert.deepEqual(kinds({ closesOn }), ['closes'], closesOn);
  for (const closesOn of ['2026-12-20', '2026-12-16', '2026-12-15'])
    assert.deepEqual(kinds({ closesOn }), [], closesOn);
});

test('announces winners on the day and one day late', () => {
  assert.deepEqual(kinds({ winnersOn: '2026-12-16' }), ['winners']);
  assert.deepEqual(kinds({ winnersOn: '2026-12-15' }), ['winners']);
  assert.deepEqual(kinds({ winnersOn: '2026-12-14' }), []);
});

test('sends schedule alerts only for saved notices with reliable dates', () => {
  const dates = { opensOn: '2026-12-16', closesOn: '2026-12-18', winnersOn: '2026-12-16' };
  assert.deepEqual(kinds(dates), ['opens', 'closes', 'winners']);
  assert.deepEqual(kinds({ ...dates, saved: false }), []);
  assert.deepEqual(kinds({ ...dates, datesReliable: false }), []);
});

test('alerts about a new matching notice that can still be applied for', () => {
  assert.deepEqual(kinds(fresh), ['matches']);
  assert.deepEqual(kinds({ ...fresh, closesOn: today }), ['matches']);
  assert.deepEqual(kinds({ ...fresh, closesOn: null }), ['matches']);
  assert.deepEqual(kinds({ ...fresh, opensOn: '2026-12-11', closesOn: '2026-12-15' }), []);
  assert.deepEqual(kinds({ ...fresh, opensOn: '2026-12-11', closesOn: null }), []);
  assert.deepEqual(kinds({ ...fresh, matches: false }), []);
});

test('counts notices posted from the day the alert was turned on', () => {
  assert.deepEqual(kinds({ ...fresh, announcedOn: '2026-12-10' }), ['matches']);
  assert.deepEqual(kinds({ ...fresh, announcedOn: '2026-12-09' }), []);
  assert.deepEqual(kinds({ ...fresh, announcedOn: null }), []);
});

test('waits two days for the rental detail before matching on region alone', () => {
  assert.deepEqual(kinds({ ...fresh, detailReady: false }), []);
  assert.deepEqual(kinds({ ...fresh, detailReady: false, announcedOn: '2026-12-14' }), ['matches']);
});

test('skips the kinds that are turned off', () => {
  const all = {
    ...fresh,
    saved: true,
    opensOn: '2026-12-16',
    closesOn: '2026-12-18',
    winnersOn: '2026-12-16',
  };
  assert.deepEqual(kinds(all), ['opens', 'closes', 'winners', 'matches']);
  for (const kind of ['opens', 'closes', 'winners', 'matches'])
    assert.ok(!kinds(all, { settings: { ...settings, [kind]: false } }).includes(kind));
});

test('does not repeat an alert, but alerts again when the date was corrected', () => {
  assert.deepEqual(kinds({ closesOn: '2026-12-19' }, { sent: [sentRow()] }), []);
  assert.deepEqual(kinds({ closesOn: '2026-12-18' }, { sent: [sentRow()] }), ['closes']);
  assert.deepEqual(
    kinds(fresh, { sent: [sentRow({ kind: 'matches', target_on: '1970-01-01' })] }),
    [],
  );
});

test('recognises a notice that was sent under its old key', () => {
  const sent = [sentRow({ notice_slug: 'rent-0', kind: 'matches', target_on: '1970-01-01' })];
  const currentKey = (slug) => (slug === 'rent-0' ? 'rent-1' : slug);
  assert.deepEqual(kinds(fresh, { sent, currentKey }), []);
});

test('sends one alert of a kind per Korean day', () => {
  const other = { notice_slug: 'rent-7' };
  const closing = { closesOn: '2026-12-18' };
  // 한국 시각 12월 16일 01:00
  const earlyToday = sentRow({ ...other, sent_at: '2026-12-15T16:00:00Z' });
  assert.deepEqual(kinds(closing, { sent: [earlyToday] }), []);
  const yesterday = sentRow({ ...other, sent_at: '2026-12-15T14:59:00Z' });
  assert.deepEqual(kinds(closing, { sent: [yesterday] }), ['closes']);
  assert.deepEqual(kinds({ opensOn: today }, { sent: [earlyToday] }), ['opens']);
});

test('bundles a kind with the most pressing notice first', () => {
  const [closes] = plan([
    { ...base, key: 'a', closesOn: '2026-12-19' },
    { ...base, key: 'b', closesOn: '2026-12-17' },
  ]);
  assert.deepEqual(
    closes.items.map(({ key, targetOn }) => [key, targetOn]),
    [
      ['b', '2026-12-17'],
      ['a', '2026-12-19'],
    ],
  );
  const [matches] = plan([
    { ...fresh, key: 'a', announcedOn: '2026-12-12' },
    { ...fresh, key: 'b', announcedOn: '2026-12-15' },
  ]);
  assert.deepEqual(
    matches.items.map(({ key, targetOn }) => [key, targetOn]),
    [
      ['b', '1970-01-01'],
      ['a', '1970-01-01'],
    ],
  );
});
