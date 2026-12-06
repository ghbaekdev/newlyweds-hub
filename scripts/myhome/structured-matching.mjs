const text = { type: 'string' };
const integer = { type: 'integer' };
const optionalText = { type: ['string', 'null'] };
const optionalInteger = { type: ['integer', 'null'] };
const choice = (...values) => ({ type: 'string', enum: values });
const context = { routeIds: { type: 'array', items: text }, page: integer, evidence: text };
export const structuredInputVersion = 4;

export function isStructuredField(field) {
  return Object.hasOwn(structuredMatchingFields, field);
}
const householdType = choice(
  'all',
  'newlyweds',
  'engaged',
  'single_parent',
  'supported_single_parent',
  'married_with_child',
  'newborn',
  'vulnerable',
  'other',
);

export const structuredMatchingFields = {
  ...publicDetailFields(),
  qualification: {
    householdType,
    category: choice(
      'family',
      'homeownership',
      'residence',
      'income',
      'assets',
      'subscription',
      'accessibility',
      'verification_exemption',
      'restriction',
      'evidence',
      'other',
    ),
    condition: text,
    ...context,
  },
  incomeLimits: {
    householdType,
    employment: choice('single_or_default', 'dual_income', 'all', 'other'),
    householdSize: integer,
    eligibleChildren: optionalInteger,
    limitPercent: optionalInteger,
    limitKrw: optionalInteger,
    qualifier: optionalText,
    ...context,
  },
  assetLimits: {
    householdType,
    eligibleChildren: optionalInteger,
    totalAssetKrw: optionalInteger,
    vehicleKrw: optionalInteger,
    qualifier: optionalText,
    ...context,
  },
  stages: {
    stage: choice(
      'announcement',
      'application',
      'document_selection',
      'document_submission',
      'verification',
      'result',
      'contract',
      'move_in',
      'other',
    ),
    label: text,
    startsAt: optionalText,
    endsAt: optionalText,
    channel: optionalText,
    relativeRule: optionalText,
    dateEvidence: optionalText,
    timeEvidence: optionalText,
    ...context,
  },
};

function publicDetailFields() {
  const unit = { unit: text, audience: text };
  return {
    overview: { label: text, value: text, ...context },
    supply: { ...unit, quantity: integer, area: optionalText, ...context },
    rentTerms: {
      ...unit,
      condition: text,
      depositKrw: integer,
      monthlyRentKrw: integer,
      contractKrw: optionalInteger,
      balanceKrw: optionalInteger,
      ...context,
    },
    saleTerms: {
      ...unit,
      priceKrw: integer,
      paymentSchedule: optionalText,
      ...context,
    },
    selection: { audience: text, label: text, condition: text, ...context },
    documents: { audience: text, label: text, condition: optionalText, ...context },
    instructions: {
      category: choice('application', 'restriction', 'tenancy'),
      audience: text,
      label: text,
      instruction: text,
      ...context,
    },
  };
}
