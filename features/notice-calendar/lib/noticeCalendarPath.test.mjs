import assert from 'node:assert/strict';
import test from 'node:test';

import { noticeCalendarPath } from './noticeCalendarPath.ts';

const today = '2026-12-15';

test('접수 중이면 마감일, 접수 전이면 시작일, 마감했으면 마감일', () => {
  assert.equal(
    noticeCalendarPath({ opensOn: '2026-12-10', closesOn: '2026-12-20' }, today),
    '/calendar?date=2026-12-20',
  );
  assert.equal(
    noticeCalendarPath({ opensOn: '2027-01-05', closesOn: '2027-01-09' }, today),
    '/calendar?month=2027-01&date=2027-01-05',
  );
  assert.equal(
    noticeCalendarPath({ opensOn: '2026-11-01', closesOn: '2026-11-10' }, today),
    '/calendar?month=2026-11&date=2026-11-10',
  );
  assert.equal(
    noticeCalendarPath({ opensOn: '2026-12-18', closesOn: null }, today),
    '/calendar?date=2026-12-18',
  );
  assert.equal(noticeCalendarPath({ opensOn: null, closesOn: null }, today), null);
});

test('마감일만 있고 미래이면 마감일', () => {
  assert.equal(
    noticeCalendarPath({ opensOn: null, closesOn: '2026-12-22' }, today),
    '/calendar?date=2026-12-22',
  );
});

test('날짜가 오늘이면 쿼리 없이 /calendar', () => {
  assert.equal(
    noticeCalendarPath({ opensOn: '2026-12-10', closesOn: '2026-12-15' }, today),
    '/calendar',
  );
});
