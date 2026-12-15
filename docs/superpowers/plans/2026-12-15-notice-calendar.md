# 공고 캘린더와 분양 관심 공고 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 분양 공고를 관심 공고로 저장할 수 있게 하고, 임대·분양 접수 일정을 월간 달력으로 보는 `/calendar`를 만든다.

**Architecture:** 1부(Task 1~4)는 청약홈 분양을 `applyhome-<id>` 키로 기존 `saved_housing_notices`에 저장하고 상세·지도·마이페이지에 잇는다. 2부(Task 5~10)는 서버 컴포넌트가 카탈로그·청약홈·관심 공고를 읽어 캘린더용 공고 목록 하나로 합쳐 넘기고, 클라이언트가 주소의 검색 파라미터를 상태로 삼아 달 이동과 필터를 한다. 1부만 따로 머지해도 동작한다.

**Tech Stack:** Next.js 16 서버 컴포넌트, React 19(React Compiler), Supabase, Tailwind 4, react-day-picker 10.x, Node `node --test`(`.ts`를 바로 import).

**Spec:** `docs/superpowers/specs/2026-12-15-notice-calendar-design.md`

## Global Constraints

- FSD 의존 방향 `app → views → widgets → features → entities → shared`. Props는 `type`, 컴포넌트는 `export default function`, `useMemo`/`useCallback` 금지, Enum 대신 `const` 객체 + `as const`, 값 비교는 상수로.
- `node --test`로 돌리는 `lib` 파일은 값 import를 상대 경로 + `.ts` 확장자로 쓴다(기존 `toMapNotices.ts`와 같다). 타입 import는 `@/` 별칭을 써도 된다.
- 화면은 `hub-*` 토큰과 `shared/ui` 컴포넌트로 만든다. 시안(`.oil-ui/calendar/explore/a-month.html`)의 HTML·CSS를 옮기지 않고 모양만 맞춘다.
- 저장 키: 청약홈 분양은 `applyhome-<청약홈 id>`. 임대와 카탈로그 분양은 지금처럼 카탈로그 slug.
- 달력 건수는 접수 시작·마감만 센다. 달력 칸에 이름으로 보이는 것은 관심 공고 일정뿐이다(최대 2개, 넘치면 `+N`).
- 고정 문구: 메뉴 `캘린더`, 제목 `공고 캘린더`, 설명 `임대·분양 공고의 접수 일정을 날짜로 봐요.`, `관심 공고만`, `내 조건에 맞는 공고만`, `필터 초기화`, `캘린더에서 보기`, `이 날은 접수를 시작하거나 마감하는 공고가 없어요.`, `조건에 맞는 공고가 없어요.`, `관심 공고를 불러오지 못했어요.`
- 주소 파라미터: `month`(`YYYY-MM`), `date`(`YYYY-MM-DD`), `kind`(`임대`·`분양`), `region`(시·도), `saved`(`on`), `conditions`(`on`). 모르는 값은 버린다.
- 유형 필터, 캘린더 줄의 저장 버튼, 분양의 원문 변경 표시는 만들지 않는다.
- 확인 명령: `node --test <파일>`, `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm format:check`, 마지막에 `pnpm build`.
- 커밋은 작업마다 한 번. 브랜치의 다른 변경(`app/privacy`, `app/terms`, `widgets/site-footers` 등 이 계획과 무관한 파일)은 건드리거나 함께 커밋하지 않는다.

## Review Focus

1. 같은 분양이 청약홈 키와 카탈로그 slug 양쪽으로 저장돼 있으면 마이페이지에 한 줄만 나오고, 해제하면 둘 다 지워져야 한다. → Task 1(`savedSaleKeys`), Task 4 테스트.
2. 저장한 청약홈 분양이 스냅숏에서 사라졌거나 청약홈을 못 불러오면 마이페이지가 깨지지 않고 `확인 필요`로 나오며 해제할 수 있어야 한다. → Task 4 테스트.
3. 주소에 `month=2026-13`, `date=2026-02-31`, `month`와 다른 달의 `date`처럼 잘못된 값이 와도 달력이 열려야 한다. → Task 6 테스트.
4. 접수 시작일만 있거나 마감일만 있는 공고는 있는 날짜에만 세고, 둘 다 없으면 달력에서 빠져야 한다. 같은 날 시작·마감하면 양쪽에 한 번씩 센다. → Task 5, Task 6 테스트.
5. 1순위 기간이 거주 지역마다 다르거나 이틀 이상이면 일정이 지역·시작·마감으로 나뉘어야 한다. → Task 5 테스트(`saleStages`).

---

## 1부. 분양 관심 공고

### Task 1: 분양 저장 키와 저장 액션

**Files:**

- Create: `entities/sale-notices/lib/saleSaveKey.ts`, `entities/sale-notices/lib/saleSaveKey.test.mjs`
- Create: `supabase/migrations/20261215000300_saved_sale_notices.sql`
- Modify: `features/housing-map/model/types.ts` (`APPLYHOME_KEY_PREFIX`를 새 파일에서 다시 내보낸다)
- Modify: `features/saved-housing-notices/model/setNoticeSaved.ts`
- Modify: `features/saved-housing-notices/ui/SaveNoticeButton.tsx`

**Interfaces:**

- Produces:
  - `APPLYHOME_KEY_PREFIX = 'applyhome-'`
  - `saleSaveKey(id: string): string` → `'applyhome-2026000123'`
  - `parseSaleSaveKey(key: string): string | null` → 청약홈 id, 청약홈 키가 아니면 `null`
  - `savedSaleKeys(id: string, links: ReadonlyMap<string, string>): string[]` → 이 분양이 저장됐다고 볼 모든 키. `links`는 `applyhomeLinks(sales, catalog)`의 결과(카탈로그 slug → 청약홈 id)
  - `SaveNoticeButton`의 새 선택 prop `loginNext?: string` (기본값 `/housing/${slug}`)

- [ ] **Step 1: 실패하는 테스트 작성** (`saleSaveKey.test.mjs`)

```js
test('청약홈 id와 저장 키를 오간다', () => {
  assert.equal(saleSaveKey('2026000123'), 'applyhome-2026000123');
  assert.equal(parseSaleSaveKey('applyhome-2026000123'), '2026000123');
  assert.equal(parseSaleSaveKey('sale-12'), null);
  assert.equal(parseSaleSaveKey('applyhome-'), null);
  assert.equal(parseSaleSaveKey('applyhome-12a'), null);
});

test('묶인 카탈로그 slug도 같은 분양의 저장 키다', () => {
  const links = new Map([
    ['sale-7', '100'],
    ['lh-9', '100'],
    ['sale-8', '200'],
  ]);
  assert.deepEqual(savedSaleKeys('100', links), ['applyhome-100', 'sale-7', 'lh-9']);
  assert.deepEqual(savedSaleKeys('300', links), ['applyhome-300']);
});
```

- [ ] **Step 2: 실패 확인** — `node --test entities/sale-notices/lib/saleSaveKey.test.mjs` → FAIL(모듈 없음)
- [ ] **Step 3: `saleSaveKey.ts` 구현.** 청약홈 id는 숫자만(`^[0-9]+$`) 받는다.
- [ ] **Step 4: 통과 확인** — 같은 명령 → PASS
- [ ] **Step 5: `features/housing-map/model/types.ts`의 `APPLYHOME_KEY_PREFIX` 정의를 지우고 `saleSaveKey.ts`에서 다시 내보낸다.** `node --test features/housing-map/lib/*.test.mjs` → PASS
- [ ] **Step 6: 마이그레이션 작성**

```sql
alter table public.saved_housing_notices
  drop constraint saved_housing_notices_notice_slug_check,
  add constraint saved_housing_notices_notice_slug_check
    check (notice_slug ~ '^((rent|sale|sh|gh|lh|gh-apply-[0-9]+)-[0-9]+|applyhome-[0-9]+)$');
```

- [ ] **Step 7: `setNoticeSaved` 고치기.**
  - slug가 `parseSaleSaveKey`로 풀리면 청약홈 분양으로 처리하고, 아니면 지금 흐름 그대로 둔다.
  - 저장: `getSaleSnapshot()`에서 id로 공고를 찾는다. 없으면 `'공고를 확인할 수 없어요.'`. `saveHousingNotice`에 `{ notice_slug: saleSaveKey(id), title, kind: MyhomeKind.SALE, location: notice.location, official_url: notice.url || null }`을 넘긴다. `official_snapshot`은 넣지 않는다.
  - 해제: `savedSaleKeys(id, applyhomeLinks(snapshot.notices, catalog.notices))`를 지운다. 스냅숏이나 카탈로그를 못 읽으면 `[slug]`만 지운다.
  - 두 흐름 모두 끝에 `revalidatePath`에 `/housing/sales`, `/map`, `/calendar`를 더하고, 청약홈 분양이면 `/housing/sales/${id}`도 더한다.
- [ ] **Step 8: `SaveNoticeButton`에 `loginNext` prop 추가.** 로그인 전 링크는 `loginPath(loginNext ?? \`/housing/${slug}\`)`.
- [ ] **Step 9: 확인** — `pnpm exec tsc --noEmit && pnpm lint` → 오류 없음
- [ ] **Step 10: 커밋** — `feat(saved): accept applyhome sale notices as saved notices`

### Task 2: 분양 상세의 저장 버튼

**Files:**

- Modify: `app/housing/sales/[id]/page.tsx`
- Modify: `views/sale-notices/ui/SaleNoticeView.tsx`

**Interfaces:**

- Consumes: `saleSaveKey`, `savedSaleKeys`, `SaveNoticeButton({ slug, saved, signedIn, loginNext })`
- Produces: `SaleNoticeView`의 새 prop `saveControl?: ReactNode` (→ `HousingNoticeHeader`의 `saveControl`)

- [ ] **Step 1: `SaleNoticeView`가 `saveControl`을 받아 `HousingNoticeHeader`에 넘긴다.**
- [ ] **Step 2: `page.tsx`에 `SaleSaveControl` 서버 컴포넌트를 더한다.** 임대 상세(`app/housing/[slug]/page.tsx`의 `NoticeSaveControl`)와 같은 모양이다.
  - `getCurrentAccount()`, 로그인했으면 `getSavedHousingNotices(account.id).catch(() => undefined)`, `getMyhomeCatalog().catch(() => null)`, `getSaleSnapshot()`.
  - 저장 여부: `savedSaleKeys(notice.id, links)` 가운데 하나라도 저장 목록에 있으면 `true`.
  - 저장 목록을 못 읽으면 `<p role="status">관심 공고를 불러오지 못했어요.</p>`.
  - `<SaveNoticeButton slug={saleSaveKey(notice.id)} saved={…} signedIn={…} loginNext={\`/housing/sales/${notice.id}\`} />`
  - `Suspense`로 감싸고 fallback은 임대 상세와 같은 `Skeleton`.
- [ ] **Step 3: 확인** — `pnpm exec tsc --noEmit && pnpm lint`. `pnpm dev`로 분양 상세를 열어 로그인 전(로그인 링크, 로그인 뒤 같은 상세로 복귀)과 로그인 후(저장 → 새로고침해도 저장됨 → 해제)를 본다.
- [ ] **Step 4: 커밋** — `feat(sales): save a sale notice from its detail page`

### Task 3: 지도에서 분양 저장

**Files:**

- Modify: `features/housing-map/lib/toMapNotices.ts`, `features/housing-map/lib/toMapNotices.test.mjs`
- Modify: `features/housing-map/model/types.ts` (`savable` 주석)
- Modify: `views/housing-maps/ui/HousingMapView.tsx`

**Interfaces:**

- Consumes: `savedSaleKeys`, `applyhomeLinks`
- Produces: 분양 `MapNotice`의 `savable: true`와 실제 `saved` 값

- [ ] **Step 1: 실패하는 테스트 추가** (`toMapNotices.test.mjs`, 기존 픽스처 사용)

```js
test('청약홈 분양은 저장할 수 있고 청약홈 키로 저장 여부를 안다', () => {
  const [notice] = toMapNotices({ ...input, savedSlugs: [`applyhome-${sale.id}`] }).filter(
    ({ key }) => key === `applyhome-${sale.id}`,
  );
  assert.equal(notice.savable, true);
  assert.equal(notice.saved, true);
});

test('묶인 카탈로그 slug로 저장한 청약홈 분양도 저장된 것으로 본다', () => {
  // sale.catalogSlugs = ['sale-7'], savedSlugs: ['sale-7'] → saved === true
});

test('청약홈에 없는 카탈로그 분양은 자기 slug로 저장 여부를 안다', () => {
  // savedSlugs: [catalogSale.slug] → savable === true, saved === true
});

test('저장하지 않은 분양은 saved가 false다', () => {});
```

- [ ] **Step 2: 실패 확인** — `node --test features/housing-map/lib/toMapNotices.test.mjs` → 새 테스트 FAIL
- [ ] **Step 3: `toMapNotices`의 분양 가지를 고친다.** `applyhomeLinks`는 함수 안에서 한 번만 계산한다. 청약홈 분양은 `savedSaleKeys(notice.id, links)` 가운데 하나가 `saved`에 있으면 저장, 카탈로그 분양은 `saved.has(notice.slug)`.
- [ ] **Step 4: 통과 확인** — `node --test features/housing-map/lib/*.test.mjs` → PASS
- [ ] **Step 5: `HousingMapView`의 `SaveNoticeButton`에 `loginNext={selected.notice.href}`를 넘긴다.** `types.ts`의 `savable` 주석에서 "지금은 임대만"을 지운다.
- [ ] **Step 6: 확인** — `pnpm exec tsc --noEmit && pnpm lint`. `pnpm dev`로 지도에서 분양 공고를 저장·해제해 본다.
- [ ] **Step 7: 커밋** — `feat(map): save sale notices from the map panel`

### Task 4: 마이페이지의 분양 관심 공고

**Files:**

- Modify: `entities/saved-housing-notices/lib/toSavedNoticeRows.ts`, `toSavedNoticeRows.test.mjs`
- Modify: `entities/saved-housing-notices/model/savedNoticeRow.ts`
- Modify: `app/my-page/(overview)/page.tsx`
- Modify: `views/my-pages/ui/MyPageView.tsx`

**Interfaces:**

- Consumes: `parseSaleSaveKey`, `saleSaveKey`, `applyhomeLinks`, `saleStatus`
- Produces:
  - `toSavedNoticeRows(savedNotices, catalog, details, now, sales)` — 다섯 번째 인자 `sales: SaleSnapshot | null | undefined`(못 읽었으면 `null`이나 `undefined`)
  - `SavedNoticeRow`의 새 필드 `kindLabel: string`(임대·카탈로그 공고는 `공공임대`·`공공분양`, 청약홈 분양은 `민영`·`공공분양`·`신혼희망타운`). `status`는 `SaleStatus`도 가질 수 있다.

- [ ] **Step 1: 실패하는 테스트 추가** (`toSavedNoticeRows.test.mjs`)

```js
const now = Date.parse('2026-12-15T12:00:00+09:00');
const savedSale = {
  notice_slug: 'applyhome-100',
  title: '저장할 때 제목',
  kind: '분양',
  location: '서울 서초구',
};
const sale = {
  id: '100',
  title: '서초 롯데캐슬 아트팰리스',
  kind: '민영',
  location: '서울 서초구 서초동',
  application: { startsOn: '2026-12-14', endsOn: '2026-12-16' },
  url: 'https://www.applyhome.co.kr/x',
  catalogSlugs: ['sale-7'],
};

test('저장한 청약홈 분양은 지금 공고로 한 줄을 만든다', () => {
  const [row] = toSavedNoticeRows([savedSale], catalog, [], now, {
    fetchedAt: '',
    notices: [sale],
  });
  assert.equal(row.notice_slug, 'applyhome-100');
  assert.equal(row.title, '서초 롯데캐슬 아트팰리스');
  assert.equal(row.status, '접수 중');
  assert.equal(row.detailHref, '/housing/sales/100');
  assert.equal(row.kindLabel, '민영');
  assert.equal(row.changed, false);
});

test('스냅숏에 없는 청약홈 분양은 확인 필요로 남는다', () => {
  for (const sales of [{ fetchedAt: '', notices: [] }, null, undefined]) {
    const [row] = toSavedNoticeRows([savedSale], catalog, [], now, sales);
    assert.equal(row.status, '확인 필요');
    assert.equal(row.title, '저장할 때 제목');
    assert.equal(row.detailHref, undefined);
  }
});

test('청약홈 키와 묶인 카탈로그 slug를 둘 다 저장했으면 한 줄이다', () => {
  // savedNotices: [savedSale, { notice_slug: 'sale-7', … }], 카탈로그에 sale-7 있음
  // rows.length === 1, rows[0].notice_slug === 'applyhome-100'
});

test('임대 줄의 kindLabel은 공공임대다', () => {});
```

- [ ] **Step 2: 실패 확인** — `node --test entities/saved-housing-notices/lib/toSavedNoticeRows.test.mjs` → 새 테스트 FAIL
- [ ] **Step 3: `toSavedNoticeRows` 구현.** 묶는 키를 정할 때, 저장 키가 청약홈 키이거나 지금 대표 slug가 `applyhomeLinks`에 있으면 `applyhome-<id>`로 묶는다. 묶음에 청약홈 공고가 있으면 그 공고로 줄을 만든다. `official_url`은 `sale.url`이 비었으면 저장된 값을 쓴다.
- [ ] **Step 4: 통과 확인** — 같은 명령 → 전부 PASS(기존 테스트 포함)
- [ ] **Step 5: `page.tsx`의 `Promise.allSettled`에 `getSaleSnapshot()`을 더해 넘기고, `MyPageView`의 `공공{notice.kind}`를 `{notice.kindLabel}`로 바꾼다.**
- [ ] **Step 6: 확인** — `pnpm exec tsc --noEmit && pnpm lint`. `pnpm dev`로 마이페이지에서 분양 줄의 제목·상태·상세 링크·해제를 본다.
- [ ] **Step 7: 커밋** — `feat(my-page): list saved sale notices`

---

## 2부. 캘린더

### Task 5: 캘린더 공고 모델과 분양 단계

**Files:**

- Create: `features/notice-calendar/model/types.ts`
- Create: `features/notice-calendar/lib/saleStages.ts`, `saleStages.test.mjs`
- Create: `features/notice-calendar/lib/toCalendarNotices.ts`, `toCalendarNotices.test.mjs`

**Interfaces:**

- Consumes: `listSales({ snapshot, catalog, household, now, closedDays: null })`, `toHousingNoticeSummary`, `currentHousingDetail`, `assessHousingNotice`, `isCapitalArea`, `applyhomeLinks`, `savedSaleKeys`, `saleSaveKey`, `koreanToday`
- Produces:

```ts
/** 그날 이름으로 보여줄 일정 한 건. on은 YYYY-MM-DD */
export type CalendarStage = { label: string; on: string };

export type CalendarNotice = {
  /** 임대·카탈로그 분양은 slug, 청약홈 분양은 applyhome-<id> */
  key: string;
  href: string;
  kind: MyhomeKind;
  title: string;
  /** 임대는 카탈로그의 supplyType, 청약홈 분양은 SaleKind. 없으면 null */
  typeLabel: string | null;
  location: string;
  /** '시도|시군구' 또는 '시도' */
  regions: string[];
  opensOn: string | null;
  closesOn: string | null;
  matchesConditions: boolean;
  saved: boolean;
  /** 지도가 이 공고를 보여줄 때만 */
  mapHref: string | null;
  /** 저장한 청약홈 분양만 채운다. 그 밖에는 [] */
  stages: CalendarStage[];
};

export function saleStages(notice: SaleNotice): CalendarStage[];

export function toCalendarNotices(input: {
  catalog: MyhomeCatalogItem[];
  facts: HousingDetailRow[];
  snapshot: SaleSnapshot | null;
  household: HouseholdProfile | null;
  savedSlugs: string[];
  /** 지도 화면에 있는 공고 키 → 지도 주소 */
  mapHrefs: ReadonlyMap<string, string>;
  now: number;
}): CalendarNotice[];
```

- [ ] **Step 1: `model/types.ts` 작성.**
- [ ] **Step 2: `saleStages` 실패 테스트 작성**

```js
const day = (on) => ({ startsOn: on, endsOn: on });
const base = {
  special: day('2026-12-14'),
  firstRank: [
    { area: '해당지역', ...day('2026-12-15') },
    { area: '기타지역', ...day('2026-12-15') },
  ],
  secondRank: [{ area: '해당지역', ...day('2026-12-16') }],
  winnersOn: '2026-12-23',
  contract: { startsOn: '2027-01-04', endsOn: '2027-01-06' },
};

test('하루짜리 단계는 한 일정, 이틀 이상은 시작과 마감', () => {
  assert.deepEqual(saleStages(base), [
    { label: '특별공급', on: '2026-12-14' },
    { label: '1순위', on: '2026-12-15' },
    { label: '2순위', on: '2026-12-16' },
    { label: '당첨자 발표', on: '2026-12-23' },
    { label: '계약 시작', on: '2027-01-04' },
    { label: '계약 마감', on: '2027-01-06' },
  ]);
});

test('거주 지역마다 기간이 다르면 지역을 붙여 따로 올린다', () => {
  const stages = saleStages({
    ...base,
    firstRank: [
      { area: '해당지역', ...day('2026-12-15') },
      { area: '기타경기', ...day('2026-12-16') },
      { area: '기타지역', ...day('2026-12-16') },
    ],
  });
  assert.deepEqual(
    stages.filter(({ label }) => label.startsWith('1순위')),
    [
      { label: '1순위(해당지역)', on: '2026-12-15' },
      { label: '1순위(기타경기·기타지역)', on: '2026-12-16' },
    ],
  );
});

test('없는 단계는 건너뛴다', () => {
  assert.deepEqual(
    saleStages({ special: null, firstRank: [], secondRank: [], winnersOn: null, contract: null }),
    [],
  );
});
```

- [ ] **Step 3: 실패 확인 → `saleStages` 구현 → 통과 확인** — `node --test features/notice-calendar/lib/saleStages.test.mjs`. 결과는 날짜순, 같은 날은 특별공급·1순위·2순위·당첨자 발표·계약 순이다.
- [ ] **Step 4: `toCalendarNotices` 실패 테스트 작성.** 픽스처는 `toMapNotices.test.mjs`의 카탈로그·청약홈 모양을 따른다. `now`는 `2026-12-15T12:00:00+09:00`.

```js
test('수도권 임대는 마감했어도 올리고, 지방·중복·취소 임대는 뺀다', () => {
  // 서울 임대(마감 12-01), 부산 임대, duplicateOf 있는 임대, 취소 임대
  // → keys === ['rent-1']
});
test('임대 날짜는 공고문에서 정리한 기간이 먼저다', () => {
  // facts.application.closesAt '2026-12-20T18:00', 카탈로그 endsOn '2026-12-18' → closesOn === '2026-12-20'
});
test('접수 시작일과 마감일이 둘 다 없으면 뺀다. 하나만 있으면 남긴다', () => {});
test('청약홈 분양은 applyhome 키, 접수 기간, SaleKind를 갖는다', () => {
  // key 'applyhome-100', href '/housing/sales/100', opensOn '2026-12-14', closesOn '2026-12-16', typeLabel '민영'
});
test('청약홈과 묶인 카탈로그 분양은 청약홈 공고로만 나온다', () => {});
test('저장한 청약홈 분양만 단계를 갖는다', () => {
  // savedSlugs ['applyhome-100'] → saved true, stages.length > 0
  // savedSlugs [] → saved false, stages []
  // 저장한 임대 → saved true, stages []
});
test('조건 일치는 지도와 같다', () => {
  // household null → 전부 false
  // 임대: 판정이 부적합이 아니면 true / 분양: 희망·거주 지역 표시가 있으면 true
});
test('지도에 있는 공고만 mapHref를 갖는다', () => {
  // mapHrefs = new Map([['rent-1', '/map?notice=rent-1']]) → rent-1만 값, 나머지 null
});
```

- [ ] **Step 5: 실패 확인 → `toCalendarNotices` 구현 → 통과 확인** — `node --test features/notice-calendar/lib/toCalendarNotices.test.mjs`
  - 임대 포함 기준: `kind === MyhomeKind.RENT`, `isCapitalArea`, `!duplicateOf`, `pdfStatus !== CANCELLED`. 접수 상태는 보지 않는다.
  - 임대 `location`은 `summary.regions`를 `', '`로 잇고(`|`는 공백으로), 분양은 `SaleListItem.location`.
  - 조건 일치와 저장 여부는 `toMapNotices`와 같은 식을 쓴다(Task 3).
- [ ] **Step 6: 커밋** — `feat(calendar): build calendar notices from rentals and sales`

### Task 6: 주소 상태, 필터, 날짜별 묶음

**Files:**

- Create: `features/notice-calendar/lib/calendarSearchParams.ts`, `calendarSearchParams.test.mjs`
- Create: `features/notice-calendar/lib/calendarDays.ts`, `calendarDays.test.mjs`
- Create: `features/notice-calendar/lib/noticeCalendarPath.ts`, `noticeCalendarPath.test.mjs`

**Interfaces:**

- Consumes: `CalendarNotice`, `saleProvinces`(`features/sale-filters/lib/saleSearchParams.ts`)
- Produces:

```ts
export const CALENDAR_PATH = '/calendar';
export const CALENDAR_ON = 'on';

export type CalendarView = {
  month: string; // YYYY-MM
  date: string; // YYYY-MM-DD, 항상 month 안의 날
  kind: MyhomeKind | null;
  region: string | null; // 시·도
  saved: boolean;
  conditions: boolean;
};

/** today는 한국 날짜 YYYY-MM-DD */
export function calendarSearchParams(
  source: { get(key: string): string | null },
  today: string,
): CalendarView;
/** 기본값과 같은 항목은 뺀다 */
export function toCalendarSearch(view: CalendarView, today: string): URLSearchParams;

export function filterCalendarNotices(
  notices: CalendarNotice[],
  view: Pick<CalendarView, 'kind' | 'region' | 'saved' | 'conditions'>,
): CalendarNotice[];

export type CalendarDay = {
  opens: CalendarNotice[];
  closes: CalendarNotice[];
  /** 관심 공고가 그날 갖는 일정 */
  mine: { notice: CalendarNotice; label: string }[];
};
export function calendarDays(notices: CalendarNotice[]): Map<string, CalendarDay>;
/** 일정이 있는 가장 이른 달과 늦은 달. 오늘의 달은 항상 포함한다 */
export function calendarMonthRange(
  notices: CalendarNotice[],
  today: string,
): { from: string; to: string };

/** 그 공고의 날짜로 여는 캘린더 주소. 날짜가 없으면 null */
export function noticeCalendarPath(
  notice: { opensOn: string | null; closesOn: string | null },
  today: string,
): string | null;
```

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// calendarSearchParams.test.mjs — today = '2026-12-15'
test('아무 값도 없으면 이번 달과 오늘', () => {
  assert.deepEqual(calendarSearchParams(params(''), today), {
    month: '2026-12',
    date: '2026-12-15',
    kind: null,
    region: null,
    saved: false,
    conditions: false,
  });
});
test('다른 달에서 date가 없으면 1일', () => {
  assert.equal(calendarSearchParams(params('month=2027-01'), today).date, '2027-01-01');
});
test('잘못된 값은 버린다', () => {
  assert.equal(calendarSearchParams(params('month=2026-13'), today).month, '2026-12');
  assert.equal(
    calendarSearchParams(params('month=2026-02&date=2026-02-31'), today).date,
    '2026-02-01',
  );
  assert.equal(
    calendarSearchParams(params('month=2026-12&date=2027-01-05'), today).date,
    '2026-12-15',
  );
  assert.equal(calendarSearchParams(params('kind=매매&region=화성&saved=yes'), today).kind, null);
});
test('month 없이 date만 오면 그 날짜의 달', () => {
  assert.deepEqual(pick(calendarSearchParams(params('date=2027-01-05'), today)), {
    month: '2027-01',
    date: '2027-01-05',
  });
});
test('기본값은 주소에 쓰지 않는다', () => {
  assert.equal(toCalendarSearch(defaults, today).toString(), '');
  assert.equal(
    toCalendarSearch(
      { ...defaults, month: '2027-01', date: '2027-01-01', saved: true },
      today,
    ).toString(),
    'month=2027-01&saved=on',
  );
});
test('필터: 종류, 시·도, 관심 공고만, 내 조건', () => {
  // region '경기도' → regions가 '경기도' 또는 '경기도|…'로 시작하는 공고만
});

// calendarDays.test.mjs
test('시작일과 마감일에 한 번씩 센다', () => {
  // opensOn 12-14, closesOn 12-16 → days.get('2026-12-14').opens.length === 1, days.get('2026-12-16').closes.length === 1, 12-15는 없음
});
test('같은 날 시작·마감하면 양쪽에 센다', () => {});
test('날짜가 하나만 있으면 그날에만 센다', () => {});
test('관심 공고: 단계가 있으면 단계만, 없으면 접수 시작·접수 마감이 mine에 들어간다', () => {
  // 저장한 청약홈 분양(stages 6개) → 12-14 mine [{ label: '특별공급' }], '접수 시작'은 없음. opens에는 그대로 있음
  // 저장한 임대 → 시작일 mine [{ label: '접수 시작' }], 마감일 mine [{ label: '접수 마감' }]
  // 저장하지 않은 공고 → mine 없음
});
test('달 범위는 일정이 있는 달 전체와 오늘의 달', () => {
  // 일정 2026-10 ~ 2027-01(계약 마감 포함), today 2026-12-15 → { from: '2026-10', to: '2027-01' }
  // 공고가 없으면 { from: '2026-12', to: '2026-12' }
});

// noticeCalendarPath.test.mjs — today = '2026-12-15'
test('접수 중이면 마감일, 접수 전이면 시작일, 마감했으면 마감일', () => {
  assert.equal(
    noticeCalendarPath({ opensOn: '2026-12-10', closesOn: '2026-12-20' }, today),
    '/calendar?date=2026-12-20',
  );
  assert.equal(
    noticeCalendarPath({ opensOn: '2027-01-05', closesOn: '2027-01-09' }, today),
    '/calendar?month=2027-01&date=2027-01-05',
  );
  assert.equal(
    noticeCalendarPath({ opensOn: '2026-11-01', closesOn: '2026-11-10' }, today),
    '/calendar?month=2026-11&date=2026-11-10',
  );
  assert.equal(
    noticeCalendarPath({ opensOn: '2026-12-18', closesOn: null }, today),
    '/calendar?date=2026-12-18',
  );
  assert.equal(noticeCalendarPath({ opensOn: null, closesOn: null }, today), null);
});
```

- [ ] **Step 2: 실패 확인** — `node --test features/notice-calendar/lib/*.test.mjs` → 새 테스트 FAIL
- [ ] **Step 3: 세 파일 구현.** `filterCalendarNotices`는 `calendarSearchParams.ts`에 둔다. `noticeCalendarPath`는 `toCalendarSearch`로 주소를 만든다.
- [ ] **Step 4: 통과 확인** — 같은 명령 → PASS
- [ ] **Step 5: 커밋** — `feat(calendar): add url state, filters and per-day grouping`

### Task 7: `/calendar` 페이지 뼈대와 메뉴

**Files:**

- Create: `app/calendar/page.tsx`
- Create: `views/notice-calendars/ui/NoticeCalendarView.tsx`, `NoticeCalendarLoading.tsx`
- Modify: `app/_lib/seo.ts` (`publicPaths`에 `/calendar`)
- Modify: `widgets/site-navigation/ui/SiteNavigation.tsx`
- Modify: `shared/lib/auth/returnPath.ts`, `returnPath.test.mjs`

**Interfaces:**

- Consumes: `toCalendarNotices`, `toMapNotices`, `mapSearchParams.ts`의 `toMapSearch`·`emptyMapFilters`, `toCurrentSavedSlugs`
- Produces: `NoticeCalendarView` props

```ts
type Props = {
  notices: CalendarNotice[];
  today: string; // 한국 날짜
  fetchedAt: string;
  signedIn: boolean;
  hasConditions: boolean;
  /** 관심 공고를 불러오지 못했는지 */
  savedFailed: boolean;
  /** 청약홈을 불러오지 못해 공급기관 공고만 있는지 */
  applyhomeMissing: boolean;
};
```

- [ ] **Step 1: `returnPath.test.mjs`에 실패하는 테스트 추가**

```js
test('캘린더로 돌아갈 수 있다', () => {
  assert.equal(
    getReturnPath('/calendar?month=2027-01&saved=on'),
    '/calendar?month=2027-01&saved=on',
  );
  assert.equal(getReturnPath('/calendar/x'), '/my-page');
});
```

- [ ] **Step 2: 실패 확인 → `allowedPage`에 `calendar` 추가 → 통과 확인** — `node --test shared/lib/auth/returnPath.test.mjs`
- [ ] **Step 3: `app/calendar/page.tsx` 작성.** `app/map/page.tsx`와 같은 틀이다.
  - `pageMetadata('/calendar', '공고 캘린더', '임대·분양 공고의 접수 시작일과 마감일을 달력에서 확인하세요.')`
  - `Suspense` + `NoticeCalendarLoading`.
  - 읽기: 요청 시각, `getMyhomeCatalog()`, `getHousingDetails().catch(() => [])`, `getHousingLocations().catch(() => [])`, `getSaleSnapshot().catch(() => null)`, `getGeocodedAddresses().catch(() => [])`, `getCurrentAccount()`. 로그인했으면 `getSavedHousingNotices`와 `getHouseholdProfile`을 각각 `.catch(() => undefined)`.
  - 카탈로그가 없으면 `throw new Error('주택 공고 목록이 없어요.')`.
  - `mapHrefs`: `toMapNotices({ …, household: null, savedSlugs: [] })`의 `key`마다 `/map?${toMapSearch(emptyMapFilters, { notice: key, place: 0 })}`.
  - `savedSlugs`: `toCurrentSavedSlugs(catalog.notices, saved ?? [])`.
- [ ] **Step 4: `NoticeCalendarView`와 `NoticeCalendarLoading` 작성.** `hub-page` / `hub-container hub-page-content` / `PageHeading`(제목 `공고 캘린더`, 설명, 오른쪽에 업데이트 날짜 — `SaleNoticesView`와 같은 모양). `applyhomeMissing`이면 `SaleNoticesView`와 같은 안내 문구. 본문 자리에는 이 작업에서 공고 수만 임시로 출력한다(Task 8에서 달력으로 바꾼다).
- [ ] **Step 5: `publicPaths`에 `/calendar`, `SiteNavigation`의 `links`에 `{ href: '/calendar', label: '캘린더' }`를 `주택 지도` 다음에 더한다.** 좁은 화면에서 메뉴가 한 줄에 들어가도록 `linkClass`의 `px-2.5`를 `px-1.5`로 줄이고 `whitespace-nowrap`을 더한다(`sm:` 이상은 그대로).
- [ ] **Step 6: 확인** — `pnpm exec tsc --noEmit && pnpm lint`. `pnpm dev`로 `/calendar`가 열리는지, 390px 폭에서 메뉴 여섯 개(홈·주택 공고·주택 지도·캘린더·지원 혜택·로그인)가 한 줄인지 본다.
- [ ] **Step 7: 커밋** — `feat(calendar): add the calendar route and navigation entry`

### Task 8: 달력 화면

**Files:**

- Modify: `package.json` (`pnpm add react-day-picker`)
- Create: `features/notice-calendar/ui/NoticeCalendar.tsx` (클라이언트. 주소 상태와 조합)
- Create: `features/notice-calendar/ui/CalendarFilters.tsx`
- Create: `features/notice-calendar/ui/CalendarMonth.tsx` (react-day-picker 격자와 칸)
- Create: `features/notice-calendar/ui/CalendarDayPanel.tsx`
- Modify: `views/notice-calendars/ui/NoticeCalendarView.tsx`, `NoticeCalendarLoading.tsx`

**Interfaces:**

- Consumes: Task 6의 모든 함수, `NoticeCalendarView` props, `loginPath`, `housingConditionPath`와 같은 방식의 조건 입력 주소
- Produces: `NoticeCalendar(props: 위 Props에서 fetchedAt·applyhomeMissing을 뺀 것)`

화면 기준은 시안이다: `.oil-ui/calendar/explore/a-month.html`(데스크톱·모바일), `?state=guest`(로그인 전), 스크린샷 `.oil-ui/calendar/shots/a.png`, `shots/a-member/page-full.png`, `shots/a-states/guest-1440x900.png`. 시안과 달리 `유형` 필터는 만들지 않는다.

- [ ] **Step 1: `pnpm add react-day-picker`.** 설치된 버전의 문서에서 월 하나 표시, 달 이동 제어(`month`·`onMonthChange`·이동 범위), 날짜 선택, 한국어 로케일, day 버튼 교체 방법을 확인한다. 로케일을 `react-day-picker`에서 가져올 수 없으면 `date-fns`를 직접 의존성으로 더한다.
- [ ] **Step 2: `NoticeCalendar` 작성.** `useSearchParams` → `calendarSearchParams(…, today)`, 바꿀 때는 `router.replace(\`${CALENDAR_PATH}?${toCalendarSearch(next, today)}\`, { scroll: false })`(`SaleNoticeList`의 `replaceView`와 같은 방식). `filterCalendarNotices`→`calendarDays`. 달 이동 범위는 필터 전 전체 공고의 `calendarMonthRange`.
- [ ] **Step 3: `CalendarFilters` 작성.**
  - 종류: 전체·임대·분양 세 버튼(`aria-pressed`).
  - 지역: `Select appearance="filter"`, 첫 항목 `지역`, 나머지 `saleProvinces`.
  - `관심 공고만`, `내 조건에 맞는 공고만`: `SaleNoticeList`의 `신혼 물량 있는 공고만`과 같은 토글 모양.
  - 로그인 전이면 두 토글은 `loginPath(\`${CALENDAR_PATH}?${그 필터를 켠 주소}\`)`로 가는 링크다. 로그인했지만 조건이 없으면 `내 조건에 맞는 공고만`은 `/my-page/conditions`로 가는 링크다.
  - 종류·지역·두 토글 중 하나라도 켜져 있으면 `FilterResetButton`. 초기화해도 `month`와 `date`는 남긴다.
- [ ] **Step 4: `CalendarMonth` 작성.**
  - 머리: `2026년 12월`, 이전 달·다음 달(범위 끝에서는 `disabled`), `오늘`(이번 달과 오늘 날짜로 이동).
  - 칸(데스크톱): 날짜, 관심 공고 일정 최대 2개(`단계 이름` 굵게 + 공고 이름, 한 줄 말줄임), 넘치면 `+N`, 맨 아래 `시작 N · 마감 N`(0인 쪽은 생략).
  - 칸(640px 미만): 날짜와 `시작+마감` 합계, 관심 공고 일정이 있으면 별 아이콘.
  - 오늘은 `bg-hub-accent` 원, 선택한 날은 `bg-hub-filter-blue-surface`. 다른 달의 날짜와 건수는 `#6b7684`보다 옅지 않게 한다(작은 글씨 대비 4.5:1).
  - 칸의 접근성 이름: `12월 15일 화요일, 접수 시작 5건, 접수 마감 6건, 관심 공고 일정 2건`.
  - `saved` 로그인 전이거나 `savedFailed`면 범례의 `내 관심 공고 일정`을 숨긴다.
- [ ] **Step 5: `CalendarDayPanel` 작성.**
  - 머리: `12월 15일 화요일`, 오늘이면 `오늘` 배지, `접수 마감 N건 · 접수 시작 N건`.
  - 구역 순서: `내 관심 공고`(`mine`), `그 밖의 접수 마감`(로그인 전에는 `접수 마감`), `접수 시작`. 뒤 두 구역에서는 `mine`에 나온 공고를 뺀다. 빈 구역은 그리지 않는다.
  - 한 줄: 제목 링크(`notice.href`), `종류 · typeLabel · location · 12.10~12.15`(없는 값은 생략), `mapHref`가 있으면 `지도에서 보기` 아이콘 링크(44px 터치 영역). 관심 공고 줄은 제목 위에 단계 이름.
  - 로그인 전: 관심 공고 자리에 `로그인하면 관심 공고의 특별공급·순위별 접수·발표·계약 일정이 달력에 따로 보여요.`와 `로그인` 링크(지금 주소로 복귀).
  - `savedFailed`: 같은 자리에 `<p role="status">관심 공고를 불러오지 못했어요.</p>`.
  - 그날 공고가 없으면 `이 날은 접수를 시작하거나 마감하는 공고가 없어요.`. 필터 때문에 달 전체가 비면 `조건에 맞는 공고가 없어요.`와 `필터 초기화` 버튼.
- [ ] **Step 6: `NoticeCalendarView`에 `NoticeCalendar`를 넣고 `NoticeCalendarLoading`을 달력 모양 스켈레톤으로 바꾼다.** 배치는 `lg` 이상에서 `grid-cols-[minmax(0,1fr)_21.5rem] gap-10`, 그 아래는 한 열.
- [ ] **Step 7: 확인**
  - `pnpm exec tsc --noEmit && pnpm lint && pnpm format:check`
  - `pnpm dev`로 `/calendar`를 1440px와 390px에서 스크린샷을 찍어 시안 스크린샷과 나란히 본다.
  - 확인할 동작: 날짜 클릭 → 주소의 `date`와 목록이 바뀜, 달 이동 → `month`가 바뀌고 범위 끝에서 버튼이 꺼짐, 새로고침해도 같은 화면, 방향키로 날짜 이동, 필터 네 가지와 초기화, 로그인 전 토글이 로그인으로 가고 돌아오면 켜져 있음, 저장한 분양의 단계가 칸과 목록에 이름으로 보임.
- [ ] **Step 8: 커밋** — `feat(calendar): month grid with per-day notices and filters`

### Task 9: 상세와 지도에서 캘린더로

**Files:**

- Create: `features/notice-calendar/ui/NoticeCalendarLink.tsx`
- Modify: `widgets/housing-notice-headers/ui/HousingNoticeHeader.tsx`
- Modify: `views/sale-notices/ui/SaleNoticeView.tsx`, `app/housing/sales/[id]/page.tsx`
- Modify: `app/housing/[slug]/page.tsx`와 그 view(헤더에 `mapLink`를 넘기는 곳)
- Modify: `features/housing-map/ui/MapNoticePanel.tsx`, `views/housing-maps/ui/HousingMapView.tsx`

**Interfaces:**

- Consumes: `noticeCalendarPath(notice, today)`
- Produces:
  - `NoticeCalendarLink({ href }: { href: string })` — `NoticeMapLink`와 같은 모양, 아이콘 `CalendarDays`, 글자 `캘린더에서 보기`
  - `HousingNoticeHeader`의 새 prop `calendarLink?: ReactNode`(`mapLink` 바로 뒤에 그린다)
  - `MapNoticePanel`의 새 prop `calendarLink?: ReactNode`

- [ ] **Step 1: `NoticeCalendarLink` 작성, `HousingNoticeHeader`에 `calendarLink` 추가.**
- [ ] **Step 2: 분양 상세.** `noticeCalendarPath({ opensOn: notice.application.startsOn, closesOn: notice.application.endsOn }, koreanToday(now))`.
- [ ] **Step 3: 임대 상세.** 날짜는 `housingApplicationDates(notice, facts)`의 앞 10자. 달력에 올리지 않는 공고(수도권 밖 임대, 중복, 취소)에는 링크를 두지 않는다. 카탈로그 분양 상세(`/housing/sale-…`)도 같은 방식으로 링크를 둔다.
- [ ] **Step 4: 지도 패널.** `HousingMapView`가 `noticeCalendarPath(selected.notice, today)`로 주소를 만들어 `calendarLink`로 넘긴다. 패널에서는 공고 상세 링크 옆에 둔다.
- [ ] **Step 5: 확인** — `pnpm exec tsc --noEmit && pnpm lint`. `pnpm dev`로 임대 상세·분양 상세·지도 패널에서 눌러 그 공고의 날짜가 선택된 캘린더가 열리고, 그날 목록에 그 공고가 있는지 본다. 캘린더 목록의 제목과 지도 아이콘으로 다시 돌아가는 것도 본다.
- [ ] **Step 6: 커밋** — `feat(calendar): link notice details and the map to the calendar`

### Task 10: 문서와 마무리 확인

**Files:**

- Modify: `docs/architecture.md`

- [ ] **Step 1: `docs/architecture.md` 갱신.** 도메인 표에 `notice-calendar`(features·views, 라우트 `/calendar`)를 더하고 `saved-housing-notices`의 라우트에 `/housing/sales/[id]`, `/calendar`를 더한다. Important Paths에 `features/notice-calendar/`(`lib/toCalendarNotices.ts`, `lib/calendarSearchParams.ts`)와 `entities/sale-notices/lib/saleSaveKey.ts`를 더한다.
- [ ] **Step 2: 전체 확인**
  - `node --test "entities/**/*.test.mjs" "features/**/*.test.mjs" "shared/**/*.test.mjs"` → 전부 PASS
  - `pnpm exec tsc --noEmit && pnpm lint && pnpm format:check && pnpm build` → 오류 없음
- [ ] **Step 3: 운영 반영 순서를 PR 설명에 적는다.** 마이그레이션 `20261215000300`을 먼저 적용한 뒤 배포한다. 순서가 바뀌면 분양 저장이 제약 조건에 걸려 실패한다.
- [ ] **Step 4: 커밋** — `docs: describe the notice calendar and saved sale notices`
