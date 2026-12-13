import assert from 'node:assert/strict';
import test from 'node:test';

import { saleRegionMarks } from './saleRegionMarks.ts';

const household = (fields) => ({
  desired_regions: [],
  applicant_residence_province: null,
  partner_residence_province: null,
  ...fields,
});

test('marks a desired region down to the chosen district', () => {
  const goyang = household({ desired_regions: ['경기도|고양시'] });
  assert.deepEqual(saleRegionMarks(goyang, ['경기도|고양시']), ['희망 지역']);
  assert.deepEqual(saleRegionMarks(goyang, ['경기도|시흥시']), []);
  assert.deepEqual(saleRegionMarks(goyang, ['경기도']), []);
  assert.deepEqual(
    saleRegionMarks(household({ desired_regions: ['경상북도'] }), ['경상북도|영주시']),
    ['희망 지역'],
  );
});

test('marks the province where either partner lives', () => {
  const regions = ['전남광주통합특별시|북구'];
  const province = '전남광주통합특별시';
  for (const who of ['applicant', 'partner']) {
    const profile = household({ [`${who}_residence_province`]: province });
    assert.deepEqual(saleRegionMarks(profile, regions), ['거주 지역 공고']);
  }
  assert.deepEqual(
    saleRegionMarks(
      household({ desired_regions: [province], applicant_residence_province: province }),
      regions,
    ),
    ['희망 지역', '거주 지역 공고'],
  );
});

test('marks nothing without saved conditions', () => {
  assert.deepEqual(saleRegionMarks(null, ['경기도|고양시']), []);
});
