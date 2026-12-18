import assert from 'node:assert/strict';
import test from 'node:test';

import { toICalendar } from './toICalendar.ts';

const event = {
  uid: 'u1@zipalim.app',
  on: '2026-12-31',
  summary: '접수 마감 · 제목',
  description: '서울\nhttps://zipalim.app/h',
  url: 'https://zipalim.app/h',
};
const lines = (text) => text.split('\r\n');

test('종일 일정 하나를 낸다', () => {
  const text = toICalendar({
    name: '내집알림 관심 공고',
    events: [event],
    now: Date.UTC(2026, 11, 18, 1, 2, 3),
  });
  assert.equal(text.endsWith('END:VCALENDAR\r\n'), true);
  for (const line of [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//zipalim//calendar-feed//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:내집알림 관심 공고',
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
    'UID:u1@zipalim.app',
    'DTSTAMP:20261218T010203Z',
    'DTSTART;VALUE=DATE:20261231',
    'DTEND;VALUE=DATE:20270101',
    'SUMMARY:접수 마감 · 제목',
    'DESCRIPTION:서울\\nhttps://zipalim.app/h',
    'URL:https://zipalim.app/h',
    'TRANSP:TRANSPARENT',
  ])
    assert.equal(lines(text).includes(line), true, line);
  assert.equal(text.includes('VALARM'), false);
});
test('특수 문자를 이스케이프한다', () => {
  const text = toICalendar({ name: 'n', events: [{ ...event, summary: 'a,b;c\\d\ne' }], now: 0 });
  assert.equal(lines(text).includes('SUMMARY:a\\,b\\;c\\\\d\\ne'), true);
});
test('줄바꿈 외의 제어 문자는 지운다', () => {
  const text = toICalendar({
    name: 'n',
    events: [{ ...event, summary: 'a\tb\u0007c\nd' }],
    now: 0,
  });
  assert.equal(lines(text).includes('SUMMARY:abc\\nd'), true);
});
test('75바이트를 넘으면 글자를 가르지 않고 접는다', () => {
  const summary = '가'.repeat(60);
  const text = toICalendar({ name: 'n', events: [{ ...event, summary }], now: 0 });
  for (const line of lines(text)) assert.equal(Buffer.byteLength(line) <= 75, true);
  assert.equal(text.includes('\uFFFD'), false);
  assert.equal(text.replaceAll('\r\n ', '').includes(`SUMMARY:${summary}`), true);
});
test('일정이 없어도 올바른 캘린더다', () => {
  const text = toICalendar({ name: 'n', events: [], now: 0 });
  assert.equal(text.includes('BEGIN:VEVENT'), false);
  assert.equal(lines(text)[0], 'BEGIN:VCALENDAR');
});
