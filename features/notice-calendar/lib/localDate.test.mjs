import assert from 'node:assert/strict';
import test from 'node:test';

import { toDateText, toLocalDate } from './localDate.ts';

test('날짜 글자를 그 기기의 같은 날로 바꾸고 되돌린다', () => {
  for (const text of ['2026-12-15', '2027-01-01', '2028-02-29', '2026-12-31']) {
    const date = toLocalDate(text);
    assert.equal(date.getDate(), Number(text.slice(8)));
    assert.equal(toDateText(date), text);
  }
});
