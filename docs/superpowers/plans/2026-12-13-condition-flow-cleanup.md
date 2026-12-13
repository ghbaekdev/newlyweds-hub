# 내 조건 입력 정리 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 내 조건 입력에서 중복·무의미한 질문을 없애고, 선택 버튼·만원 단위·단계 전환 인터랙션으로 다시 만든다.

**Architecture:** 개인별 소득·주택 소유 컬럼을 `housing_conditions`의 세대 값으로 합친다. 옛 키는 읽을 때 `upgradeHousingConditions`가 새 구조로 바꾸고, DB는 배포 앞뒤 마이그레이션 두 개로 정리한다. 화면은 현재 단계만 렌더링하고 `motion`으로 전환한다.

**Tech Stack:** Next.js 16.4, React 19.3(React Compiler), Tailwind 4, radix-ui, motion 14, Supabase Postgres, `node --test`

**Spec:** `docs/superpowers/specs/2026-12-13-condition-flow-cleanup-design.md`

## Global Constraints

- FSD 의존 방향 `app → views → widgets → features → entities → shared`. Props는 `type`, 컴포넌트는 `export default function`, `useMemo`·`useCallback` 금지, 값 비교는 `as const` 상수로 한다(`CLAUDE.md`).
- 새 라이브러리를 들이지 않는다.
- 이관 때문에 "부적합"이 새로 생기면 안 된다. 애매한 값은 비운다.
- 금액 입력은 만원, 저장은 원이다.
- 움직임은 200~300ms, `prefers-reduced-motion`이면 전환 없이 바뀐다.
- 플로우 안 보조 버튼은 높이 44px 이상이고 모서리·여백이 같다. 다른 화면의 `Button` 모양은 바꾸지 않는다.
- `.env.local`은 운영 Supabase를 가리킬 수 있다. 검증 중에 이 DB에 쓰거나 마이그레이션을 적용하지 않는다.
- 작업은 `feat/condition-flow-cleanup` 브랜치에 커밋한다. 푸시하지 않는다.
- 태스크마다 마지막에 `pnpm exec tsc --noEmit && pnpm lint`와 아래 단위 테스트가 통과해야 한다.

```bash
node --test features/household-profiles/lib/*.test.mjs entities/household-profiles/lib/*.test.mjs entities/benefits/lib/*.test.mjs entities/housing-notices/lib/*.test.mjs
```

## Review Focus

1. 전환 애니메이션 중에 "다음"을 다시 누름: 나가는 화면의 입력값이 새 단계 값으로 섞여 저장되면 안 된다. (Task 5)
2. 혼인 상태를 "그 외"로 바꿔 숨은 배우자 출생 연도·맞벌이: 빈 값 지우기로 오인하거나 숨은 값을 저장하면 안 된다. (Task 3)
3. 혼인신고일을 반쯤 입력하고 "다음": 기존 날짜를 지우지 않고 입력 오류를 보여준다. (Task 3)
4. 탈퇴 대기 중인 계정의 행: 쓰기 트리거 때문에 마이그레이션 전체가 중단되면 안 된다. (Task 1)
5. 출생 연월을 고르지 않은 자녀: 사라지지 않고 "자녀 1명, 연월 모름"으로 남는다. (Task 4)

## 파일 구조

| 파일                                                                          | 역할                                                  |
| ----------------------------------------------------------------------------- | ----------------------------------------------------- |
| `supabase/migrations/20261213000100_backfill_household_conditions.sql` (신규) | A: 배포 전 이관                                       |
| `supabase/migrations/20261213000200_drop_person_conditions.sql` (신규)        | B: 배포 후 정리                                       |
| `entities/household-profiles/lib/upgradeHousingConditions.ts` (신규)          | 옛 jsonb 키를 새 구조로 변환                          |
| `features/household-profiles/lib/conditionDraft.ts`                           | 질문 정의, 병합, 빈 값으로 지우기                     |
| `features/household-profiles/ui/ResidenceFields.tsx`                          | `HouseholdPersonFields.tsx`를 거주지 전용으로 바꾼 것 |
| `features/household-profiles/ui/ConditionQuestionFields.tsx` (신규)           | `HouseholdProfileForm.tsx`에서 분리한 질문 렌더링     |
| `features/household-profiles/ui/ConditionStepPanel.tsx` (신규)                | 단계 전환과 제목 포커스                               |
| `shared/ui/ChoiceGroup.tsx` (신규)                                            | 단일 선택 버튼 묶음                                   |
| `shared/ui/Reveal.tsx` (신규)                                                 | 높이 펼침·접힘                                        |

---

### Task 1: 마이그레이션 A·B

**Files:**

- Create: 위 마이그레이션 두 개
- Modify: `supabase/tests/account_withdrawals.test.sql:23-25,52-53`, `supabase/tests/household_condition_drafts.test.sql`

**Interfaces:**

- Produces: `housing_conditions`의 새 키 `lowIncomeEligible: boolean | null`, 자녀 `{ "bornOn": string | null }`. B 이후 `household_profiles`에 개인별 소득·주택 소유 컬럼 4개가 없다.

- [ ] **Step 1: 브랜치를 만들고 설계 문서와 이 계획을 커밋한다** (`docs(conditions): design and plan the condition flow cleanup`)

- [ ] **Step 2: 스크래치패드에 PGlite 검증 스크립트를 쓴다**

`@electric-sql/pglite`는 스크래치패드에만 설치한다. `auth.users`, `auth.uid()`, 역할 3개, `is_active_service_account()`는 스텁으로 만들고, 쓰기 트리거는 실제 정의를 쓴다. `20261128000200`, `20261201000000`, `20261205000000`을 적용한 뒤 아래 행을 넣고 A, B를 차례로 적용한다.

| 행  | 입력                                                                    | A 이후 추가되는 값                                                           |
| --- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1   | married, 소득 300만+200만, 둘 다 `not_owned`, `housing_conditions` null | `assessedHouseholdIncomeKrw: 5000000`, `householdHomeOwnership: 'not_owned'` |
| 2   | 1과 같고 세대 소득 1, 세대 소유 `unknown`이 이미 있음                   | 변화 없음                                                                    |
| 3   | prospective, 본인 `not_owned`, 배우자 `owned`                           | 소유 값 없음                                                                 |
| 4   | married, 본인 `not_owned`, 배우자 `owned`                               | `'owned'`                                                                    |
| 5   | other, 본인 소득 300만, 본인 `not_owned`                                | 소득 값 없음, `'not_owned'`                                                  |
| 6   | 소득 9007199254740991 + 1                                               | 소득 값 없음                                                                 |
| 7   | 행 1과 같은 값 + `account_private.withdrawals`에 등록된 계정            | 행 1과 같음, 오류 없음                                                       |

B 이후:

| 옛 키                                                                    | 결과                                                  |
| ------------------------------------------------------------------------ | ----------------------------------------------------- |
| `{benefitRecipient:false, nearPovertyEligible:true}`                     | `{lowIncomeEligible:true}`                            |
| `{benefitRecipient:false, nearPovertyEligible:false, singleParent:true}` | `{lowIncomeEligible:false}`                           |
| `{benefitRecipient:false}`                                               | `{lowIncomeEligible:null}`                            |
| `{supportedSingleParent:true}`                                           | `{lowIncomeEligible:true}`                            |
| `{lowIncomeEligible:false, benefitRecipient:true}`                       | `{lowIncomeEligible:false}`                           |
| `{singleParent:false, accessibleHousingEligible:true}`                   | `null`                                                |
| `{children:[{bornOn:'2024-02-29',adoptedOn:null}], depositCapKrw:0}`     | `{children:[{bornOn:'2024-02-29'}], depositCapKrw:0}` |
| `{children:[]}`                                                          | `{children:[]}`                                       |

초안은 `draft is null`이고 `version`이 바뀌어야 한다. 컬럼 4개가 없고, 새 `write_household_condition_draft`로 저장·재시도·충돌이 동작하며, `authenticated`만 실행 권한을 가진다.

- [ ] **Step 3: 실행해 마이그레이션 파일이 없어 실패하는 것을 확인한다**

- [ ] **Step 4: A와 B를 쓴다**

둘 다 `begin; … commit;`으로 감싼다. A는 `household_profiles_require_active_owner`, B는 이것과 `household_condition_drafts_require_active_owner`를 `disable trigger`로 끄고 갱신 직후 다시 켠다. B의 함수는 `create or replace`로 만들고 기존 `revoke`·`grant`를 다시 적는다. 변환할 옛 키가 없는 행은 갱신하지 않는다.

- [ ] **Step 5: 검증 스크립트가 모두 통과하고, 끝난 뒤 두 트리거가 켜져 있는 것(`tgenabled = 'O'`)을 확인한다**

- [ ] **Step 6: pgTAP 테스트를 새 컬럼에 맞춘다**

`account_withdrawals.test.sql`의 소득 0·1000을 `housing_conditions`의 `{"assessedHouseholdIncomeKrw":0}`·`{"assessedHouseholdIncomeKrw":1000}`으로 바꾸고 0이 유지되는지 같은 문장으로 확인한다. `household_condition_drafts.test.sql`에는 옛 컬럼이 없다는 `hasnt_column` 4개를 더하고 `plan(13)`으로 바꾼다. 로컬에 Supabase가 없어 이 두 파일은 실행하지 못한다.

- [ ] **Step 7: Commit** `feat(conditions): migrate person answers to household answers`

---

### Task 2: 데이터 구조와 판정

**Files:**

- Create: `entities/household-profiles/lib/upgradeHousingConditions.ts`, `entities/household-profiles/lib/parseHousingConditions.test.mjs`, `features/household-profiles/lib/conditionSummary.test.mjs`
- Modify: `entities/household-profiles/{model/types.ts,lib/parseHousingConditions.ts,api/getHouseholdProfile.ts}`, `entities/housing-notices/lib/assessHousingNotice.ts`, `entities/benefits/lib/evaluateBenefit.ts`, `features/household-profiles/lib/{conditionDraft,conditionSummary,parseHouseholdProfile}.ts`, `features/household-profiles/ui/*`
- Rename: `HouseholdPersonFields.tsx` → `ResidenceFields.tsx`
- Test: 위 파일 옆의 기존 `*.test.mjs`

**Interfaces:**

- Produces:
  - `upgradeHousingConditions(value: Record<string, unknown>): Record<string, unknown>`. 입력을 바꾸지 않는다. `parseHousingConditions`가 검증 전에 호출한다.
  - `HousingConditions.lowIncomeEligible?: boolean | null`, `children?: { bornOn: string | null }[] | null`. 삭제된 키는 타입에서도 없앤다.
  - `ConditionStep = { REGION: 0, BUDGET: 1, MARRIAGE: 2, MARRIAGE_DATE: 3, HOUSEHOLD: 4, CHILDREN: 5, INCOME: 6, ASSETS: 7, RESIDENCE: 8, PARTNER_RESIDENCE: 9, EXTRA: 10 } as const`, `reviewStep === 11`
  - `conditionGroups` 제목: `희망 지역·예산` [0,1], `우리 부부` [2,3,4,5], `주택·소득·자산` [6,7], `거주지·기타` [8,9,10]
  - `ResidenceFields({ person: 'applicant' | 'partner'; label: string; profile: HouseholdProfile | null })`

- [ ] **Step 1: 옛 키 변환 테스트를 쓴다**

Task 1의 B 표에 있는 옛 키 행을 같은 입력·출력으로 `parseHousingConditions`에 넣는다(빈 결과는 `null`이 아니라 `{}`). 추가로:

```js
assert.equal(parseHousingConditions({ surprise: 1 }), undefined);
assert.equal(parseHousingConditions({ singleParent: true, totalAssetsKrw: -1 }), undefined);
assert.deepEqual(parseHousingConditions({ children: [{ bornOn: null }] }), {
  children: [{ bornOn: null }],
});
```

- [ ] **Step 2: 판정 테스트를 새 기준으로 고친다**

`assessHousingNotice.test.mjs`의 `couple()`과 `evaluateBenefit.test.mjs`의 `profile`에서 개인별 4개 필드를 뺀다. 혜택 쪽에는 `housing_conditions: { householdHomeOwnership: 'not_owned' }`를 넣는다.

```js
// homeless
assert.equal(owner('owned'), '부적합');
assert.equal(owner('not_owned'), '적합');
assert.equal(owner('unknown'), '확인 필요');
assert.equal(owner(undefined), '확인 필요');
// income: 세대 값만 본다
assert.equal(
  status('income', {}, couple({}, { assessedHouseholdIncomeKrw: undefined })),
  '확인 필요',
);
// target
assert.equal(target(['한부모가족']), '확인 필요');
assert.equal(target(['수급자·차상위'], {}, { lowIncomeEligible: true }), '적합');
assert.equal(target(['수급자·차상위'], {}, { lowIncomeEligible: false }), '부적합');
assert.equal(target(['수급자·차상위'], {}, { lowIncomeEligible: null }), '확인 필요');
// 혜택: 세대에 주택 소유자가 있으면 전세보증 household가 unmet, unknown이면 met이 아니다
```

소득·자산 면제 테스트의 `benefitRecipient`·`nearPovertyEligible`은 `lowIncomeEligible: true`로 바꾼다.

- [ ] **Step 3: 초안 테스트를 새 질문 번호와 필드로 고치고 추가한다**

기존 테스트의 배우자·본인 소득은 배우자 거주지(`partner_residence_province`)와 가구원 수로 바꿔 같은 동작을 확인한다. 추가:

```js
test('leaving a partnered status drops every partner-only answer', () => {
  const { profile, excluded } = mergeConditionProfile(
    {
      marriage_status: 'married',
      housing_conditions: { partnerBirthYear: 1993, dualIncome: true, totalAssetsKrw: 1 },
    },
    { marriage_status: 'other' },
  );
  assert.deepEqual(profile.housing_conditions, { totalAssetsKrw: 1 });
  assert.deepEqual(excluded, ['배우자 출생 연도', '맞벌이']);
});
test('a draft saved by the previous version still merges', () => {
  const { profile } = mergeConditionProfile(null, {
    applicant_monthly_income_krw: 1,
    household_size: 2,
    housing_conditions: { singleParent: true, depositCapKrw: 0 },
  });
  assert.equal(profile.household_size, 2);
  assert.equal(profile.housing_conditions.depositCapKrw, 0);
});
```

`conditionSummary.test.mjs`: 총자산 `345_000_000` → `3억 4,500만원`, 예산 `0` → `0원`, `children: []` → `없음`, `children: [{ bornOn: '2024-02-29' }, { bornOn: null }]` → `2024-02-29 출생, 출생 연월 모름`, 저장한 값 없음 → `미입력`.

- [ ] **Step 4: 테스트가 실패하는 것을 확인한다**

- [ ] **Step 5: 구현한다**

  - 판정은 설계 문서의 "판정 로직 변경"을 그대로 따른다. 혜택 항목 문구는 `세대 전원의 무주택 요건(분양권·입주권 포함)`.
  - `HousingTarget.SINGLE_PARENT`는 `undecidableTargets`에 넣고 `inTarget`의 분기를 없앤다.
  - `rebaseConditionDraft`도 배우자 없는 상태로 바뀌면 `dualIncome`을 함께 뺀다.
  - 질문별 필드: INCOME = `householdHomeOwnership`, `assessedHouseholdIncomeKrw`, `dualIncome` / ASSETS = `totalAssetsKrw`, `hasVehicle`, `vehicleValueKrw` / EXTRA = `lowIncomeEligible`, `hasHousingSubscription`, `subscriptionPayments` / CHILDREN = `pregnant`, `children`.
  - 폼과 server action의 질문 번호 하드코딩은 모두 `ConditionStep`으로 바꾼다.
  - 요약 금액은 `entities/housing-notices/lib/formatHousingFacts.ts`의 `formatKrw`를 쓴다.
  - `getHouseholdProfile`은 삭제될 컬럼을 조회하지 않는다. `42703` 분기는 없앤다. `housing_conditions` 컬럼은 이미 운영에 있다.
  - 이 태스크의 UI 변경은 삭제된 질문 제거와 `ResidenceFields` 분리까지다.

- [ ] **Step 6: 단위 테스트, `tsc`, lint 통과 확인**

Run: `grep -rnE "singleParent|SingleParent|accessibleHousing|benefitRecipient|nearPoverty|adoptedOn|_home_ownership|_monthly_income" app entities features shared views widgets`
Expected: `upgradeHousingConditions.ts`와 테스트 파일만 나온다.

- [ ] **Step 7: Commit** `refactor(conditions): keep one household answer per fact`

---

### Task 3: 비우면 지워지는 답

**Files:**

- Modify: `features/household-profiles/lib/conditionDraft.ts`, `features/household-profiles/model/updateConditionDraft.ts`, `features/household-profiles/ui/HouseholdProfileForm.tsx`
- Test: `features/household-profiles/lib/conditionDraft.test.mjs`

**Interfaces:**

- Produces:
  - `visibleHousingKeys(step: number, marriageStatus: MarriageStatus | null | undefined, submitted: HousingConditions): HousingKey[]`. `partnerBirthYear`·`dualIncome`은 배우자가 있을 때, `vehicleValueKrw`는 `hasVehicle === true`일 때, `subscriptionPayments`는 `hasHousingSubscription === true`일 때만 포함한다.
  - `readConditionStep(step, form, regions, marriageStatus = null)`은 보이는 키만 담은 `patch`와 `visibleHousing`을 돌려준다.
  - `changedConditionFields(candidate, base, visibleHousing: readonly HousingKey[] = [])`는 바뀐 값과 함께, 비었는데 `base`에 있던 값을 지움(`null`, `[]`, `clearHousing`)으로 돌려준다.

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```js
test('emptying a visible answer clears it and leaves untouched blanks out of the patch', () => {
  const form = new FormData();
  form.set('housing_conditions', '{}');
  form.set('depositCapManwon', '');
  form.set('monthlyRentCapManwon', '');
  const base = { desired_regions: ['경기도'], housing_conditions: { depositCapKrw: 10_000 } };
  assert.deepEqual(readConditionGroup([0, 1], form, regions, base).patch, {
    desired_regions: [],
    clearHousing: ['depositCapKrw'],
  });
});
test('hidden partner answers are neither cleared nor saved', () => {
  const form = new FormData();
  form.set('marriage_status', 'other');
  form.set('household_size', '1');
  form.set('housing_conditions', '{"partnerBirthYear":1990}');
  const base = {
    marriage_status: 'other',
    household_size: 1,
    housing_conditions: { partnerBirthYear: 1993 },
  };
  assert.deepEqual(readConditionGroup([2, 3, 4, 5], form, regions, base).patch, {});
});
test('a vehicle value is dropped unless a vehicle is confirmed', () => {
  for (const housing of [
    '{"vehicleValueKrw":5}',
    '{"hasVehicle":null,"vehicleValueKrw":5}',
    '{"hasVehicle":false,"vehicleValueKrw":5}',
  ]) {
    const form = new FormData();
    form.set('housing_conditions', housing);
    const { patch } = readConditionStep(7, form, regions);
    assert.equal(Object.hasOwn(patch.housing_conditions ?? {}, 'vehicleValueKrw'), false);
  }
});
test('"잘 모르겠어요" is an answer, not a blank', () => {
  const form = new FormData();
  form.set('housing_conditions', '{"hasVehicle":null}');
  assert.deepEqual(
    readConditionGroup([7], form, regions, {
      housing_conditions: { hasVehicle: true, vehicleValueKrw: 5 },
    }).patch,
    { housing_conditions: { hasVehicle: null } },
  );
});
test('clearing the marriage status also removes the registration date', () => {
  const form = new FormData();
  form.set('marriage_status', '');
  form.set('housing_conditions', '{}');
  const base = { marriage_status: 'married', marriage_registered_on: '2025-01-01' };
  const { patch } = readConditionGroup([2, 3, 4, 5], form, regions, base);
  assert.deepEqual(patch, { marriage_status: null });
  assert.equal(mergeConditionProfile(base, patch).profile.marriage_registered_on, null);
});
```

- [ ] **Step 2: 실패를 확인한다**
- [ ] **Step 3: 세 함수를 구현한다.** 시·군·구만 비운 경우의 기존 테스트도 그대로 통과해야 한다.
- [ ] **Step 4: `clear` intent와 `clearField`, "지울 답변" 선택, "초안에서 지우기"와 "삭제 내용 확인" 버튼 문구를 없앤다.** 항목 편집에서 바뀐 것이 없으면 `바꾼 답변이 없어요.`를 돌려준다.
- [ ] **Step 5: 반쯤 입력한 날짜는 기존 `input:invalid` 검사에서 막힌다.** 이 검사를 지우지 않고, 선택자가 현재 화면의 입력만 보게 유지한다. Task 6 브라우저 확인에 포함한다.
- [ ] **Step 6: 단위 테스트, `tsc`, lint 통과 확인**
- [ ] **Step 7: Commit** `feat(conditions): clear an answer by emptying it`

---

### Task 4: 선택 버튼, 만원 단위, 자녀 입력

**Files:**

- Create: `shared/ui/ChoiceGroup.tsx`, `features/household-profiles/ui/ConditionQuestionFields.tsx`
- Modify: `shared/ui/MonthPicker.tsx`(`name`을 선택 prop으로, 없으면 hidden input을 만들지 않는다), `features/household-profiles/lib/conditionDraft.ts`, `features/household-profiles/ui/{HouseholdProfileForm,HousingConditionFields,DesiredRegionFields}.tsx`
- Test: `features/household-profiles/lib/conditionDraft.test.mjs`

**Interfaces:**

- Produces:
  - `ChoiceGroup<T extends string>({ label: string; hint?: string; name?: string; value: T | ''; onValueChange: (value: T | '') => void; options: readonly { value: T; label: string }[] })`. Radix `ToggleGroup`(`type="single"`) 기반이고, 다시 누르면 `''`이 된다. `name`이 있으면 hidden input을 만든다.
  - `manwonInputNames`가 `budgetInputNames`를 대체한다: `depositCapManwon`, `monthlyRentCapManwon`, `assessedHouseholdIncomeManwon`, `totalAssetsManwon`, `vehicleValueManwon`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```js
test('household amounts are typed in 만원 and stored in won', () => {
  const form = new FormData();
  form.set('housing_conditions', '{"hasVehicle":true}');
  form.set('assessedHouseholdIncomeManwon', '520.5');
  form.set('totalAssetsManwon', '34500');
  form.set('vehicleValueManwon', '0');
  assert.deepEqual(readConditionGroup([6, 7], form, regions, null).patch, {
    housing_conditions: {
      assessedHouseholdIncomeKrw: 5_205_000,
      totalAssetsKrw: 345_000_000,
      hasVehicle: true,
      vehicleValueKrw: 0,
    },
  });
  form.set('totalAssetsManwon', '1e3');
  assert.equal(
    readConditionGroup([6, 7], form, regions, null).error,
    '금액을 만원 단위 숫자로 입력해 주세요.',
  );
});
test('a child without a birth month is kept', () => {
  const form = new FormData();
  form.set('housing_conditions', '{"children":[{"bornOn":null}]}');
  assert.deepEqual(readConditionStep(5, form, regions).patch.housing_conditions, {
    children: [{ bornOn: null }],
  });
});
```

- [ ] **Step 2: 실패 확인 후 `readConditionStep`의 금액 변환을 질문의 모든 `manwonInputNames`로 넓힌다**

- [ ] **Step 3: `ChoiceGroup`을 만들고 드롭다운을 바꾼다**

선택지는 같은 너비의 칸으로 나란히 놓고 높이는 44px 이상이다. 선택은 배경과 글자색으로 함께 표시한다.

| 질문                              | 선택지                                    |
| --------------------------------- | ----------------------------------------- |
| 혼인 상태                         | 예비부부 / 혼인신고 함 / 그 외            |
| 임신 중인가요?                    | 예 / 아니요 / 잘 모르겠어요               |
| 자녀가 있나요?                    | 있어요 / 없어요                           |
| 세대원 모두 무주택인가요?         | 모두 무주택 / 소유자 있음 / 잘 모르겠어요 |
| 맞벌이인가요?                     | 예 / 아니요 / 잘 모르겠어요               |
| 세대에 자동차가 있나요?           | 예 / 아니요 / 잘 모르겠어요               |
| 수급자나 차상위계층에 해당하나요? | 예 / 아니요 / 잘 모르겠어요               |
| 청약통장에 가입했나요?            | 예 / 아니요 / 잘 모르겠어요               |

- [ ] **Step 4: 자녀 입력을 바꾼다**

`자녀 해당 없음` 버튼은 "자녀가 있나요?" 질문이 대신한다. "있어요"는 `[{ bornOn: null }]`, "없어요"는 `[]`, 선택 해제와 마지막 자녀 삭제는 `undefined`다. 자녀마다 `MonthPicker`(`YYYY/MM` ↔ `YYYY-MM`)를 쓰고, 고르지 않은 `YYYY-MM-DD` 값은 바꾸지 않는다. 자녀는 30명까지다.

- [ ] **Step 5: 문구와 버튼을 정리한다**

세대 월소득 라벨은 `세대 월평균 소득 (만원)`, 설명은 `세전 금액으로, 부부 소득을 합해 입력해 주세요.` 예산 설명은 `모르면 비워두세요. 0을 입력하면 비용이 없는 집만 찾아요.` `자녀 추가`, `자녀 N 삭제`, `지역 추가`, `다시 편집`은 모두 `variant="secondary"`에 `min-h-11 rounded-md px-3 text-sm font-semibold`를 쓴다.

- [ ] **Step 6: 질문 렌더링을 `ConditionQuestionFields.tsx`로 옮기고 현재 단계의 질문만 렌더링한다.** `hidden`으로 모든 단계를 두던 방식을 없앤다. 항목 편집의 미리보기에서는 "다시 편집"으로 돌아올 때 입력이 남도록 폼을 `hidden`으로 유지한다.
- [ ] **Step 7: 단위 테스트, `tsc`, lint 통과 확인**
- [ ] **Step 8: Commit** `feat(conditions): use choice buttons and 만원 amounts`

---

### Task 5: 인터랙션

**Files:**

- Create: `shared/ui/Reveal.tsx`, `features/household-profiles/ui/ConditionStepPanel.tsx`
- Modify: `shared/ui/ChoiceGroup.tsx`, `features/household-profiles/ui/{HouseholdProfileForm,ConditionQuestionFields,HousingConditionFields,ConditionAnswers}.tsx`, `app/globals.css`

**Interfaces:**

- Consumes: Task 4의 `ChoiceGroup`, `ConditionQuestionFields`
- Produces:
  - `Reveal({ show: boolean; children: ReactNode })`
  - `ConditionStepPanel({ direction: 1 | -1; title: string; focusOnMount: boolean; children: ReactNode; ref })`

- [ ] **Step 1: 폼을 `MotionConfig`로 감싼다.** 전환은 `{ duration: 0.25, ease: 'easeOut' }`, `useReducedMotion()`이면 `{ duration: 0 }`이다. `reducedMotion="user"`만으로는 높이와 투명도 애니메이션이 남으므로 쓰지 않는다. 하위 컴포넌트는 시간을 따로 정하지 않는다.

- [ ] **Step 2: 단계 전환을 넣는다.** `AnimatePresence mode="popLayout" initial={false} custom={direction}`에 `key={step}`인 패널을 둔다. 다음은 오른쪽(+64px)에서 들어와 왼쪽(-64px)으로 나가고, 이전은 반대다. 투명도를 함께 바꾼다. 확인 화면도 같다. 진행 바, 하단 버튼은 패널 밖에 둔다. 제목은 패널 안에 있고 패널이 마운트될 때 스스로 포커스를 받는다(첫 진입 제외).

- [ ] **Step 3: 나가는 화면을 폼에서 뺀다.** `ConditionStepPanel`과 `Reveal` 모두 내용을 `<fieldset disabled={!useIsPresent()}>`로 감싸고, 나가는 동안 `inert`로 둔다. disabled fieldset의 입력은 hidden input까지 `FormData`와 `:invalid` 검사에서 빠진다.

- [ ] **Step 4: 나머지 네 가지를 넣는다**
  - 진행 바: 폭을 `motion`으로 바꾸고 옆에 `2 / 5`를 표시한다. `aria-valuenow`는 유지한다.
  - `Reveal`: 혼인신고일, 배우자 출생 연도, 맞벌이, 자동차가액, 납입 횟수, 자녀 목록에 쓴다. 자녀 행은 삭제해도 남은 행의 값이 섞이지 않게 안정된 key를 갖는다.
  - `ChoiceGroup`: 선택 배경을 `layoutId`(`useId()`로 묶음마다 다르게)로 옮긴다.
  - 확인 화면: 마법사의 확인 단계에서 `changes`에 든 행만 배경색을 600ms 보여준 뒤 300ms 동안 지운다. `ConditionAnswers`는 서버에서도 렌더링되므로 `globals.css`의 keyframes와 `motion-safe:`로 만든다. 마이페이지와 항목 편집에서는 쓰지 않는다.

- [ ] **Step 5: 단위 테스트, `tsc`, lint, `pnpm build` 통과 확인**
- [ ] **Step 6: Commit** `feat(conditions): animate the step flow`

---

### Task 6: 브라우저 확인과 배포 문서

**Files:**

- Modify: `docs/commands.md`("저장한 주택 매칭 조건" 절)

- [ ] **Step 1: 스크래치패드에 가짜 Supabase 서버를 띄운다.** 세션 확인, `household_profiles`·`household_condition_drafts` 조회, `write_household_condition_draft`만 메모리로 흉내 내고, `NEXT_PUBLIC_SUPABASE_URL`을 이 서버로 덮어써 `pnpm dev`를 실행한다. 저장소 코드는 바꾸지 않는다.

- [ ] **Step 2: 375px와 1280px에서 확인한다**
  - 4단계를 채워 저장하고 마이페이지 요약이 입력과 같다.
  - 이전·다음의 방향이 반대이고, 전환 뒤 포커스가 제목에 있다.
  - "다음"을 누른 뒤 애니메이션 중에 바로 다시 눌러도 앞 단계 값이 다음 단계 값으로 저장되지 않는다(서버가 받은 초안으로 확인).
  - 혼인신고일을 반쯤 입력하고 "다음"을 누르면 넘어가지 않고 기존 날짜가 남는다.
  - 선택 해제와 빈칸이 확인 화면에서 "미입력"이 된다.
  - 출생 연월이 없는 자녀가 저장 뒤에도 남고, 자녀 3명 중 2번째를 지워도 나머지 값이 맞다.
  - `?item=2`, `?item=7` 편집에서 변경 확인 → 다시 편집 → 적용이 된다.
  - 동작 줄이기를 켜면 움직임과 강조가 없다.
  - 선택 버튼을 Tab과 방향키로 고를 수 있고, 가로 스크롤이 생기지 않는다.

- [ ] **Step 3: `docs/commands.md`에 배포 순서를 쓴다.** 연결된 프로젝트에 `20261213000000`까지의 마이그레이션이 모두 적용됐는지 확인 → A(`20261213000100`) 적용 → 코드 배포 → B(`20261213000200`) 적용. 두 파일을 한꺼번에 적용하지 않는다. B를 적용한 뒤에는 이전 코드로 되돌릴 수 없다. 세대 소득과 무주택 여부는 이제 세대 값만 쓴다는 설명을 더한다.

- [ ] **Step 4: 단위 테스트, `tsc`, lint, `pnpm build`, 바꾼 파일의 `prettier --check`를 다시 실행한다**
- [ ] **Step 5: Commit** `docs(conditions): document the two-step rollout`

운영 DB에 A와 B를 적용하는 것은 이 계획에 들어 있지 않다. 배포할 때 사용자가 확인하고 진행한다.
