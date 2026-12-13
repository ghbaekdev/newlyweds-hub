# 내 조건 입력 정리: 항목 축소, 버튼 통일, 단계 전환 인터랙션

## 목적

`/my-page/conditions`의 조건 입력 플로우를 신혼부부가 끝까지 채울 만한 길이와 모양으로 줄인다.

지금은 같은 것을 여러 번 묻고(소득 3번, 주택 소유 3번), 신혼부부에게 해당 없는 질문(한부모)과 어디에도 쓰이지 않는 질문(주거약자용 주택)이 섞여 있다. 일부 버튼은 모양이 깨져 있고, 예/아니요를 드롭다운으로 고르며, 금액 단위가 만원과 원으로 섞여 있다.

## 목표

- 남는 질문은 모두 주택 공고 판정이나 혜택 판정에 실제로 쓰인다.
- 같은 사실은 한 번만 묻는다.
- 플로우 안의 모든 버튼이 같은 모양이다.
- 단계가 앞뒤로 움직인다는 것이 화면 전환으로 느껴진다.
- 이미 저장한 사용자의 조건은 새 구조로 옮겨져 판정 결과가 유지된다.

## 하지 않는 것

- 한 화면에 질문 하나씩 보여주고 자동으로 넘기는 방식. 금액 입력처럼 자동으로 넘길 수 없는 질문이 섞여 있고 단계가 12개 이상으로 늘어난다.
- 4단계 + 확인이라는 큰 구조, 초안 저장·버전 충돌 처리, 항목별 편집(`?item=N`) 방식의 변경.
- 새 판정 항목 추가.
- 새 라이브러리 도입. `motion`과 `radix-ui`는 이미 설치돼 있다.

## 실패로 보는 것

- 이관 뒤에 기존 사용자의 조건이 통째로 사라지거나 "부적합"이 새로 생기는 것. 이관 규칙이 애매한 값은 비워서 "확인 필요"로 떨어지게 한다.
- 배포와 마이그레이션 사이에 조건 조회가 오류를 내는 것.
- 애니메이션 때문에 입력이 느려지거나, 동작 줄이기를 켠 사용자에게 움직임이 보이는 것.

## 접근 방식

검토한 세 가지.

1. **화면만 고치기**: 저장 구조와 판정은 두고 중복 질문 중 한쪽만 보이게 한다. 마이그레이션이 없지만 쓰지 않는 컬럼과 분기가 계속 남는다.
2. **세대 단위 값만 남기고 개인별 컬럼 드롭 (선택)**: 세대 소득과 세대 무주택 여부는 이미 `housing_conditions`(jsonb)에 있다. 개인별 컬럼 4개를 이 값으로 이관하고 드롭한다. 옮길 것이 가장 적다.
3. **세대 값을 정식 컬럼으로 승격**: 타입은 깔끔해지지만 나머지 조건이 모두 jsonb에 있는 상태에서 두 값만 꺼낼 이유가 없고, 저장 함수와 초안 구조까지 더 많이 바뀐다.

사용자가 "질문 자체를 합치기"를 골랐고 마이그레이션을 허용했다. 2번과 3번 중 2번은 구현자 판단이다.

## 항목 변경 (사용자 확정)

| 항목                                                         | 처리                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------ |
| `singleParent`, `supportedSingleParent`                      | 삭제                                                   |
| `accessibleHousingEligible`                                  | 삭제                                                   |
| `applicant_monthly_income_krw`, `partner_monthly_income_krw` | `housing_conditions.assessedHouseholdIncomeKrw` 하나로 |
| `applicant_home_ownership`, `partner_home_ownership`         | `housing_conditions.householdHomeOwnership` 하나로     |
| `children[].adoptedOn`                                       | 삭제. 자녀는 `{ bornOn }`만 가진다                     |
| `benefitRecipient`, `nearPovertyEligible`                    | `lowIncomeEligible` 하나로                             |

남는 항목: 희망 지역, 보증금·월세 상한, 혼인 상태, 혼인신고일, 본인·배우자 출생 연도, 가구원 수, 임신 여부, 자녀 출생 연월, 세대 무주택 여부, 세대 월소득, 맞벌이, 총자산, 자동차 보유·가액, 본인·배우자 거주지와 거주 시작 연월, 수급·차상위 여부, 청약통장 가입·납입 횟수.

## 새 질문 구성

`conditionQuestions`와 `conditionGroups`를 아래로 바꾼다. 세부 묶음은 구현자가 조정해도 된다.

| 단계 | 제목           | 질문                                                                                          |
| ---- | -------------- | --------------------------------------------------------------------------------------------- |
| 1    | 희망 지역·예산 | 0 희망 지역 · 1 임대 예산                                                                     |
| 2    | 우리 부부      | 2 혼인 상태 · 3 혼인신고일(혼인신고 함일 때만) · 4 가구원 수와 출생 연도 · 5 임신 여부와 자녀 |
| 3    | 주택·소득·자산 | 6 세대 무주택 여부, 세대 월소득, 맞벌이(배우자 있을 때만) · 7 총자산, 자동차 보유와 가액      |
| 4    | 거주지·기타    | 8 본인 거주지 · 9 배우자 거주지(배우자 있을 때만) · 10 수급·차상위, 청약통장과 납입 횟수      |
| 5    | 확인           | 기존과 같음                                                                                   |

질문 번호가 바뀌므로 `HouseholdProfileForm`의 번호 하드코딩(`[2, 3, 4, 6, 7, 9, 10]`, `[9, 10]`, `[3, 7, 10]` 등)과 `AppliedConditionGroups`의 `?item=N` 링크가 새 번호와 맞아야 한다.

## 판정 로직 변경

`entities/housing-notices/lib/assessHousingNotice.ts`

- `householdIncome`: `assessedHouseholdIncomeKrw`만 본다.
- `assessHomeless`: `householdHomeOwnership`만 본다. `not_owned`면 적합, `owned`면 부적합, 그 외는 확인 필요.
- `mayBeExempt`: `lowIncomeEligible`만 본다. 지원대상 한부모였던 사용자는 이관에서 `lowIncomeEligible = true`가 되므로 면제 확인 안내가 유지된다.
- `inTarget`의 `SINGLE_PARENT`: 항상 `null`(판별 불가). 한부모 전용 공고는 "해당하는지 확인해 주세요"가 된다.
- `inTarget`의 `LOW_INCOME`: `lowIncomeEligible`이 `true`면 해당, `false`면 비해당, 그 외 `null`.
- `hasNewborn`: 입양일 분기를 없앤다. 출생 연월이 없는 자녀는 계속 "판별 불가"다.
- 소득 구간 라벨 정규식의 `한부모`는 그대로 둔다(공고 쪽 라벨이라 프로필과 무관).

`entities/benefits/lib/evaluateBenefit.ts`

- `guaranteeChecks`의 주택 소유 판단을 `householdHomeOwnership`으로 바꾼다. `owned`면 소유, `not_owned`면 무주택, 그 외 미확인. 분양권·입주권 추가 질문(`applicantOwnsRight`, `partnerOwnsRight`)은 그대로 합친다.

## 화면 변경

**버튼**

- `자녀 추가`, `자녀 해당 없음`, `자녀 N 삭제`를 포함해 플로우 안의 보조 버튼이 같은 높이(최소 44px), 모서리, 여백을 갖는다. 공용 `Button`에 크기 기본값을 넣을지, 쓰는 쪽에서 맞출지는 구현자 판단이다. 다른 화면의 버튼 모양이 바뀌면 안 된다.

**선택 버튼**

- 예/아니요/잘 모르겠어요, 혼인 상태, 세대 무주택 여부는 드롭다운 대신 나란히 놓인 버튼 묶음으로 고른다. Radix `ToggleGroup`(단일 선택) 기반의 공용 컴포넌트를 `shared/ui`에 둔다.
- 선택된 버튼을 다시 누르면 선택이 풀리고, 그 답은 "미입력"이 된다.

**금액**

- 세대 월소득, 총자산, 자동차가액 입력을 만원 단위로 바꾼다. 저장은 지금처럼 원이다. 요약 표시도 만원 기준으로 읽기 쉽게 보여준다.

**자녀**

- 날짜 타이핑 대신 `MonthPicker`로 출생 연월을 고른다. 이미 `YYYY-MM-DD`로 저장된 값은 그대로 유효하고, 편집하면 `YYYY-MM`이 된다.

**문구**

- "태아를 포함해 가구 조건을 확인할까요?" → "임신 중인가요?", 요약 라벨 "태아 포함" → "임신 중".
- "세대 합산 월평균소득"에는 "세전, 부부 합산" 같은 한 줄 설명을 붙인다. 그 밖의 문구는 구현자가 같은 말투로 다듬는다.

**답 지우기**

- "지울 답변" 드롭다운과 "초안에서 지우기" 버튼, `clear` intent, `clearField`를 없앤다.
- 대신 입력칸을 비우거나 선택을 풀고 진행하면 그 답이 지워진다. 지금은 빈 값을 "변경 없음"으로 무시하므로(`changedConditionFields`), 제출된 질문의 필드가 비었고 기준값이 있으면 지우는 것으로 처리하게 바꾼다. 화면에 보이지 않는 질문(조건부로 숨은 질문, 다른 단계)의 값은 건드리지 않는다.
- 항목별 편집에서는 지금처럼 확인 화면에서 지워지는 항목이 보인다.

## 인터랙션

`motion`(`motion/react`)으로 구현한다. 모두 200~300ms, `prefers-reduced-motion`이면 전환 없이 바로 바뀐다.

1. **단계 전환 슬라이드**: 다음은 현재 화면이 왼쪽으로 나가고 새 화면이 오른쪽에서 들어온다. 이전은 반대. 확인 화면 진입·이탈도 같은 규칙이다. 전환 뒤 제목으로 포커스를 옮기는 기존 동작을 유지한다.
2. **진행 바**: 폭이 부드럽게 변하고, 옆에 "2 / 5" 형태로 현재 위치를 보여준다.
3. **조건부 질문 펼침**: 혼인신고일, 배우자 출생 연도, 맞벌이, 자동차가액, 납입 횟수, 자녀 추가·삭제가 높이 애니메이션으로 나타나고 사라진다.
4. **선택 표시 이동**: 선택 버튼 묶음에서 선택 배경이 고른 쪽으로 미끄러진다.
5. **확인 화면 강조**: 이번에 바뀐 항목만 진입 시 잠깐 배경색으로 표시한다.

저장 중(`pending`)에는 지금처럼 입력이 잠기고, 애니메이션이 저장 요청을 기다리게 하지 않는다.

## 마이그레이션

마이그레이션 파일 두 개. 코드 배포 앞뒤로 하나씩 적용해, 그 사이에 저장한 사용자도 값을 잃지 않게 한다.

**A. 배포 전: 세대 값 채우기** (옛 코드와 함께 동작한다. 옛 코드가 아는 키만 쓴다)

대상 키가 비어 있을 때만 채운다. 이미 세대 값이 있으면 건드리지 않는다.

- 세대 월소득: 본인·배우자 소득이 둘 다 있으면 합. 그 외는 비워 둔다. 한 사람 소득만 있는 경우는 지금 "확인 필요"이므로, 옮기면 부적합이 새로 생길 수 있다. 합이 9007199254740991을 넘어도 비워 둔다.
- 탈퇴 대기 중인 계정의 행은 쓰기 트리거가 막으므로, A와 B 모두 이관하는 동안 해당 트리거를 끈다.
- 세대 무주택 여부:
  - 본인이 `owned`이면 `owned`. 배우자의 `owned`는 혼인 상태가 `married`일 때만 `owned`로 옮긴다. 지금 판정이 예비부부의 배우자 소유를 부적합으로 보지 않기 때문이다.
  - 본인이 `not_owned`이고, 배우자도 `not_owned`이거나 혼인 상태가 `other`이면 `not_owned`.
  - 그 외는 비워 둔다.

**코드 배포**

- 새 코드는 드롭될 컬럼을 조회하지도 보내지도 않는다.
- `parseHousingConditions`가 읽을 때 옛 키를 새 구조로 바꾼다. 이 변환은 B 이후에도 남겨 둔다.
  - `lowIncomeEligible`이 없으면 옛 키로 만든다: `benefitRecipient`, `nearPovertyEligible`, `supportedSingleParent` 중 하나라도 `true`면 `true`. 수급·차상위가 둘 다 `false`면 `false`. 수급·차상위 키가 하나라도 있었으면 `null`(잘 모르겠어요). 그 외는 넣지 않는다.
  - `singleParent`, `supportedSingleParent`, `accessibleHousingEligible`, `benefitRecipient`, `nearPovertyEligible`과 각 자녀의 `adoptedOn`은 버린다. 조건 전체를 무효로 만들지 않는다.
- 옛 형식의 초안(옛 질문 번호, 옛 키)을 만나도 오류 없이 동작한다. 무시할지 변환할지는 구현자 판단이다.
- 입양일이 있던 자녀는 `bornOn`을 비운다. 출생 연월만 남기면 신생아가구 공고에서 부적합이 새로 생기기 때문이다. B도 같다.
- 이 상태에서 옛 저장 함수와 동작한다. 저장하면 개인별 컬럼이 비워지지만 A에서 이미 옮겼다.

**B. 배포 후: 정리** (한 트랜잭션)

- `housing_conditions`에 위 변환과 같은 규칙을 적용해 옛 키를 없앤다. 결과가 빈 객체면 `null`.
- 작성 중인 초안을 비운다. `draft = null`, `version`은 새 값으로 바꿔 열려 있던 탭이 충돌로 처리되게 한다. 적용된 조건은 그대로다.
- `applicant_monthly_income_krw`, `partner_monthly_income_krw`, `applicant_home_ownership`, `partner_home_ownership`을 드롭한다.
- `write_household_condition_draft`를 드롭된 컬럼 없이 다시 만든다(권한 부여 포함).

**알고 넘어가는 변화**

- 혜택의 전세자금 보증 판정(`guaranteeChecks`)이 "신청인과 배우자"가 아니라 "세대 전원" 기준이 된다. 세대 값이 이미 `owned`인데 부부는 무주택이던 사용자는 이 항목이 통과에서 미충족으로 바뀐다. 문구도 세대 기준으로 고친다.
- A와 코드 배포 사이에 옛 코드로 개인별 값을 새로 저장한 경우는 옮겨지지 않는다. 세 단계를 이어서 적용한다.

## 손대는 곳

- `entities/household-profiles`: `model/types.ts`, `lib/parseHousingConditions.ts`, `api/getHouseholdProfile.ts`
- `entities/housing-notices/lib/assessHousingNotice.ts`, `entities/benefits/lib/evaluateBenefit.ts`
- `features/household-profiles`: `lib/conditionDraft.ts`, `lib/conditionSummary.ts`, `lib/parseHouseholdProfile.ts`, `model/updateConditionDraft.ts`, `ui/*`
- `widgets/household-conditions/ui/AppliedConditionGroups.tsx`
- `shared/ui`: 선택 버튼 묶음 컴포넌트, 필요하면 `Button`
- `supabase/migrations`, `supabase/tests`(드롭되는 컬럼을 쓰는 `account_withdrawals.test.sql` 포함)
- 위 파일의 `*.test.mjs`

## 확인 방법

- 기존 단위 테스트를 새 구조로 고치고, 이관 규칙·빈 값으로 지우기·폐기 키 무시에 대한 테스트를 더한다.
- 마이그레이션은 개인별 값만 있는 행, 세대 값이 이미 있는 행, 예비부부이고 배우자만 소유인 행, 폐기 키가 있는 행, 초안이 있는 행으로 확인한다.
- 브라우저에서 4단계를 끝까지 진행해 저장하고, 항목별 편집과 답 지우기, 이전·다음 전환, 동작 줄이기 설정을 확인한다.

## 구현자에게 맡기는 것

- 컴포넌트 분할과 파일 이름, 문구 세부.
- 애니메이션의 정확한 시간·이징 값.
- `getHouseholdProfile`의 `42703` 레거시 분기를 남길지 여부.
