# 청년 주거·생활비 혜택과 조건 저장 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 혜택 목록·조건 저장·맞춤 판정을 신혼부부에서 청년(미혼 1인 가구 포함)까지 넓힌다.

**Architecture:** `benefits`에 청년 관련도(`youth_relevance`)를 더해 한 테이블·한 목록에서 대상으로 나눈다. 청년 조건은 기존 `housing_conditions` jsonb에 새 키로 넣고, 조건 질문 끝에 청년 묶음(단계 10·11)을 붙여 단계 번호를 바꾸지 않는다. 판정은 검수 규칙이 없는 사업의 상태를 바꾸지 않고 "확인할 점"만 덧붙인다.

**Tech Stack:** Next.js 16 (App Router, `"use cache"`), TypeScript, Supabase, `node --test` (`.test.mjs`가 `.ts`를 직접 import), 보조금24 OpenAPI.

**Spec:** `docs/superpowers/specs/2026-12-13-youth-benefits-and-conditions-design.md`

## Global Constraints

- FSD 의존 방향 `app → views → widgets → features → entities → shared`. Props는 `type`, 컴포넌트는 `export default function`, `useMemo`/`useCallback` 금지, enum 대신 `const` 객체 + `as const`, 값 비교는 상수로(`=== BenefitRelevance.CORE`).
- 저장한 금액은 서버에서만 비교하고 링크에 넣지 않는다. 보증금·월세 금액은 저장하지 않는다.
- `household_profiles` 컬럼과 `write_household_condition_draft` 함수는 바꾸지 않는다. 새 답은 `housing_conditions`(8KB 제한)에 넣는다.
- 운영 DB 마이그레이션은 SQL Editor에서 파일 하나씩 적용한다. 이전 코드가 돌고 있을 때 적용돼도 깨지지 않아야 한다.
- 검수 규칙(`benefitRules`)이 없는 사업은 "부적합"으로 만들지 않는다.
- 기존 신혼 혜택 205건의 `relevance`·`category`·`source_hash`는 바뀌지 않는다.
- 부모(원가구) 소득은 저장하지 않는다. 기준은 "원가구 소득 중위 N% 이하인지 확인해 주세요"로만 보여준다.
- 운영 DB 마이그레이션 적용과 `load-benefits.mjs` 운영 실행은 사용자가 한다. 이 계획은 로컬 데이터 파일까지 만든다.
- 커밋 메시지 끝: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- 작업 위치: 워크트리 `.claude/worktrees/youth-benefits`, 브랜치 `feat/youth-benefits`. 원래 저장소 폴더에서 작업하지 않는다.
- 타입 검사는 `pnpm exec next typegen && pnpm exec tsc --noEmit`로 한다(`PageProps` 등 라우트 타입이 생성돼야 한다).

## Review Focus

1. **예전 초안을 이어 쓰는 사용자**: 리뷰 단계(예전 `nextStep` 10)에 멈춘 초안은 청년 대상이면 청년 묶음에서, 아니면 리뷰에서 다시 열려야 한다. → Task 6 `resumeConditionStep` 테스트.
2. **출생 연도를 고쳐 만 40세 이상이 된 미혼 사용자**: 남아 있던 청년 답이 지워지고 안내돼야 한다. → Task 6 테스트.
3. **청년 관련도만 `incidental`이고 신혼 관련도가 null인 사업**: 목록·맞춤 후보 어디에도 나오면 안 된다. → Task 1 `audienceRelevance`, Task 2 후보 테스트.
4. **`youth_relevance` 키가 없는 기존 정규화 행**: 검증·적재에서 null로 다뤄야 하고 오류가 나면 안 된다. → Task 4 `validateNormalized` 테스트.
5. **수집을 다시 돌릴 때 기존 원천**: 기존 205건의 `source_hash`가 다시 계산되면 검수 규칙이 "원문 재확인"으로 떨어진다. 기존 항목은 바이트 그대로 유지돼야 한다. → Task 4 `mergeSources` 테스트.

## 공통 테스트 고정값

Task 2, 6, 7, 8이 함께 쓰는 가상 사용자 네 명을 `entities/household-profiles/lib/testProfiles.mjs`에 둔다(Task 2에서 만든다). 기준일은 `2026-12-13`.

```js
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
```

---

### Task 1: 혜택 대상 모델, 스키마, 적재

**Files:**

- Modify: `entities/benefits/model/types.ts`
- Create: `entities/benefits/lib/benefitAudience.ts`, `entities/benefits/lib/benefitAudience.test.mjs`
- Create: `supabase/migrations/20261215000000_youth_benefits.sql`
- Modify: `entities/benefits/api/getBenefits.ts`, `scripts/load-benefits.mjs`

**Interfaces:**

- Produces (`model/types.ts`):
  - `BenefitAudience = { YOUTH: 'youth', NEWLYWED: 'newlywed' } as const`, `BenefitAudienceLabel` = `{ youth: '청년', newlywed: '신혼' }`
  - `BenefitCategory`에 `LIVING_COST: 'living_cost'`, `ASSET_BUILDING: 'asset_building'`, `EMPLOYMENT: 'employment'`; 라벨 `'생활비·수당'`, `'자산형성'`, `'구직·취업'`
  - `Benefit.relevance: BenefitRelevance | null`, `Benefit.youth_relevance: BenefitRelevance | null`
  - `YouthEligibility = { independent_required: boolean | null; parent_income_max_median_pct: number | null; employment: EmploymentStatus[] | null; sme_required: boolean | null }`, `Benefit.eligibility.youth?: YouthEligibility`. `EmploymentStatus`는 Task 5가 `entities/household-profiles/model/types.ts`에 만든다. Task 1에서 먼저 그 파일에 `EmploymentStatus` const를 추가해도 된다(값은 Task 5 참고).
- Produces (`lib/benefitAudience.ts`):
  - `audienceRelevance(benefit: Pick<Benefit,'relevance'|'youth_relevance'>, audience: BenefitAudience | null): BenefitRelevance | null` — audience가 null이면 두 값 중 높은 쪽(core > includes > incidental)
  - `isForAudience(benefit, audience: BenefitAudience): boolean` — 그 대상의 관련도가 core 또는 includes
  - `isNewlywedOnly(benefit): boolean` — `relevance === CORE`이고 청년 대상이 아님

- [x] **Step 1: 워크트리와 브랜치, 설계·계획 문서 커밋** (실행 준비 때 완료)

- [ ] **Step 2: 실패하는 테스트 작성** (`benefitAudience.test.mjs`)

```js
const row = (relevance, youth_relevance) => ({ relevance, youth_relevance });
test('overall relevance is the stronger of the two audiences', () => {
  assert.equal(audienceRelevance(row('includes', 'core'), null), 'core');
  assert.equal(audienceRelevance(row(null, 'incidental'), null), 'incidental');
  assert.equal(audienceRelevance(row(null, null), null), null);
  assert.equal(audienceRelevance(row('core', null), 'youth'), null);
});
test('audience membership needs core or includes', () => {
  assert.equal(isForAudience(row(null, 'includes'), 'youth'), true);
  assert.equal(isForAudience(row(null, 'incidental'), 'youth'), false);
  assert.equal(isForAudience(row('core', undefined), 'youth'), false); // 기존 행은 키가 없다
});
test('newlywed-only means core for newlyweds and not for youth', () => {
  assert.equal(isNewlywedOnly(row('core', null)), true);
  assert.equal(isNewlywedOnly(row('core', 'includes')), false);
  assert.equal(isNewlywedOnly(row('includes', null)), false);
});
```

- [ ] **Step 3: 실패 확인** — `node --test entities/benefits/lib/benefitAudience.test.mjs` → FAIL (모듈 없음)
- [ ] **Step 4: 타입과 `benefitAudience.ts` 구현**
- [ ] **Step 5: 마이그레이션 작성** (`20261215000000_youth_benefits.sql`)
  - `relevance` not null 해제, `youth_relevance text check (youth_relevance in ('core','includes','incidental'))` 추가
  - `benefits_has_audience check (relevance is not null or youth_relevance is not null)`
  - `benefits_category_check`를 지우고 새 카테고리 3개를 더해 다시 만든다
  - `benefits_youth_relevance_idx` 인덱스
  - 파일 첫 줄 주석: "새 코드 배포 전에 적용해도 된다. 청년 데이터 적재는 새 코드 배포 뒤에."
- [ ] **Step 6: `getBenefits` COLUMNS에 `youth_relevance`, `load-benefits.mjs`에 `youth_relevance: b.youth_relevance ?? null`, `relevance: b.relevance ?? null` 추가**
- [ ] **Step 7: 확인** — `node --test entities/benefits/lib/*.test.mjs` PASS, `pnpm exec next typegen && pnpm exec tsc --noEmit` 오류 없음
- [ ] **Step 8: 커밋** — `feat(benefits): add youth audience to the benefit model`

### Task 2: 맞춤 혜택 후보 규칙

**Files:**

- Create: `entities/household-profiles/lib/testProfiles.mjs` (위 고정값)
- Modify: `entities/benefits/lib/personalizedBenefits.ts:85-105` (`findBenefitCandidates`)
- Test: `entities/benefits/lib/personalizedBenefits.test.mjs`

**Interfaces:**

- Consumes: `audienceRelevance`, `isNewlywedOnly` (Task 1)
- Produces: `findBenefitCandidates` 시그니처 그대로. 규칙: 전체 관련도가 null이거나 incidental이면 제외. `profile.marriage_status === MarriageStatus.OTHER`이면 `isNewlywedOnly` 사업 제외. 모든 mode에 적용.

- [ ] **Step 1: 실패하는 테스트**

```js
const pool = [
  { ...item('newlywed-core', 'national', null, null), relevance: 'core', youth_relevance: null },
  { ...item('shared', 'national', null, null), relevance: 'core', youth_relevance: 'includes' },
  { ...item('general', 'national', null, null), relevance: 'includes', youth_relevance: null },
  { ...item('youth-only', 'national', null, null), relevance: null, youth_relevance: 'core' },
  {
    ...item('youth-noise', 'national', null, null),
    relevance: null,
    youth_relevance: 'incidental',
  },
];
const ids = (profile) =>
  findBenefitCandidates(pool, { mode: 'current', profile }).map(
    ({ benefit }) => benefit.service_id,
  );
test('single users lose only newlywed-only benefits', () => {
  assert.deepEqual(ids(singleYouth), ['shared', 'general', 'youth-only']);
  assert.deepEqual(ids(singleOlder), ['shared', 'general', 'youth-only']);
});
test('couples and unsaved status keep every audience', () => {
  for (const profile of [prospective, married, { ...married, marriage_status: null }])
    assert.deepEqual(ids(profile), ['newlywed-core', 'shared', 'general', 'youth-only']);
});
```

- [ ] **Step 2: 실패 확인** — `node --test entities/benefits/lib/personalizedBenefits.test.mjs` → 새 두 테스트 FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS(기존 테스트 포함)
- [ ] **Step 5: 커밋** — `feat(benefits): keep newlywed-only benefits away from single users`

### Task 3: 혜택 목록의 대상 필터와 문구

**Files:**

- Modify: `features/benefit-filters/ui/BenefitsBrowser.tsx`, `app/benefits/page.tsx`

**Interfaces:**

- Consumes: `audienceRelevance`, `isForAudience`, `BenefitAudience`, `BenefitAudienceLabel` (Task 1)

- [ ] **Step 1: 대상 선택 추가** — 상태 `audience: BenefitAudience | null`(기본 null = 전체). 검색창 아래 `ChoiceGroup`(전체·청년·신혼). `reset()`이 null로 되돌린다.
- [ ] **Step 2: 관련도 판정 교체** — 63·77·78행의 `b.relevance` 비교를 `audienceRelevance(b, audience)`로 바꾼다. null이거나 incidental이면 제외, `!includeBroad`면 core만. `localCount`는 `audienceRelevance(b, null)` 기준.
- [ ] **Step 3: 카드 표시** — 368행 "신혼 포함 일반"을 대상별로: 고른 대상이 있으면 그 대상의 includes일 때 `"{라벨} 포함 일반"`, 전체면 대상 배지(`isForAudience`가 참인 대상 라벨, 예: "청년 · 신혼").
- [ ] **Step 4: 문구** — 236행 "신혼 포함 일반 사업도" → "대상을 포함하는 일반 사업도", 280행 "신혼부부 대상 자체 사업" → "청년·신혼부부 대상 자체 사업". `app/benefits/page.tsx` 메타데이터: 제목 `'청년·신혼부부 지원 혜택'`, 설명 `'청년과 신혼부부가 받을 수 있는 주거·생활비 지원을 정부와 지자체별로 찾아보세요.'`
- [ ] **Step 5: 확인** — `pnpm exec next typegen && pnpm exec tsc --noEmit && pnpm lint` 통과. `pnpm dev` 후 `/benefits`에서 신혼을 고르면 지금 데이터 기준 목록 건수가 대상 선택 추가 전과 같다(브라우저로 확인).
- [ ] **Step 6: 커밋** — `feat(benefits): filter the benefit list by audience`

### Task 4: 청년 혜택 수집·검증·병합 스크립트

**Files:**

- Create: `scripts/benefits/gov24.mjs` (보조금24 호출: `fetchServiceList()`, `fetchDetail(id)`, `fetchConditions(id)`; `DATA_GO_KR_SERVICE_KEY` 사용, base `https://api.odcloud.kr/api/gov24/v3`)
- Create: `scripts/benefits/collect.mjs`, `scripts/benefits/collect.test.mjs`
- Create: `scripts/benefits/validate.mjs`, `scripts/benefits/validate.test.mjs`
- Create: `scripts/benefits/merge.mjs`, `scripts/benefits/merge.test.mjs`
- Create: `scripts/benefits/normalize-task.md`
- Modify: `scripts/load-benefits.mjs` (적재 전 `validateNormalized` 실행, 오류가 있으면 종료 코드 1), `docs/commands.md`, `docs/architecture.md` (Important Paths에 `scripts/benefits/`)

**Interfaces (모두 순수 함수, export):**

- `collect.mjs`
  - `isYouthCandidate(service: Gov24Service): boolean` — 서비스명·서비스목적요약·지원대상·선정기준·지원내용에 `/청년|만\s?(19|18)\s?세\s?(이상\s?)?[~∼\-]\s?(만\s?)?(34|39)\s?세/`가 있고, `서비스분야` ∈ {주거·자립, 생활안정, 고용·창업}이고, `지원유형`에 `현금` 또는 `이용권`이 있다
  - `toSource(service, detail, conditions): SourceRecord` — 기존 `benefits.sources.json` 항목과 같은 키(`service_id`, 상세 필드, `조건_연령: [JA0110, JA0111]`, `source_hash`)
  - `sourceHash(record): string` — `서비스명·지원대상·선정기준·지원내용·신청기한`을 `\n`으로 이어 sha256 앞 16자. 새 항목에만 쓴다
  - CLI: `node --env-file=.env.local scripts/benefits/collect.mjs` → 후보를 받아 `mergeSources`로 `data/benefits.sources.json`에 합치고 `.cache/benefits/youth-candidates.json`에 이번 후보 ID 목록을 쓴다. 끝에 추가·변경·유지·제외 건수 출력. 후보가 600건을 넘으면 파일을 쓰지 않고 종료 코드 2로 멈춘다(사용자 확인용).
- `merge.mjs`
  - `mergeSources(existing: SourceRecord[], fetched: SourceRecord[]): { sources, added, changed, kept }` — 기존 ID는 기존 항목을 바이트 그대로 유지(`changed`에는 해시가 달라진 ID만 기록), 새 ID만 추가
  - `mergeNormalized(existing: NormalizedBenefit[], batches: NormalizedBenefit[][]): NormalizedBenefit[]` — 새 ID는 추가. 기존 ID는 `youth_relevance`와 `eligibility.youth`만 덮어쓰고 나머지 필드는 그대로
  - CLI: `node scripts/benefits/merge.mjs .cache/benefits/normalized/*.json` → `data/benefits.normalized.json` 갱신 후 `validateNormalized` 실행, 이어서 대상·카테고리별 건수와 `parent_income_max_median_pct`가 있는 건수를 출력
- `validate.mjs`
  - `validateNormalized(rows: unknown[]): string[]` — 오류 문장 목록(빈 배열이면 통과). 검사: 필수 키, `relevance`·`youth_relevance` ∈ 열거값 또는 null/없음, 둘 다 null 금지, `category`·`benefit_type`·`level` 열거값(`entities/benefits/model/types.ts`와 같은 값을 스크립트 안에 둔다), `eligibility.youth` 형태, service_id 중복 금지

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// collect.test.mjs
test('picks youth cash and voucher services in housing, living and jobs fields', () => {
  const base = {
    서비스ID: '1',
    서비스명: '청년 월세 지원',
    서비스분야: '주거·자립',
    지원유형: '현금',
  };
  assert.equal(isYouthCandidate(base), true);
  assert.equal(isYouthCandidate({ ...base, 지원유형: '기타(교육)' }), false);
  assert.equal(isYouthCandidate({ ...base, 서비스분야: '농림축산어업' }), false);
  assert.equal(
    isYouthCandidate({ ...base, 서비스명: '주거비 지원', 지원대상: '만 19세~34세 무주택자' }),
    true,
  );
});
// merge.test.mjs
test('keeps existing sources byte for byte and reports changed hashes', () => {
  const old = { service_id: 'a', source_hash: 'old', 서비스명: '기존' };
  const { sources, added, changed } = mergeSources(
    [old],
    [
      { ...old, source_hash: 'new' },
      { service_id: 'b', source_hash: 'x' },
    ],
  );
  assert.deepEqual(sources[0], old);
  assert.deepEqual(added, ['b']);
  assert.deepEqual(changed, ['a']);
});
test('only adds youth fields to an existing normalized benefit', () => {
  const old = {
    service_id: 'a',
    relevance: 'core',
    category: 'housing_loan',
    eligibility: { age: { min: 19 } },
  };
  const [row] = mergeNormalized(
    [old],
    [
      [
        {
          service_id: 'a',
          relevance: null,
          category: 'other',
          youth_relevance: 'includes',
          eligibility: { youth: { sme_required: true } },
        },
      ],
    ],
  );
  assert.equal(row.relevance, 'core');
  assert.equal(row.category, 'housing_loan');
  assert.equal(row.youth_relevance, 'includes');
  assert.deepEqual(row.eligibility, { age: { min: 19 }, youth: { sme_required: true } });
});
// validate.test.mjs
test('accepts existing rows without youth_relevance', () => {
  assert.deepEqual(
    validateNormalized(JSON.parse(readFileSync('data/benefits.normalized.json', 'utf8'))),
    [],
  );
});
test('rejects a row with no audience and an unknown category', () => {
  const errors = validateNormalized([
    { ...validRow, relevance: null, youth_relevance: null, category: 'travel' },
  ]);
  assert.equal(errors.length, 2);
});
```

(`validRow`는 `data/benefits.normalized.json`의 첫 행을 복사해 쓴다.)

- [ ] **Step 2: 실패 확인** — `node --test scripts/benefits/*.test.mjs` → FAIL
- [ ] **Step 3: `collect.mjs`·`merge.mjs`·`validate.mjs`·`gov24.mjs` 구현.** CLI는 `import.meta.url === pathToFileURL(process.argv[1]).href`일 때만 실행(테스트 import 시 실행 방지)
- [ ] **Step 4: 통과 확인** — `node --test scripts/benefits/*.test.mjs` PASS
- [ ] **Step 5: `normalize-task.md` 작성.** 담을 것:
  - 입력: `data/benefits.sources.json`에서 `.cache/benefits/youth-candidates.json`의 ID들. 출력: 배치당 JSON 배열 하나를 `.cache/benefits/normalized/batch-N.json`에
  - 출력 형식: `data/benefits.normalized.json`의 기존 행과 같은 구조 + `youth_relevance`, `eligibility.youth`. 기존 신혼 행에 있는 ID는 `service_id`·`youth_relevance`·`eligibility.youth`만 낸다
  - `youth_relevance`: core = 청년만 대상, includes = 청년을 포함하는 일반 사업, incidental = 청년이 부수적으로 언급(예: 가산점). 신혼 관련도 `relevance`는 신혼 언급이 없으면 null
  - 카테고리: 주거는 기존 `housing_*`, 수당·생활비 → `living_cost`, 적금·계좌 매칭 → `asset_building`, 구직·취업 수당·장려금 → `employment`
  - 제외: 교육·상담·행사·창업 공간 등 돈이 들어오지 않는 사업 → 출력에서 빼고 `review.notes`로 남기지 않는다(목록에서 빠짐). 농림어업 종사자 전용 사업 제외
  - `eligibility.youth`: 원문에 있는 것만. 원가구 소득 기준은 중위소득 %로 `parent_income_max_median_pct`에. 모르면 null
  - 나이는 `age_min`/`age_max`에, 지원조건 `조건_연령`이 원문과 다르면 원문 우선
  - `review.confidence`와 `review.notes`는 기존 규칙 그대로
- [ ] **Step 6: `load-benefits.mjs`에 검증 연결, `docs/commands.md` "데이터 적재" 절 갱신** — 순서: ① 마이그레이션 `20261215000000` SQL Editor 적용 ② 새 코드 배포 ③ `collect.mjs` → 정규화 → `merge.mjs` ④ `load-benefits.mjs`
- [ ] **Step 7: 확인** — `node --test scripts/benefits/*.test.mjs` PASS, `node scripts/load-benefits.mjs`를 env 없이 실행하면 env 안내로 끝난다(검증은 env 확인 뒤에 실행되도록 순서를 둘 것)
- [ ] **Step 8: 커밋** — `feat(benefits): add youth benefit collection, validation and merge scripts`

### Task 5: 청년 혜택 데이터 채우기

데이터 작업이라 테스트 대신 검증 출력으로 확인한다.

- [ ] **Step 1: 수집** — `node --env-file=.env.local scripts/benefits/collect.mjs`. 기대: 후보 약 300건(2026-11-22 캐시로 센 값 315, 그중 기존 신혼 원천 57). 종료 코드 2(600건 초과)면 멈추고 사용자에게 건수를 보고한다.
- [ ] **Step 2: 정규화** — 후보를 50건씩 나눠 배치마다 새 서브에이전트에게 `scripts/benefits/normalize-task.md`와 배치 ID 목록을 준다. 배치는 서로 독립이라 병렬로 돌려도 된다.
- [ ] **Step 3: 병합·검증** — `node scripts/benefits/merge.mjs .cache/benefits/normalized/*.json`. 기대: 검증 오류 0, 기존 205건의 `relevance`·`category`가 그대로(병합 출력의 "기존 행 변경" 0).
- [ ] **Step 4: 보고** — 사용자에게 알린다: 대상·카테고리별 건수, 원가구 소득 기준이 있는 건수, 제외한 건수, 신뢰도 low 건수. 표본 검토용으로 카테고리마다 2건씩 이름·요약·자격을 보여준다.
- [ ] **Step 5: 커밋** — `data(benefits): add youth housing and living-cost benefits` (`data/benefits.sources.json`, `data/benefits.normalized.json`)

### Task 6: 청년 조건 값과 검증

**Files:**

- Modify: `entities/household-profiles/model/types.ts`, `entities/household-profiles/lib/parseHousingConditions.ts`
- Test: `entities/household-profiles/lib/parseHousingConditions.test.mjs`
- Modify: `features/household-profiles/lib/conditionSummary.ts`
- Test: `features/household-profiles/lib/conditionSummary.test.mjs`

**Interfaces:**

- Produces (`model/types.ts`):
  - `CurrentHousing = { MONTHLY_RENT: 'monthly_rent', JEONSE: 'jeonse', PARENTS: 'parents', OTHER: 'other' } as const`
  - `EmploymentStatus = { EMPLOYED: 'employed', JOB_SEEKING: 'job_seeking', STUDENT: 'student', FOUNDER: 'founder', OTHER: 'other' } as const`
  - `HousingConditions`에 `currentHousing?: CurrentHousing | null`, `employmentStatus?: EmploymentStatus | null`, `smeEmployee?: boolean | null`
- `parseHousingConditions`: 새 키는 열거값 또는 null, `smeEmployee`는 boolean 또는 null. `employmentStatus`가 null이 아니고 `employed`가 아닌데 `smeEmployee`가 null이 아니면 `undefined`(거부).
- `conditionSummary`: 값 라벨을 키별로 찾는다(`choices[key]?.[value]`). `marriage_status`의 `other`는 `'미혼'`, `currentHousing`은 월세·전세·부모님 집·그 외, `employmentStatus`는 재직·구직 중·학생·창업·그 외. 라벨: `currentHousing: '지금 사는 집'`, `employmentStatus: '하는 일'`, `smeEmployee: '중소기업 재직'`. `marriage_status` 라벨은 `'상황'`.

- [ ] **Step 1: 실패하는 테스트**

```js
test('accepts youth answers and rejects an SME answer for non-workers', () => {
  assert.deepEqual(
    parseHousingConditions({
      currentHousing: 'parents',
      employmentStatus: 'employed',
      smeEmployee: true,
    }),
    { currentHousing: 'parents', employmentStatus: 'employed', smeEmployee: true },
  );
  assert.equal(parseHousingConditions({ currentHousing: 'dorm' }), undefined);
  assert.equal(
    parseHousingConditions({ employmentStatus: 'student', smeEmployee: false }),
    undefined,
  );
});
// conditionSummary.test.mjs
test('labels each answer by its own question', () => {
  const values = (profile, step) => conditionSummary(profile, step).map(({ value }) => value);
  assert.deepEqual(values({ marriage_status: 'other' }, 1), ['미혼']);
  assert.deepEqual(values({ marriage_status: 'married' }, 1), ['혼인신고 함']);
});
```

- [ ] **Step 2: 실패 확인** — `node --test entities/household-profiles/lib/*.test.mjs features/household-profiles/lib/conditionSummary.test.mjs` → FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS
- [ ] **Step 5: 커밋** — `feat(conditions): add youth housing and work answers`

### Task 7: 청년 질문 묶음과 상황 전환

**Files:**

- Modify: `features/household-profiles/lib/conditionDraft.ts`
- Test: `features/household-profiles/lib/conditionDraft.test.mjs`
- Modify: `features/household-profiles/ui/HouseholdProfileForm.tsx`, `features/household-profiles/model/updateConditionDraft.ts`, `features/household-profiles/ui/ConditionReview.tsx`, `widgets/household-conditions/ui/AppliedConditionGroups.tsx` (`conditionGroups` → `conditionGroupsFor(profile)`)
- Modify: `features/household-profiles/ui/ConditionQuestionFields.tsx`, `features/household-profiles/ui/HousingConditionFields.tsx`

**Interfaces:**

- Consumes: Task 6 타입
- Produces (`conditionDraft.ts`):
  - `ConditionStep.YOUTH_HOUSING = 10`, `ConditionStep.YOUTH_WORK = 11`. `conditionQuestions[10] = { title: '지금 어디에 살고 있나요?', label: '지금 사는 집', fields: [], housing: ['currentHousing'] }`, `[11] = { title: '지금 하는 일을 알려주세요', label: '하는 일', fields: [], housing: ['employmentStatus', 'smeEmployee'] }`. `reviewStep`은 12가 된다
  - `youthConditionsApply(profile: ConditionPatch | null, year = new Date().getFullYear()): boolean` — `marriage_status === OTHER`이고 (출생 연도 없음 또는 `year - applicantBirthYear - 1 <= 39`)
  - `conditionSteps(profile)`: 10·11은 `youthConditionsApply`가 참일 때만
  - `conditionGroupsFor(profile: ConditionPatch | HouseholdProfile | null): { title: string; steps: readonly number[] }[]` — 기존 묶음 뒤에 `{ title: '나의 집과 일', steps: [10, 11] }`. 2번 묶음 제목은 `hasPartner`면 `'우리 부부'`, 아니면 `'나와 가구'`. 보이는 단계가 하나도 없는 묶음은 뺀다
  - `resumeConditionStep(nextStep: number, profile): number` — `conditionGroupsFor(profile)`에서 `nextStep` 이상인 단계를 가진 첫 묶음의 첫 단계, 없으면 `reviewStep`. `HouseholdProfileForm`의 초기 단계 계산을 이것으로 바꾼다
  - `visibleHousingKeys`: `smeEmployee`는 `submitted.employmentStatus === 'employed'`일 때만
  - `mergeConditionProfile`·`rebaseConditionDraft`: 패치가 `marriage_status`나 `applicantBirthYear`를 바꿔 `youthConditionsApply`가 거짓이 되면 청년 키 3개를 지우고 `excluded`에 라벨을 넣는다. `employmentStatus`가 `employed` 아닌 값으로 바뀌거나 지워지면 `smeEmployee`를 지운다(`hasVehicle`/`vehicleValueKrw`와 같은 방식)
- `updateConditionDraft.ts`의 다음 단계 계산은 `conditionGroupsFor(mergeConditionProfile(applied, patch).profile)` 기준
- 화면: 혼인 상태 질문 제목 `'어떤 상황인가요?'`, 선택지 `예비부부`·`혼인신고 함`·`미혼`(값은 그대로). `HousingConditionFields`에 `currentHousing`(월세·전세·부모님 집·그 외), `employmentStatus`(재직·구직 중·학생·창업·그 외), `smeEmployee`(예·아니요·잘 모르겠어요, `Reveal`로 재직일 때만) 추가. 기존 `ChoiceGroup` 패턴을 따른다

- [ ] **Step 1: 실패하는 테스트**

```js
const steps = (profile) => conditionSteps(profile).filter((step) => step >= 10);
test('youth questions show only for single users who can still be youth', () => {
  assert.deepEqual(steps(singleYouth), [10, 11, 12]);
  assert.deepEqual(steps({ marriage_status: 'other' }), [10, 11, 12]);
  assert.deepEqual(steps(singleOlder), [12]);
  assert.deepEqual(steps(married), [12]);
  assert.deepEqual(steps(prospective), [12]);
});
test('moving from single to married drops youth answers', () => {
  const { profile, excluded } = mergeConditionProfile(singleYouth, { marriage_status: 'married' });
  assert.equal(profile.housing_conditions.currentHousing, undefined);
  assert.equal(profile.housing_conditions.employmentStatus, undefined);
  assert.deepEqual(excluded, ['지금 사는 집', '하는 일']);
});
test('a birth year past youth drops youth answers', () => {
  const { profile, excluded } = mergeConditionProfile(singleYouth, {
    housing_conditions: { applicantBirthYear: 1980 },
  });
  assert.equal(profile.housing_conditions.currentHousing, undefined);
  assert.ok(excluded.includes('지금 사는 집'));
});
test('leaving a job drops the SME answer', () => {
  const working = {
    ...singleYouth,
    housing_conditions: {
      ...singleYouth.housing_conditions,
      employmentStatus: 'employed',
      smeEmployee: true,
    },
  };
  const { profile } = mergeConditionProfile(working, {
    housing_conditions: { employmentStatus: 'student' },
  });
  assert.equal(profile.housing_conditions.smeEmployee, undefined);
});
test('group titles follow the household', () => {
  assert.equal(conditionGroupsFor(married)[1].title, '우리 부부');
  assert.equal(conditionGroupsFor(singleYouth)[1].title, '나와 가구');
  assert.equal(conditionGroupsFor(singleOlder).at(-1).title, '거주지·기타');
});
test('a youth answer of other is not read as a marriage status', () => {
  const values = conditionSummary({ housing_conditions: { currentHousing: 'other' } }, 10).map(
    ({ value }) => value,
  );
  assert.deepEqual(values, ['그 외']);
});
test('an old draft parked at review resumes where the household now belongs', () => {
  assert.equal(resumeConditionStep(10, singleYouth), 10);
  assert.equal(resumeConditionStep(10, married), 12);
});
```

`youthConditionsApply`는 연도를 받으므로 테스트의 `conditionSteps`는 현재 연도를 쓴다. 고정값 출생 연도(1997, 1985)는 2026~2030년에 결과가 같다.

- [ ] **Step 2: 실패 확인** — `node --test features/household-profiles/lib/*.test.mjs` → 새 테스트 FAIL
- [ ] **Step 3: `conditionDraft.ts` 구현**
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS(기존 테스트 포함)
- [ ] **Step 5: 호출부와 화면 수정**
- [ ] **Step 6: 확인** — `pnpm exec next typegen && pnpm exec tsc --noEmit && pnpm lint` 통과. `pnpm dev`로 `/my-page/conditions`에서 미혼 → 출생 연도 1997 → 마지막에 "나의 집과 일" 묶음이 나오고 재직을 고를 때만 중소기업 질문이 보이는지, 혼인신고 함으로 바꾸면 그 묶음이 사라지는지 확인(로그인 필요: 안 되면 사용자에게 확인을 요청한다)
- [ ] **Step 7: 커밋** — `feat(conditions): ask youth questions to single users`

### Task 8: 임대 검색의 청년 저장 조건 검증

**Files:**

- Modify: `entities/housing-notices/lib/assessHousingNotice.ts` (`inTarget`)
- Test: `entities/housing-notices/lib/assessHousingNotice.test.mjs`

**Interfaces:**

- `inTarget`의 `HousingTarget.STUDENT`: `employmentStatus === EmploymentStatus.STUDENT`이면 true, 아니면 null. `undecidableTargets`에서 `STUDENT`는 그대로 둔다(학생이 아니어도 부적합으로 만들지 않는다).

- [ ] **Step 1: 실패하는 테스트** (기존 `status`·`couple` 도우미 사용)

```js
test('saved youth answers decide student and youth targets without guessing', () => {
  const target = (targetGroups, profile, facts = {}) =>
    status('target', { targetGroups, ...facts }, profile);
  const student = {
    ...singleYouth,
    housing_conditions: { ...singleYouth.housing_conditions, employmentStatus: 'student' },
  };
  assert.equal(target(['대학생'], student), '적합');
  assert.equal(target(['대학생'], singleYouth), '확인 필요');
  assert.equal(target(['청년'], singleYouth, { ageRange: { min: 19, max: 39 } }), '적합');
  assert.equal(target(['청년'], singleOlder, { ageRange: { min: 19, max: 39 } }), '부적합');
  assert.equal(target(['신혼부부'], singleYouth), '부적합');
});
test('a stale partner birth year never counts for a single user', () => {
  const stale = {
    ...singleOlder,
    housing_conditions: { ...singleOlder.housing_conditions, partnerBirthYear: 1998 },
  };
  assert.equal(
    status('target', { targetGroups: ['청년'], ageRange: { min: 19, max: 39 } }, stale),
    '부적합',
  );
});
```

`status`가 `asOf`를 고정값으로 쓰는지 확인하고, 다르면 고정값 `asOf`를 넘긴다.

- [ ] **Step 2: 실패 확인** — `node --test entities/housing-notices/lib/assessHousingNotice.test.mjs` → 대학생 '적합' FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS, `node --test features/housing-map/lib/*.test.mjs` PASS(지도는 같은 판정을 쓴다)
- [ ] **Step 5: 커밋** — `feat(housing): use saved student status for student supply`

### Task 9: 맞춤 혜택의 청년 확인할 점과 청년 연령 자동 판정

**Files:**

- Create: `entities/benefits/lib/youthEligibilityNotes.ts`
- Modify: `entities/benefits/lib/evaluateBenefit.ts`, `entities/benefits/model/personalizedBenefits.ts`
- Test: `entities/benefits/lib/evaluateBenefit.test.mjs`
- Modify: `features/personalized-benefits/ui/BenefitQuestionsForm.tsx`

**Interfaces:**

- `youthEligibilityNotes(benefit: Benefit, profile: HouseholdProfile, asOf: string): string[]` — `isForAudience(benefit, YOUTH)`가 거짓이면 `[]`. 아래 순서로 해당하는 문장:
  - 나이: 출생 연도로 가능한 만 나이(`연도 - 출생`, 그보다 1 적은 값)가 모두 `age_min`~`age_max` 밖 → `` `저장한 출생 연도로는 나이 기준(${범위})을 벗어나요` `` (범위 예: `만 19~34세`, 한쪽만 있으면 `만 19세 이상`/`만 34세 이하`)
  - `homeless_required`이고 `householdHomeOwnership === 'owned'` → `'무주택 요건이 있는데 주택 소유로 저장했어요'`
  - `youth.independent_required`이고 `currentHousing === 'parents'` → `'부모님과 따로 살아야 신청할 수 있어요'`
  - `youth.employment`가 비어 있지 않고 저장한 `employmentStatus`가 그 안에 없음 → `` `대상은 ${라벨들.join('·')}이에요` ``
  - `youth.sme_required`이고 `smeEmployee === false` → `'중소기업 재직자만 신청할 수 있어요'`
  - `youth.parent_income_max_median_pct != null` → `` `원가구 소득 중위 ${N}% 이하인지 확인해 주세요` `` (항상)
- `inferLocalYouth(profile: HouseholdProfile | null | undefined, asOf: string): boolean | undefined` — 가능한 만 나이가 모두 19~34면 true, 모두 40 이상이면 false, 그 밖·출생 연도 없음은 undefined
- `BenefitAssessment.inferred?: (keyof BenefitAnswers)[]`
- `evaluateBenefit`: 검수 규칙 없는 사업의 `reasons`에 `youthEligibilityNotes`를 덧붙인다(상태는 CANDIDATE 그대로). `guaranteeChecks`는 `answers.localYouth ?? inferLocalYouth(...)`를 쓰고, 추론으로 채웠으면 결과에 `inferred: ['localYouth']`
- `BenefitQuestionsForm`: `benefitQuestions(...)` 결과에서 `original.inferred`에 든 질문을 뺀다

- [ ] **Step 1: 실패하는 테스트**

```js
const youthRent = {
  service_id: 'youth-rent',
  source_hash: 'x',
  relevance: null,
  youth_relevance: 'core',
  age_min: 19,
  age_max: 34,
  homeless_required: true,
  eligibility: {
    youth: {
      independent_required: true,
      parent_income_max_median_pct: 100,
      employment: null,
      sme_required: null,
    },
  },
};
test('youth notes compare saved answers without rejecting', () => {
  const atParents = {
    ...singleYouth,
    housing_conditions: { ...singleYouth.housing_conditions, currentHousing: 'parents' },
  };
  const result = evaluateBenefit(youthRent, { mode: 'current', profile: atParents }, asOf);
  assert.equal(result.status, 'candidate');
  assert.ok(result.reasons.includes('부모님과 따로 살아야 신청할 수 있어요'));
  assert.ok(result.reasons.includes('원가구 소득 중위 100% 이하인지 확인해 주세요'));
  const older = evaluateBenefit(youthRent, { mode: 'current', profile: singleOlder }, asOf);
  assert.equal(older.status, 'candidate');
  assert.ok(older.reasons.includes('저장한 출생 연도로는 나이 기준(만 19~34세)을 벗어나요'));
});
test('newlywed rows get no youth notes', () => {
  const result = evaluateBenefit(
    { ...youthRent, relevance: 'core', youth_relevance: null },
    { mode: 'current', profile: married },
    asOf,
  );
  assert.deepEqual(result.reasons, ['개인 자격 기준은 공식 안내에서 확인해 주세요.']);
});
test('local youth is inferred only when the age is clear', () => {
  assert.equal(inferLocalYouth(singleYouth, asOf), true);
  assert.equal(inferLocalYouth(singleOlder, asOf), false);
  assert.equal(
    inferLocalYouth({ housing_conditions: { applicantBirthYear: 1991 } }, asOf),
    undefined,
  );
  // 기존 보증료 검수 규칙: 추론하면 inferred에 남는다 (기존 rent·profile 고정값 + 출생 연도 1997)
});
```

마지막 테스트에 기존 `rent` 고정값으로 `evaluateBenefit(..., rentAnswers without localYouth)`를 불러 `inferred`가 `['localYouth']`인지 확인하는 assert를 더한다.

- [ ] **Step 2: 실패 확인** — `node --test entities/benefits/lib/*.test.mjs` → FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS(기존 테스트 포함)
- [ ] **Step 5: `BenefitQuestionsForm` 수정, `pnpm exec next typegen && pnpm exec tsc --noEmit && pnpm lint` 통과**
- [ ] **Step 6: 커밋** — `feat(benefits): add youth checks to personalized benefits`

### Task 10: 전체 확인과 문서

**Files:**

- Modify: `docs/architecture.md` (도메인 표의 `benefits` 설명을 "청년·신혼 정규화 혜택"으로), `docs/commands.md` "저장한 주택 매칭 조건" 절에 청년 키 3개 설명

- [ ] **Step 1: 전체 테스트** — `node --test entities/**/*.test.mjs features/**/*.test.mjs scripts/benefits/*.test.mjs scripts/myhome/*.test.mjs scripts/applyhome/*.test.mjs` 모두 PASS
- [ ] **Step 2: `pnpm exec next typegen && pnpm exec tsc --noEmit && pnpm lint && pnpm format:check && pnpm build` 통과**
- [ ] **Step 3: 화면 확인** — `pnpm dev`. 로컬 Supabase나 개발 DB에 마이그레이션과 새 데이터를 적재할 수 있으면 적재 후 `/benefits`(청년 필터에 사업이 나오는지), 미혼 청년으로 조건 저장 후 `/housing`, `/housing/map`, `/benefits/personalized`를 연다. 개발 DB 접근이나 로그인이 안 되면 무엇을 확인하지 못했는지 사용자에게 그대로 알린다.
- [ ] **Step 4: 문서 갱신 후 커밋** — `docs: describe youth benefits and conditions`
