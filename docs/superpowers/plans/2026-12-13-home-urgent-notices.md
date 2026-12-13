# 메인페이지: 놓치면 안 되는 공고 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 메인페이지가 임대·분양 공고를 섞어 "마감 임박 / 곧 접수 시작 / 새로 올라온 공고"로 보여준다.

**Architecture:** `app/page.tsx`가 카탈로그·공고문 정리 내용·청약홈 스냅샷·가구 조건을 가져와 순수 함수 `pickHomeHighlights`에 넘기고, 그 결과를 `views/support-hubs`의 새 미리보기 컴포넌트가 그린다. 분양은 `listSales`를 그대로 써서 중복·정정 정리를 다시 만들지 않는다. 지원 혜택 쪽은 건드리지 않는다.

**Tech Stack:** Next.js 16 (Server Components, `"use cache"`), React 19 + React Compiler, Tailwind 4, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-13-home-urgent-notices-design.md`

## Global Constraints

- **작업 위치**: `main`에서 가지를 딴 worktree `feat/home-urgent-notices`. 지금 가지(`feat/housing-map`)에는 `main`의 `isNew`(`a3db7a9`)가 없고, 이 작업은 지도와 무관하다. 스펙과 이 계획 파일은 지금 worktree에 커밋되지 않은 채 있으니 새 worktree로 복사해 첫 커밋에 넣는다.
- `CLAUDE.md`의 규칙: FSD 단방향 의존, Props는 `type`, `export default function`, `useMemo`/`useCallback` 금지, enum 대신 `const` + `as const`, 값 비교는 상수로.
- `features/*/lib`와 `entities/*/lib`의 값 import는 `.ts` 확장자를 붙인 상대 경로로 쓴다(`node --test`가 그대로 실행한다). 타입은 `import type`.
- 날짜는 모두 한국 날짜 `YYYY-MM-DD`(`koreanToday`)로 센다. 기간은 7일.
- 섹션마다 5건까지.
- 새 색·글꼴·의존성을 들이지 않는다. 기존 `hub-*` 유틸리티와 `shared/ui/Badge`를 쓴다.
- 커밋 메시지는 기존처럼 영어 conventional commit.

## Review Focus

1. **한쪽 데이터만 있음**: 카탈로그가 `null`이거나 청약홈 스냅샷이 `null`이어도 받은 쪽 공고는 나온다. → Task 2
2. **시작일을 모르는 임대**: 마감일만 알고 시작일을 몰라 상태가 `접수 일정 확인 필요`인 공고도 마감이 7일 안이면 "마감 임박"에 나온다. → Task 2
3. **자정 직후**: 한국 시간 00:30(UTC로는 전날)에 오늘 마감인 공고가 `오늘 마감`으로 나온다. → Task 2
4. **같은 공고 두 번**: 청약홈 공고와 묶인 카탈로그 분양 공고는 한 번만 나온다. → Task 2
5. **긴 제목과 배지 두 개**: 390px에서 줄이 넘치거나 D-day 칸이 밀리지 않는다. → Task 4

---

### Task 1: 분양 목록 항목에 접수 시작일 넣기

"곧 접수 시작"을 고르려면 분양 항목의 시작일이 필요한데 `SaleListItem`에는 마감일만 있다.

**Files:**

- Modify: `entities/sale-notices/model/types.ts` (`SaleListItem`)
- Modify: `entities/sale-notices/lib/listSales.ts` (`fromApplyhome`, `fromCatalog`)
- Test: `entities/sale-notices/lib/listSales.test.mjs`

**Interfaces:**

- Produces: `SaleListItem.opensOn: string | null` — 접수 시작일 `YYYY-MM-DD`. 청약홈 공고는 `application.startsOn`, 카탈로그 공고는 이미 계산해 둔 `opensOn`.

- [ ] **Step 1: 실패하는 테스트 쓰기**

`listSales.test.mjs`에 추가한다. 기존 `deepEqual` 기대값에도 `opensOn`을 넣는다.

```js
test('carries the day applications open', () => {
  const [applyhome] = list({ snapshot: snapshot(sale()) });
  assert.equal(applyhome.opensOn, '2026-12-10');
  const [catalog] = list({ catalog: [item('lh-1')] });
  assert.equal(catalog.opensOn, '2026-12-10');
  const [undated] = list({ catalog: [item('lh-2', { startsOn: null })] });
  assert.equal(undated.opensOn, null);
});
```

- [ ] **Step 2: 실패 확인** — `node --test entities/sale-notices/lib/listSales.test.mjs` → 새 테스트 FAIL
- [ ] **Step 3: `opensOn`을 타입과 두 변환 함수에 넣기**
- [ ] **Step 4: 통과 확인** — 같은 명령 → 전부 PASS. `pnpm exec tsc --noEmit` 통과
- [ ] **Step 5: 커밋** — `feat(sales): carry the application start date on sale list items` (스펙·계획 문서 포함)

---

### Task 2: 공고를 섹션으로 고르는 순수 함수

**Files:**

- Create: `features/home-highlights/model/types.ts`
- Create: `features/home-highlights/lib/pickHomeHighlights.ts`
- Create: `features/home-highlights/lib/highlightDateLabel.ts`
- Test: `features/home-highlights/lib/pickHomeHighlights.test.mjs`, `features/home-highlights/lib/highlightDateLabel.test.mjs`

**Interfaces:**

- Consumes: Task 1의 `SaleListItem.opensOn`. 기존 `listSales`, `isRentalListTarget`, `currentHousingDetail`, `toHousingNoticeSummary`, `isNewlywedNotice`, `matchNoticeRegions`, `koreanToday`, `formatHousingLocations`.
- Produces:

```ts
// model/types.ts
export const HighlightSection = { CLOSING: 'closing', OPENING: 'opening', NEW: 'new' } as const;
export type HighlightSection = (typeof HighlightSection)[keyof typeof HighlightSection];

export const HighlightKind = { RENT: '임대', SALE: '분양' } as const;
export type HighlightKind = (typeof HighlightKind)[keyof typeof HighlightKind];

export const HIGHLIGHT_DAYS = 7;
export const HIGHLIGHT_LIMIT = 5;

export type HomeHighlight = {
  /** 임대는 slug, 분양은 href */
  key: string;
  href: string;
  title: string;
  kind: HighlightKind;
  /** 임대는 공급 유형('행복주택'), 분양은 SaleKind */
  typeLabel: string;
  /** 임대만 */
  supplier: string | null;
  location: string;
  /** 섹션의 기준 날짜: 마감일, 시작일, 공고일 */
  date: string;
  /** 오늘부터 date까지 날 수. NEW는 0 이하 */
  days: number;
  /** '신혼부부 특공 40세대 · 신생아 특공 30세대', '신혼부부 대상' 등. 없으면 null */
  newlywed: string | null;
  desiredRegion: boolean;
};

export type HomeHighlightGroup = {
  section: HighlightSection;
  items: HomeHighlight[]; // 최대 HIGHLIGHT_LIMIT
  total: number; // 자르기 전 개수
};

// lib/pickHomeHighlights.ts
type Input = {
  /** 못 불러왔으면 null */
  catalog: MyhomeCatalogItem[] | null;
  facts: HousingDetailRow[];
  snapshot: SaleSnapshot | null;
  household: HouseholdProfile | null;
  now: number;
};
/** 비어 있지 않은 섹션만, CLOSING → OPENING → NEW 순서로 */
export function pickHomeHighlights(input: Input): HomeHighlightGroup[];

// lib/highlightDateLabel.ts
export function highlightDateLabel(section: HighlightSection, days: number, date: string): string;
```

**정한 규칙** (스펙 "공고 고르기"를 값으로 옮긴 것):

- 후보: 임대는 `isRentalListTarget`을 통과한 카탈로그 공고, 분양은 `listSales(...)` 중 `status !== SaleStatus.CLOSED`.
- `CLOSING`: 마감일이 오늘~오늘+7일이고 상태가 `접수 예정`이 아니다(`접수 중`과 `접수 일정 확인 필요` 포함).
- `OPENING`: 상태가 `접수 예정`이고 시작일이 내일~오늘+7일.
- `NEW`: 위 둘에 안 들어갔고 `isNew`가 참(공고일이 오늘 포함 최근 7일).
- 정렬: `CLOSING`·`OPENING`은 `date` 오름차순, `NEW`는 내림차순. 같으면 `newlywed !== null`이 먼저, 그다음 제목.
- `newlywed`: 임대는 `isNewlywedNotice(title)`이거나 정리된 `targetGroups`에 `NEWLYWED`·`ENGAGED`·`NEWBORN`이 있으면 `'신혼부부 대상'`. 분양은 `hasNewlywedUnits ? (newlywed ?? '신혼부부 대상') : null`.
- `desiredRegion`: `household`가 있고 `matchNoticeRegions(household.desired_regions, regions).matched.length > 0`.
- 날짜 문구: `CLOSING` 0일 → `오늘 마감`, 그 밖 → `D-3`. `OPENING` 1일 → `내일 시작`, 그 밖 → `D-3`. `NEW` → `12. 11.`(월. 일.).

- [ ] **Step 1: 실패하는 테스트 쓰기**

`features/housing-map/lib/toMapNotices.test.ts`와 `listSales.test.mjs`의 픽스처 모양을 따른다. `noon = Date.parse('2026-12-13T12:00:00+09:00')`.

`pickHomeHighlights.test.mjs`:

```js
test('puts a rental closing in three days under closing soon', ...)
// 임대 startsOn 12-10, endsOn 12-16 → [{section:'closing', items:[{days:3, date:'2026-12-16', kind:'임대', href:'/housing/sh-1'}], total:1}]

test('puts a sale opening tomorrow under opening soon', ...)
// 청약홈 application 12-14~12-16 → section 'opening', days 1, href '/housing/sales/1'

test('puts a freshly announced notice that is neither under new', ...)
// 임대 announceDate 12-11, startsOn 12-28, endsOn 12-31 → section 'new', date '2026-12-11', days -2

test('lists a notice in the first section it fits only', ...)
// announceDate 12-12, 마감 12-15 → 'closing'에만. 'new' 그룹 없음

test('leaves out notices beyond seven days and closed ones', ...)
// 마감 12-21(8일 뒤, 공고일 11-01) → 결과 []. 마감 12-20(7일 뒤) → 'closing'

test('keeps a rental with an unknown start date when it closes soon', ...)   // Review Focus 2
// startsOn null, endsOn 12-15 → 'closing', days 2

test('counts days in Korean time just after midnight', ...)                    // Review Focus 3
// now = Date.parse('2026-12-13T00:30:00+09:00'), 임대 12-10~12-13 → days 0

test('shows a sale linked to a catalog notice once', ...)                      // Review Focus 4
// snapshot sale catalogSlugs:['lh-1'] + catalog에 분양 'lh-1' → 전체 items 길이 1

test('still lists sales without the catalog, and rentals without Applyhome', ...) // Review Focus 1
// catalog:null + snapshot → 분양 나옴. snapshot:null + catalog → 임대 나옴. 둘 다 null → []

test('sorts by date, then newlywed supply first', ...)
// 같은 마감일 두 건 중 제목에 '신혼희망타운'이 있는 쪽이 먼저

test('cuts each section to five and reports the total', ...)
// 접수 예정 7건 → items.length 5, total 7

test('marks notices in a desired region', ...)
// household.desired_regions ['서울특별시'] + 임대 regions ['서울특별시 서초구'] → desiredRegion true. household null → false
```

`highlightDateLabel.test.mjs`:

```js
assert.equal(highlightDateLabel('closing', 0, '2026-12-13'), '오늘 마감');
assert.equal(highlightDateLabel('closing', 3, '2026-12-16'), 'D-3');
assert.equal(highlightDateLabel('opening', 1, '2026-12-14'), '내일 시작');
assert.equal(highlightDateLabel('opening', 4, '2026-12-17'), 'D-4');
assert.equal(highlightDateLabel('new', -2, '2026-12-11'), '12. 11.');
```

- [ ] **Step 2: 실패 확인** — `node --test features/home-highlights/lib/` → FAIL (모듈 없음)
- [ ] **Step 3: 타입과 두 함수 구현**
- [ ] **Step 4: 통과 확인** — 같은 명령 → 전부 PASS. `pnpm exec tsc --noEmit`, `pnpm lint` 통과
- [ ] **Step 5: 커밋** — `feat(home): pick closing, opening and new notices for the home page`

---

### Task 3: 메인 화면 바꾸기

**Files:**

- Create: `views/support-hubs/ui/HighlightsPreview.tsx`
- Create: `views/support-hubs/ui/HighlightsLoading.tsx`
- Delete: `views/support-hubs/ui/HousingPreview.tsx`
- Modify: `views/support-hubs/ui/SupportHubView.tsx`
- Modify: `app/page.tsx`
- Modify: `docs/architecture.md` (도메인 표에 `home-highlights` 한 줄)

**Interfaces:**

- Consumes: `pickHomeHighlights`, `highlightDateLabel`, `HomeHighlightGroup`, `HighlightSection`, `HIGHLIGHT_LIMIT` (Task 2).
- Produces: `HighlightsPreview({ groups }: { groups: HomeHighlightGroup[] | null })` — `null`은 양쪽 데이터를 모두 못 불러온 경우. `SupportHubView({ highlights, benefits }: { highlights: ReactNode; benefits: ReactNode })`.

- [ ] **Step 1: `app/page.tsx`의 `RecentNotices`를 `Highlights`로 바꾸기**

`Promise.all`로 `requestTime()`, `getMyhomeCatalog().catch(() => null)`, `getHousingDetails().catch(() => [])`, `getSaleSnapshot().catch(() => null)`, 가구 조건(`app/housing/sales/page.tsx`의 `currentHousehold`와 같은 방식, 실패하면 `null`)을 받는다. 카탈로그와 스냅샷이 둘 다 없으면 `groups={null}`. `newlywedTargets` 상수와 안 쓰는 import는 지운다. Suspense fallback은 `<HighlightsLoading />`.

- [ ] **Step 2: `SupportHubView` 배치 바꾸기**

머리말은 그대로 둔다. 아래 영역은 `grid items-start gap-x-12 gap-y-10 lg:grid-cols-2` 격자(모바일 한 칸, 데스크톱 두 칸)이고, 자식은 `{highlights}` 다음에 지원 혜택 `<section>`이다. `HighlightsPreview`와 `HighlightsLoading`은 `<section>`들을 fragment로 돌려줘서 격자의 칸이 된다(마감 임박이 없으면 곧 접수 시작이 첫 칸을 채운다). 격자 아래에 `임대 공고 모두 보기`(`/housing`) · `분양 공고 모두 보기`(`/housing/sales`) 링크 줄을 둔다. 지원 혜택 섹션의 `모두 보기`는 그대로다.

- [ ] **Step 3: `HighlightsPreview` 만들기**

섹션 제목과 더 보기 주소:

| section   | 제목             | 임대 더 보기                              | 분양 더 보기                                    |
| --------- | ---------------- | ----------------------------------------- | ----------------------------------------------- |
| `closing` | 마감 임박        | `/housing?status=접수 중&sort=deadline`   | `/housing/sales?status=접수 중&sort=deadline`   |
| `opening` | 곧 접수 시작     | `/housing?status=접수 예정&sort=deadline` | `/housing/sales?status=접수 예정&sort=deadline` |
| `new`     | 새로 올라온 공고 | `/housing`                                | `/housing/sales`                                |

주소의 값은 `ApplicationStatus`·`SaleStatus`·`HousingSort`·`SaleSort` 상수와 `URLSearchParams`로 만든다.

- 섹션: `<section aria-labelledby>` + `hub-list-heading` 제목 + `border-b`. 목록은 `divide-hub-line divide-y`.
- 줄: `Link`(`prefetch={false}`, `hover:bg-hub-row-hover`, `py-4`) 안에 두 칸. 왼쪽은 날짜 문구(`highlightDateLabel`) — 너비 고정(`w-16 shrink-0`), `text-sm font-bold tabular-nums`, `closing`·`opening`에서 `days <= 3`이면 `text-amber-800`, 그 밖은 `text-hub-accent`, `new`는 `text-hub-muted font-medium`. 오른쪽은 제목(`hub-result-title`), 그 아래 `[typeLabel, supplier, location]`을 `·`로 이은 줄(`text-hub-muted text-sm`), 그 아래 배지 줄(`newlywed` → `Badge tone="accent"`, `desiredRegion` → `Badge` 기본 톤 `희망 지역`). 배지가 없으면 그 줄은 없다.
- `D-3`은 화면 낭독기용으로 `<span className="sr-only">`에 `3일 뒤 마감` / `3일 뒤 접수 시작`을 함께 넣고 `D-3`에는 `aria-hidden`.
- `total > items.length`이면 목록 아래에 `외 {total - items.length}건` + 임대·분양 더 보기 링크 두 개(`hub-source-link text-sm`, `min-h-11`).
- `groups`가 `[]`: 섹션 하나에 `이번 주에 마감하거나 시작하는 공고가 없어요.` (`text-hub-muted py-4 text-sm`). `null`: `공고를 불러오지 못했습니다.`

- [ ] **Step 4: `HighlightsLoading` 만들기**

제목 자리(`Skeleton h-7 w-28`)와 `LoadingSkeleton variant="preview" rows={3}`을 가진 섹션 두 개를 fragment로. 첫 섹션에만 `label="주택 공고를 불러오는 중이에요."`.

- [ ] **Step 5: `HousingPreview.tsx` 지우고 문서 고치기** — `docs/architecture.md` 도메인 표에 `home-highlights` (features만 ✓, 라우트 `/`) 추가
- [ ] **Step 6: 확인** — `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm format:check` 통과. `node --test features/home-highlights/lib/ entities/sale-notices/lib/` PASS
- [ ] **Step 7: 커밋** — `feat(home): show closing, opening and new notices on the home page`

---

### Task 4: 화면 확인과 다듬기 (oil-ui)

**Files:**

- Modify: Task 3의 UI 파일 (필요한 만큼)

- [ ] **Step 1: 스크린샷** — 새 worktree에서 dev 서버를 다른 포트로 띄우고(`pnpm dev -p 3100`, 끝나면 이 프로세스만 끈다):

```
node ~/.claude/skills/oil-ui/scripts/shoot.mjs http://localhost:3100/ --size desktop,desktop:full,mobile,mobile:full --review-pack --wait 3000 --out <scratchpad>/home-after
```

`lint` 경고(콘솔 오류, 가로 넘침, 기계적 시각 문제)가 있으면 고치고 다시 찍는다.

- [ ] **Step 2: 직접 보기** — 고치기 전 화면(`/private/tmp/claude-501/s/884306862189/scratchpad/home-baseline/`)과 비교한다. 볼 것: 3초 안에 가장 급한 공고와 D-day가 눈에 들어오는가, 390px에서 긴 제목·배지 두 개가 D-day 칸을 밀지 않는가(Review Focus 5), 검색 영역이 공고보다 튀지 않는가, 섹션이 하나뿐일 때 빈 칸이 어색하지 않은가.
- [ ] **Step 3: 독립 리뷰 한 번** — `~/.claude/skills/oil-ui/references/visual-review.md`의 "기존 화면 다듬기 리뷰"대로 제작 이력이 없는 서브에이전트에게 리뷰 묶음을 넘긴다. 점수는 받지 않는다. 영향이 큰 지적부터 고치고 해당 화면만 다시 찍어 확인한다.
- [ ] **Step 4: 확인** — `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm format:check`
- [ ] **Step 5: 커밋** — `style(home): polish the home notice sections` (고친 것이 있을 때만)
