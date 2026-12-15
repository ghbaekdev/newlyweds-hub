import assert from 'node:assert/strict';
import test from 'node:test';

import { NoticeTone, noticeTone } from './noticeTone.ts';

test('기관마다 다른 유형 이름을 같은 색 묶음으로 모은다', () => {
  const tone = (typeLabel) => noticeTone({ typeLabel });
  assert.equal(tone('행복주택(신혼희망)'), NoticeTone.HAPPY);
  assert.equal(tone('매입임대주택'), NoticeTone.PURCHASE);
  for (const label of ['국민임대', '영구임대주택', '통합공공임대', '6년 공공임대주택']) {
    assert.equal(tone(label), NoticeTone.PUBLIC_RENTAL, label);
  }
  assert.equal(tone('장기안심주택'), NoticeTone.JEONSE);
  assert.equal(tone('공공분양'), NoticeTone.PUBLIC_SALE);
  assert.equal(tone('신혼희망타운'), NoticeTone.NEWLYWED_TOWN);
  assert.equal(tone('민영'), NoticeTone.PRIVATE_SALE);
  assert.equal(tone('수요자맞춤형'), NoticeTone.OTHER);
  assert.equal(tone(null), NoticeTone.OTHER);
});
