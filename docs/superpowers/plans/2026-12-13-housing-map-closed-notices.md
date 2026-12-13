# 주택 공고 지도: 접수 종료 공고 남기기 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 마감된 임대·분양 공고가 지도에서 사라지지 않고 "접수 종료" 필터와 공고 직접 열기로 다시 보이게 한다.

**Architecture:** 임대 데이터는 이미 남아 있으므로 `toMapNotices`가 마감 공고를 걸러 내지 않게 하고, 지도 필터가 기본으로 숨긴다. 청약홈 스냅샷은 120일 수집 범위 밖으로 밀려난 이전 공고를 이어 붙여 남긴다.

**Tech Stack:** Next.js 16 서버 컴포넌트, React 19(React Compiler), Supabase, Node `node --test`(`.ts`를 바로 import).

**Spec:** `docs/superpowers/specs/2026-12-13-housing-map-closed-notices-design.md`

## Global Constraints

- 마감 공고는 기한 없이 남긴다. 지도 기본 화면(상태를 고르지 않음)에는 접수 중·예정만 보인다.
- 상태 이름은 `'접수 종료'`. 마감 표시 문구는 `'12. 3. 마감'`(`formatMonthDay` + `' 마감'`), 강조색 없음(`urgent: false`).
- 분양 목록 화면의 60일 규칙(`CLOSED_DAYS = 60`)과 임대 목록 화면은 바꾸지 않는다.
- 청약홈 수집 범위 120일(`COLLECT_DAYS`) 안의 공고는 새로 받은 것만 쓴다(취소·정정 공고가 되살아나면 실패).
- FSD 의존 방향, `type` Props, `export default function`, `useMemo`/`useCallback` 금지, 상수 비교(`=== MapNoticeStatus.CLOSED`).
- 확인 명령: `node --test <파일>`, `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm format:check`, `pnpm build`.

## Review Focus

1. 이전 스냅샷을 읽지 못하면(Supabase 오류, 깨진 JSON) 보관 공고 없이 덮어쓰지 말고 실패해야 한다. → Task 1 테스트.
2. 같은 청약홈 id가 이전 스냅샷과 새 수집에 모두 있으면 새 것만 남아야 한다(중복 핀). → Task 1 테스트.
3. 공고 상세의 "지도에서 보기"로 마감 공고를 열면(`?notice=`), 상태 필터가 비어 있어도 패널과 핀이 보여야 한다. → Task 3 테스트(`selectedPinPlaces`, `mapNoticeKey`).
4. "접수 종료"만 고르고 마감 임박순이면 가장 최근에 마감된 공고가 위에 와야 한다. → Task 3 테스트.
5. 수도권 밖·중복·취소된 마감 임대가 지도에 끼면 안 된다. → Task 2 테스트.

---

### Task 0: 작업 공간

- [ ] **Step 1:** `superpowers:using-git-worktrees`로 `feat/housing-map`에서 `feat/housing-map-closed-notices` 워크트리를 만든다.
- [ ] **Step 2:** 메인 체크아웃의 이 계획과 설계 문서(`docs/superpowers/specs/2026-12-13-housing-map-closed-notices-design.md`)를 워크트리로 복사해 커밋한다: `docs: plan closed notices on the housing map`.
- [ ] **Step 3:** `node --test "{entities,features,shared,widgets,scripts}/**/*.test.mjs"` → 전부 통과(기준선 기록).

### Task 1: 청약홈 스냅샷에 오래된 공고 이어 붙이기

**Files:**

- Modify: `scripts/applyhome/sync.mjs`
- Test: `scripts/applyhome/sync.test.mjs`

**Interfaces:**

- Produces: `export function collectFrom(now: Date): string` — `koreanToday(now.getTime() - COLLECT_DAYS * DAY)`. `collectSales`가 이 값을 조건으로 쓴다.
- Produces: `export function archiveSales(previous: SaleNotice[], fresh: SaleNotice[], from: string): SaleNotice[]` — `previous` 가운데 `announceDate < from`이고 `fresh`에 같은 `id`가 없는 공고를 `fresh` 뒤에 붙여 돌려준다.
- `syncSales`는 이전 스냅샷 공고를 읽어(`client`가 있으면 `applyhome_sales` id 1의 `snapshot.notices`, 없으면 `directory/applyhome.json`의 `notices`) `linkSaleNotices(archiveSales(previous, sales, collectFrom(now)), catalog)`를 정렬해 쓴다. 행·파일이 없으면 `[]`, 그 밖의 읽기·파싱 오류는 throw.

- [ ] **Step 1: 실패하는 테스트**

```js
test('archiveSales keeps only previous notices older than the collection window', () => {
  const old = { id: 'old', announceDate: '2026-07-01' };
  const inWindow = { id: 'cancelled', announceDate: '2026-11-01' };
  const both = { id: 'both', announceDate: '2026-07-02', title: 'previous' };
  const fresh = [
    { id: 'both', announceDate: '2026-07-02', title: 'fresh' },
    { id: 'new', announceDate: '2026-12-01' },
  ];
  const result = archiveSales([old, inWindow, both], fresh, '2026-08-15');
  assert.deepEqual(
    result.map(({ id }) => id),
    ['both', 'new', 'old'],
  );
  assert.equal(result[0].title, 'fresh');
});

test('collectFrom is 120 days before today in Korea', () => {
  assert.equal(collectFrom(now), '2026-08-15');
});

test('syncSales carries archived notices from the previous snapshot', async (t) => {
  // applyhome.json에 announceDate '2026-07-01'인 공고 'old'(catalogSlugs: [])를 두고 mockApi 기본 응답으로 실행
  // → 결과 snapshot.notices의 id에 '1'과 'old'가 모두 있다.
});

test('an unreadable previous snapshot fails without writing', async (t) => {
  // applyhome.json = '{broken' → syncSales rejects, 파일 내용은 '{broken' 그대로
});
```

- [ ] **Step 2:** `node --test scripts/applyhome/sync.test.mjs` → 새 테스트 FAIL(export 없음).
- [ ] **Step 3:** 위 Interfaces대로 구현한다. 이전 스냅샷 읽기는 `collectSales`·`readCatalog`와 같은 `Promise.all`에 넣는다. 함수 주석 "최근 120일에 모집공고한" 옆에 이어 붙이기 설명을 한 줄 더한다.
- [ ] **Step 4:** `node --test scripts/applyhome/sync.test.mjs` → 전부 PASS(기존 'incomplete response' 테스트 포함).
- [ ] **Step 5:** 커밋 `feat(applyhome): keep notices that fall out of the 120-day window`

### Task 2: 지도 데이터에 마감 공고 포함

**Files:**

- Modify: `features/housing-map/model/types.ts`, `features/housing-map/lib/toMapNotices.ts`, `entities/sale-notices/lib/listSales.ts`
- Test: `features/housing-map/lib/toMapNotices.test.mjs`, `entities/sale-notices/lib/listSales.test.mjs`, `features/housing-map/lib/mapNoticeKey.test.mjs`

**Interfaces:**

- Produces: `MapNoticeStatus = { OPEN: '접수 중', UPCOMING: '접수 예정', CLOSED: '접수 종료' }`. `mapSearchParams`는 `Object.values`로 읽으므로 `status=접수 종료`를 자동으로 받는다.
- Produces: `listSales({ snapshot, catalog, household, now, closedDays? }: Input)` — `closedDays?: number | null`, 기본 `CLOSED_DAYS`(60), `null`이면 마감 기간 제한 없음. 청약홈(`closedRecently`)과 카탈로그(`fromCatalog`의 `recent`) 양쪽에 적용.
- `toMapNotices`: `listSales(..., closedDays: null)`. `rentalStatus`·`saleStatus`에 `CLOSED → MapNoticeStatus.CLOSED`. 임대는 `isRentalListTarget`이거나, 임대·`isCapitalArea`·`!duplicateOf`·`pdfStatus !== CANCELLED`이면서 요약 상태가 `ApplicationStatus.CLOSED`인 공고를 포함한다(`isCapitalArea`는 `isHousingDetailTarget.ts`에서 export돼 있다).

- [ ] **Step 1: 실패하는 테스트**
  - `toMapNotices`: 마감된 수도권 임대(`endsOn: '2026-10-01'`, 이번 규격 위치·좌표 있음) → `status === '접수 종료'`, `closesOn === '2026-10-01'`로 포함. 같은 조건에서 `regions: ['부산광역시 해운대구']`, `duplicateOf: 'sh-1'`, `pdfStatus: 'cancelled'`인 공고는 각각 빠진다.
  - `toMapNotices`: 120일 넘게 지난 청약홈 분양(`application.endsOn: '2026-08-01'`)과 마감된 카탈로그 분양이 `'접수 종료'`로 포함.
  - `listSales`: 같은 청약홈 공고가 기본값에서는 빠지고 `closedDays: null`이면 포함.
  - `mapNoticeKey`: 마감된 임대 slug → 그 slug(이제 지도가 보여주므로 상세의 "지도에서 보기"가 생긴다).
- [ ] **Step 2:** 세 테스트 파일 실행 → 새 테스트 FAIL.
- [ ] **Step 3:** Interfaces대로 구현한다. `toMapNotices` 함수 주석과 `isRentalListTarget` 호출부에 마감 임대 조건을 설명하는 한 줄을 남긴다.
- [ ] **Step 4:** `node --test features/housing-map/lib/*.test.mjs entities/sale-notices/lib/*.test.mjs` → PASS.
- [ ] **Step 5:** 커밋 `feat(map): include closed notices in map data`

### Task 3: 지도 필터·정렬·표시

**Files:**

- Modify: `features/housing-map/lib/filterMapNotices.ts`, `features/housing-map/lib/sortMapResults.ts`, `features/housing-map/lib/describeMapNotice.ts`, `features/housing-map/ui/MapFilterBar.tsx`, `shared/ui/KakaoMap.tsx`, `views/housing-maps/ui/HousingMapView.tsx`
- Test: `filterMapNotices.test.mjs`, `sortMapResults.test.mjs`, `describeMapNotice.test.mjs`, `selectedPinPlaces.test.mjs` (모두 `features/housing-map/lib/`)

**Interfaces:**

- Consumes: `MapNoticeStatus.CLOSED` (Task 2).
- `filterMapNotices`: `filters.statuses`가 비어 있으면 `status === MapNoticeStatus.CLOSED`인 공고를 뺀다.
- `sortMapResults` `DEADLINE`: 접수 종료가 아닌 공고(마감일 오름차순) 뒤에 접수 종료 공고(마감일 내림차순). `LATEST`는 그대로.
- `noticeTiming`: `CLOSED`이고 `closesOn`이 있으면 `{ text: '12. 3. 마감', urgent: false }`, 없으면 `null`.
- `MapPoint`에 `faded?: boolean` 추가. `MapPin`은 `faded`면 `opacity-55`를 준다(톤·클러스터링은 바꾸지 않는다). `HousingMapView`는 세 군데 핀 생성에서 `faded: notice.status === MapNoticeStatus.CLOSED`를 넘긴다.
- `MapFilterBar` "접수 상태"에 `<SelectItem value={MapNoticeStatus.CLOSED}>`를 추가한다.
- 고른 공고는 `resolveSelection(notices, …)`가 필터와 무관하게 찾고, `selectedPinPlaces`는 `matching`에 없으면 위치 있는 주소를 모두 그린다. 그래서 `?notice=`로 연 마감 공고는 추가 코드 없이 보인다. 테스트로만 고정한다.

- [ ] **Step 1: 실패하는 테스트**
  - `filterMapNotices`: 공고 OPEN·CLOSED → `emptyMapFilters`면 OPEN만, `statuses: ['접수 종료']`면 CLOSED만.
  - `sortMapResults`: `closesOn` OPEN `'2026-12-20'`, CLOSED `'2026-11-01'`, CLOSED `'2026-12-01'`, OPEN `'2026-12-15'` → DEADLINE 순서 `12-15, 12-20, 12-01, 11-01`.
  - `noticeTiming({ status: '접수 종료', opensOn: null, closesOn: '2026-12-03' }, '2026-12-13')` → `{ text: '12. 3. 마감', urgent: false }`.
  - `selectedPinPlaces`: CLOSED 공고가 `filterMapNotices(…, emptyMapFilters, null)` 결과에 없어도 위치 있는 주소 순번을 모두 돌려준다.
- [ ] **Step 2:** 네 파일 실행 → 새 테스트 FAIL(`selectedPinPlaces`는 이미 PASS여도 된다).
- [ ] **Step 3:** Interfaces대로 구현한다.
- [ ] **Step 4:** `node --test "{entities,features,shared,widgets,scripts}/**/*.test.mjs"` → 전부 PASS. `pnpm exec tsc --noEmit && pnpm lint && pnpm format:check` → 오류 없음.
- [ ] **Step 5:** 커밋 `feat(map): filter, sort and fade closed notices`

### Task 4: 문서와 확인

**Files:**

- Modify: `docs/superpowers/specs/2026-12-13-housing-map-design.md`("하지 않는 것"의 접수 끝난 공고 줄), `docs/state-management.md`(지도 상태 절에 "상태를 고르지 않으면 접수 종료는 숨김" 한 줄)

- [ ] **Step 1:** 위 두 문서를 고친다. 원래 설계의 줄은 지우지 말고 새 설계 문서를 가리키는 문장으로 바꾼다.
- [ ] **Step 2:** `pnpm build` → 성공.
- [ ] **Step 3:** `pnpm dev`로 `/housing/map`, `/housing/map?status=접수 종료`를 열어 기본 화면에 마감 공고가 없고, 필터를 고르면 흐린 핀과 "N. N. 마감" 표시가 나오는지 본다. 마감 공고가 아직 없으면 그렇다고 기록한다.
- [ ] **Step 4:** 커밋 `docs(map): note closed notices on the map`
