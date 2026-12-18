import type { FeedEvent } from '../model/types.ts';

const EOL = '\r\n';
const MAX_LINE_BYTES = 75;

/** CR·LF는 줄바꿈으로 남기고, 탭·벨 같은 나머지 제어 문자는 지운다 */
const CONTROL_CHARS = /[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/g;

const escapeText = (value: string) =>
  value
    .replaceAll(CONTROL_CHARS, '')
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\r\n', '\\n')
    .replaceAll('\n', '\\n')
    .replaceAll('\r', '\\n');

/** UTF-8 75바이트를 넘기지 않게, 글자 단위로 접는다. 이어지는 줄은 공백 하나로 시작한다 */
function fold(line: string) {
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > MAX_LINE_BYTES) {
      out.push(current);
      current = ' ';
      bytes = 1;
    }
    current += char;
    bytes += size;
  }
  out.push(current);
  return out.join(EOL);
}

const compactDate = (on: string) => on.replaceAll('-', '');

function nextDay(on: string) {
  const [year, month, day] = on.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

const stamp = (now: number) =>
  new Date(now)
    .toISOString()
    .replace(/\.\d{3}Z$/, 'Z')
    .replaceAll(/[-:]/g, '');

export function toICalendar(input: { name: string; events: FeedEvent[]; now: number }): string {
  const dtstamp = stamp(input.now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//zipalim//calendar-feed//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(input.name)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
  ];
  for (const event of input.events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${compactDate(event.on)}`,
      `DTEND;VALUE=DATE:${compactDate(nextDay(event.on))}`,
      `SUMMARY:${escapeText(event.summary)}`,
      `DESCRIPTION:${escapeText(event.description)}`,
      `URL:${event.url}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join(EOL) + EOL;
}
