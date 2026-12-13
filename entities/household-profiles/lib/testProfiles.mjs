const home = { applicant_residence_province: '경기도', applicant_residence_district: '하남시' };
export const asOf = '2026-12-13';
export const prospective = {
  ...home,
  marriage_status: 'prospective',
  marriage_registered_on: null,
  housing_conditions: { applicantBirthYear: 1996, partnerBirthYear: 1997 },
};
export const married = {
  ...home,
  marriage_status: 'married',
  marriage_registered_on: '2023-12-01',
  housing_conditions: { applicantBirthYear: 1993, partnerBirthYear: 1994 },
};
export const singleYouth = {
  ...home,
  marriage_status: 'other',
  marriage_registered_on: null,
  housing_conditions: {
    applicantBirthYear: 1997,
    currentHousing: 'monthly_rent',
    employmentStatus: 'job_seeking',
  },
};
export const singleOlder = {
  ...home,
  marriage_status: 'other',
  marriage_registered_on: null,
  housing_conditions: { applicantBirthYear: 1985, children: [{ bornOn: '2020-03' }] },
};
