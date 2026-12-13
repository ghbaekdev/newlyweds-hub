import assert from 'node:assert/strict';
import test from 'node:test';

import { desiredDistricts, toDesiredRegions } from './desiredRegions.ts';

test('a 구 reads as its 시·도, a 시·군 stays, each once', () => {
  assert.deepEqual(
    toDesiredRegions([
      '서울특별시|도봉구',
      '서울특별시|노원구',
      '경기도',
      '경기도|고양시',
      '경기도|가평군',
      '부산광역시|해운대구',
      '부산광역시|기장군',
      '전남광주통합특별시|광산구',
      '전남광주통합특별시|순천시',
    ]),
    [
      '서울특별시',
      '경기도',
      '경기도|고양시',
      '경기도|가평군',
      '부산광역시',
      '부산광역시|기장군',
      '전남광주통합특별시',
      '전남광주통합특별시|순천시',
    ],
  );
  assert.deepEqual(toDesiredRegions([]), []);
});

test('only 시·군 can be chosen under a 시·도', () => {
  assert.deepEqual(desiredDistricts('서울특별시'), []);
  assert.deepEqual(desiredDistricts('세종특별자치시'), []);
  assert.ok(desiredDistricts('경기도').includes('고양시'));
  assert.ok(desiredDistricts('경기도').includes('가평군'));
  assert.deepEqual(desiredDistricts('부산광역시'), ['기장군']);
  assert.ok(desiredDistricts('전남광주통합특별시').every((name) => !name.endsWith('구')));
  assert.deepEqual(desiredDistricts('없는도'), []);
});
