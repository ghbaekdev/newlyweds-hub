import assert from 'node:assert/strict';
import test from 'node:test';

import { barPlace, barTitle } from './barText.ts';

test('공고마다 붙는 앞뒤 말을 뺀다', () => {
  const cases = {
    '[정정공고]하남풍산3단지 국민임대 예비입주자 모집': '하남풍산3단지 국민임대',
    '[서울지역본부] 26년 4차 청년 매입임대주택 예비입주자 모집공고': '4차 청년 매입임대주택',
    '[서울지역본부] 26년 4차 기숙사형 청년주택 예비입주자 모집 공고': '4차 기숙사형 청년주택',
    '(남양주)남광신우부영7 장기전세주택 입주자 및 예비입주자 모집': '남광신우부영7 장기전세주택',
    '서울가좌,휘경 행복주택 예비입주자 모집공고(2026.11.30)': '서울가좌,휘경 행복주택',
    '2026-2차 신내의료안심주택 잔여세대 입주자 모집공고(26. 11. 30.)':
      '2026-2차 신내의료안심주택 잔여세대',
    '시흥 은계 에피트(조합원 취소분)(2회차)': '시흥 은계 에피트(조합원 취소분)(2회차)',
    '[정정공고]20261207_부천시 행복주택 예비입주자 모집공고': '부천시 행복주택',
    '서초 롯데캐슬(본청약)': '서초 롯데캐슬(본청약)',
  };
  for (const [title, expected] of Object.entries(cases)) assert.equal(barTitle(title), expected);
});

test('남는 글자가 없으면 지우지 않는다', () => {
  assert.equal(barTitle('[공고]'), '[공고]');
  assert.equal(barTitle('[인천] 예비입주자 모집공고'), '예비입주자 모집공고');
});

test('연도만 빼고 임대 기간은 남긴다', () => {
  for (const term of ['10년', '20년', '30년', '50년']) {
    assert.equal(barTitle(`[정정공고] 2026년 ${term} 공공임대주택`), `${term} 공공임대주택`);
  }
  for (const year of ['2026년', '2026년도', '26년', '26년도', '2030년', "'26년", '2026']) {
    assert.equal(barTitle(`${year} 행복주택`), '행복주택', year);
  }
});

test('시도 이름을 줄인다', () => {
  assert.equal(barPlace('서울특별시 강동구 외 17곳'), '서울 강동구 외 17곳');
  assert.equal(barPlace('경기도 하남시'), '경기 하남시');
  assert.equal(barPlace('세종특별자치시'), '세종');
  assert.equal(barPlace('부산 서구 서대신동3가'), '부산 서구 서대신동3가');
});
