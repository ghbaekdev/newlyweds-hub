import assert from 'node:assert/strict';
import test from 'node:test';

import {
  encodeGuestValue,
  readGuestDraft,
  readGuestProfile,
  toGuestProfile,
} from './guestConditions.ts';

const profile = {
  desired_regions: ['서울특별시', '경기도|수원시'],
  applicant_residence_province: '서울특별시',
  applicant_residence_district: '마포구',
  applicant_residence_since: '2022-03-01',
  partner_residence_province: null,
  partner_residence_district: null,
  partner_residence_since: null,
  marriage_status: 'prospective',
  marriage_registered_on: null,
  household_size: 2,
  housing_conditions: { assessedHouseholdIncomeKrw: 4_500_000, children: [] },
};

test('an applied profile survives the cookie round trip', () => {
  assert.deepEqual(readGuestProfile(encodeGuestValue(profile)), profile);
});

test('a profile without housing answers is read without that key', () => {
  const rest = { ...profile };
  delete rest.housing_conditions;
  assert.deepEqual(toGuestProfile({ ...rest, housing_conditions: null }), rest);
  assert.deepEqual(toGuestProfile(rest), rest);
});

test('values the form would not accept read as no profile', () => {
  for (const change of [
    { desired_regions: '서울특별시' },
    { desired_regions: ['없는도'] },
    { desired_regions: ['서울특별시|'] },
    { applicant_residence_province: '서울특별시', applicant_residence_district: '수원시' },
    { applicant_residence_province: null, applicant_residence_district: '마포구' },
    { applicant_residence_since: '2022-02-30' },
    { marriage_status: 'single' },
    { marriage_registered_on: '<script>' },
    { household_size: 0 },
    { household_size: '2' },
    { housing_conditions: { unknownKey: 1 } },
    { housing_conditions: { assessedHouseholdIncomeKrw: -1 } },
  ]) {
    assert.equal(toGuestProfile({ ...profile, ...change }), null, JSON.stringify(change));
  }
  for (const value of [null, undefined, [], 'text', 3]) assert.equal(toGuestProfile(value), null);
});

test('a broken or missing cookie reads as nothing', () => {
  for (const cookie of [undefined, '', '!!!', 'eyJ', 'a'.repeat(5000)]) {
    assert.equal(readGuestProfile(cookie), null);
    assert.deepEqual(readGuestDraft(cookie), { version: null, draft: null });
  }
});

test('a draft keeps its version, also after it is cleared', () => {
  const version = '0b0f4a52-6d0c-4f7e-9d59-0c7f0c2b8a11';
  const draft = { patch: { desired_regions: ['서울특별시'] }, nextStep: 1 };
  assert.deepEqual(readGuestDraft(encodeGuestValue({ version, draft })), { version, draft });
  assert.deepEqual(readGuestDraft(encodeGuestValue({ version, draft: null })), {
    version,
    draft: null,
  });
});

test('a draft with the wrong shape is dropped with its version', () => {
  const version = '0b0f4a52-6d0c-4f7e-9d59-0c7f0c2b8a11';
  for (const value of [
    { version: 'not-a-uuid', draft: null },
    { version, draft: [] },
    { version, draft: { patch: null, nextStep: 1 } },
    { version, draft: { patch: {}, nextStep: -1 } },
    { version, draft: { patch: {}, nextStep: '1' } },
  ]) {
    assert.deepEqual(readGuestDraft(encodeGuestValue(value)), { version: null, draft: null });
  }
});

test('a value too long for one cookie is refused', () => {
  assert.equal(encodeGuestValue({ text: '가'.repeat(1500) }), null);
  assert.equal(typeof encodeGuestValue({ text: '가'.repeat(100) }), 'string');
});
