import assert from 'node:assert/strict';
import test from 'node:test';

import { HighlightSection } from '../model/types.ts';
import { DEFAULT_HEADLINE, homeHeadline } from './homeHeadline.ts';

const group = (section, total) => ({ section, items: [], total });

test('closing notices lead the headline', () => {
  assert.equal(
    homeHeadline([group(HighlightSection.CLOSING, 3), group(HighlightSection.OPENING, 2)]),
    '이번 주 마감하는 공고가 3건 있어요',
  );
});

test('opening notices come next, then new ones', () => {
  assert.equal(
    homeHeadline([group(HighlightSection.OPENING, 2), group(HighlightSection.NEW, 5)]),
    '이번 주 접수를 시작하는 공고가 2건 있어요',
  );
  assert.equal(homeHeadline([group(HighlightSection.NEW, 5)]), '새로 올라온 공고가 5건 있어요');
});

test('nothing to report falls back to the plain title', () => {
  assert.equal(homeHeadline([]), DEFAULT_HEADLINE);
  assert.equal(homeHeadline(null), DEFAULT_HEADLINE);
});
