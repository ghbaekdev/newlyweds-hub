# 주택 공고 지도 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 임대·분양 공고를 카카오 지도 위에서 찾고, 공고 상세에서 그 공고의 주택 위치를 지도로 여는 `/housing/map`과 상세 미리보기를 만든다.

**Architecture:** Muse 규격에 주소별 주택형(`locations`)을 추가하고 규격 버전으로 재추출한다. 좌표·가까운 역은 주소 문자열을 키로 하는 `geocoded_addresses` 사전에 게시 직후와 매일 동기화에서 한 번씩 구해 둔다. 지도 페이지는 서버에서 임대 상세·분양 스냅샷·주소 사전을 합쳐 `MapNotice[]`로 내려주고, 필터·범위·선택은 클라이언트에서 처리한다. 카카오 SDK는 `shared`의 로더와 지도 컴포넌트 하나에 가둔다.

**Tech Stack:** Next.js 16.4(App Router, `"use cache"`), React 19.3(React Compiler), Tailwind 4, radix-ui, motion 14, Supabase Postgres, 카카오맵 JavaScript SDK·카카오 로컬 REST API, 브이월드 지오코더(선택), `node --test`. 새 npm 의존성 없음.

**Spec:** `docs/superpowers/specs/2026-12-13-housing-map-design.md` (구현 전에 반드시 함께 읽는다)

## Global Constraints

- FSD 의존성 `app → views → widgets → features → entities → shared`, 역방향 금지. Props는 `type`, 컴포넌트는 `export default function`, enum 대신 `const` 객체 + `as const`, 값 비교는 상수로.
- `useMemo`·`useCallback` 금지. React Query·axios·nuqs·Zustand 도입 금지. 새 npm 의존성 금지.
- `entities/*/api/*`는 `import 'server-only'`, 파일당 함수 1개. `entities/*/lib`·`model`은 서버 전용 import 금지(스크립트와 클라이언트가 같이 쓴다). 상대 import는 기존 lib처럼 `.ts` 확장자를 붙인다.
- 좌표와 역 거리 말고는 모두 공고문(또는 청약홈) 값이어야 한다. 위치를 모르면 핀을 찍지 않는다. 동·읍·면 중심 좌표는 핀이 아니다.
- 카카오 조회 실패가 Muse 결과 게시(`published` 응답)를 막으면 안 된다.
- 지도가 없어도 왼쪽 목록·패널로 같은 정보를 모두 볼 수 있어야 한다.
- `GEOCODE_MAX_ATTEMPTS = 5`, 역 검색 반경 `2000`m, `HOUSING_DETAIL_SCHEMA = 2`, 주소 300곳 초과 시 `units: []`.
- 누를 수 있는 것은 44px 이상, 지도 이동 애니메이션은 `prefers-reduced-motion`을 따른다.
- **UI가 있는 태스크(7·8·9)는 시작할 때 `oil-ui` 스킬을 Skill 도구로 불러 그 절차를 따른다(사용자 지시).** 시각 기준은 목업 `.superpowers/brainstorm/10084-1797132063/content/map-detail-v2.html`과 `app/globals.css`의 `hub-*` 토큰이다.
- 전체 테스트: `node --test "{entities,features,shared,widgets,scripts}/**/*.test.mjs"`. 마지막에 `pnpm lint`, `pnpm format:check`, `pnpm build`.
- 커밋 전 작업 트리에 이 계획과 무관한 변경(스켈레톤 작업)이 있으면 그 파일은 스테이징하지 않는다. 각 커밋은 해당 태스크 파일만 `git add`한다.

## Review Focus

1. **좌표를 하나도 못 구한 공고**: 지도 목록에서 빠지고 상세 미리보기도 통째로 숨는다. 일부만 못 구했으면 공고는 나오고 그 주소만 `position: null`이다. → Task 5 테스트 `toMapNotices drops notices with no positioned place`.
2. **지번 없는 분양 주소(쉼표로 여러 동, "일원", 지구·블록)**: 주소 검색이 `REGION`(동 단위)만 돌려주면 정확한 위치가 아니다. 키워드 결과가 시군구 밖이면 버린다. → Task 3 테스트 `region-only match is not a pin`, `keyword result outside sigungu is ignored`.
3. **배포 중 옛 규격으로 제출한 Muse 결과**: `locations`가 없으면 422로 반려하고, 그 반려는 새 규격의 반려 횟수로만 센다. 옛 규격에서 쓴 반려는 새 규격 시도를 줄이지 않는다. → Task 1·2 테스트.
4. **주소에 없는 공고 key·닫힌 공고 key(`?notice=…`)**: 오류 없이 탐색 상태로 연다. 없는 `place` 순번은 0번 주소로. → Task 6 테스트 `selection falls back for unknown notice and place`.
5. **카카오 키 없음·SDK 로드 실패**: 지도 자리에 안내와 다시 시도 버튼, 목록은 범위 제한 없이 필터 결과 전부. → Task 6 테스트 `bounds null means no bounds filter`, Task 7 확인 단계.

---

### Task 1: Muse 규격 `locations`와 검사

**Files:**
- Modify: `entities/housing-notices/model/housingDetail.ts`
- Modify: `entities/housing-notices/lib/checkHousingDetail.ts`
- Modify: `entities/housing-notices/data/muse-task.md`
- Test: `entities/housing-notices/lib/checkHousingDetail.test.mjs`

**Interfaces:**
- Produces:
  - `HOUSING_DETAIL_SCHEMA = 2` (export const)
  - `type HousingLocationUnit = { supplyType: string; houseType: string; exclusiveAreaM2: number | null; count: number | null; depositKrw: number | null; monthlyRentKrw: number | null; salePriceKrw: number | null }`
  - `type HousingLocation = { name: string; address: string; units: HousingLocationUnit[]; source: HousingSource }`
  - `HousingDetail.locations: HousingLocation[]`
  - `HOUSING_LOCATION_UNIT_LIMIT = 300` (주소가 이 수를 넘으면 `units`는 비워도 된다)

- [ ] **Step 1: 실패하는 테스트를 쓴다** (기존 테스트 파일의 정상 결과 픽스처에 `locations`를 넣고 아래를 추가)

```js
test('locations must be an array', () => {
  const { errors } = checkHousingDetail({ ...valid, locations: undefined }, notice);
  assert.ok(errors.some((e) => e.startsWith('locations')));
});
test('location needs name and an address that starts with a sido', () => {
  const bad = { ...valid, locations: [{ ...location, address: '방배동 1955' }] };
  assert.ok(checkHousingDetail(bad, notice).errors.some((e) => e.includes('locations[0].address')));
  const noName = { ...valid, locations: [{ ...location, name: ' ' }] };
  assert.ok(checkHousingDetail(noName, notice).errors.some((e) => e.includes('locations[0].name')));
});
test('unit numbers are range checked', () => {
  const unit = { ...location.units[0], exclusiveAreaM2: 0 };
  const result = checkHousingDetail({ ...valid, locations: [{ ...location, units: [unit] }] }, notice);
  assert.ok(result.errors.some((e) => e.includes('exclusiveAreaM2')));
});
test('rental location cannot carry a sale price', () => {
  const unit = { ...location.units[0], salePriceKrw: 300000000 };
  const result = checkHousingDetail({ ...valid, locations: [{ ...location, units: [unit] }] }, notice);
  assert.ok(result.errors.some((e) => e.includes('salePriceKrw')));
});
test('warns on unit total, unknown region and duplicate address', () => {
  const other = { ...location, address: '경기도 구리시 인창동 1' };
  const { errors, warnings } = checkHousingDetail(
    { ...valid, facts: { ...valid.facts, recruitUnits: 99 }, locations: [location, location, other] },
    notice,
  );
  assert.deepEqual(errors, []);
  assert.ok(warnings.some((w) => w.includes('recruitUnits')));
  assert.ok(warnings.some((w) => w.includes('regions')));
  assert.ok(warnings.some((w) => w.includes('중복')));
});
test('empty locations are allowed', () => {
  assert.deepEqual(checkHousingDetail({ ...valid, locations: [] }, notice).errors, []);
});
```

픽스처 `location`: `{ name: '브릭스 방배', address: '서울특별시 서초구 방배동 1955', units: [{ supplyType: '청년 특별공급', houseType: '20A', exclusiveAreaM2: 20.17, count: 9, depositKrw: 50000000, monthlyRentKrw: 250000, salePriceKrw: null }], source: { documentHash: <픽스처 문서 해시>, page: 4 } }`, `valid.facts.regions`에 `{ sido: '서울특별시', sigungu: '서초구' }`가 있게 한다.

- [ ] **Step 2: 실패를 확인한다** — `node --test entities/housing-notices/lib/checkHousingDetail.test.mjs` → 새 테스트 FAIL.

- [ ] **Step 3: 타입을 추가하고 `checkHousingDetail`에 `locations` 검사를 넣는다.**
  - 오류: 배열 아님 / `name`·`address` 빈 문자열 / `address`가 `data/regions.json`의 시도 키(또는 그 앞 두 글자 줄임 없이 정식 이름)로 시작하지 않음 / 금액 `isWon` 위반 / 면적 0 초과 500 이하 위반 / `count` `isCount(…, 100_000)` 위반 / `source`는 기존 `checkSource` / `facts.tenure !== HousingTenure.SALE`인데 `salePriceKrw !== null`.
  - 경고: `count` 합(모두 null이면 건너뜀) ≠ `facts.recruitUnits` / 주소 앞부분의 시도·시군구가 `facts.regions`에 없음 / 같은 `address` 두 번.
  - 오류 위치 문자열은 기존 형식대로 `locations[0].address` 처럼 쓴다.

- [ ] **Step 4: `muse-task.md`를 고친다.** 결과 규격 예시에 `"locations"`를 넣고 `### 주택 위치 locations` 절을 추가한다. 내용은 스펙 1-1의 규칙 다섯 줄을 그대로 옮긴다(주소 모두·같은 주소 한 건 / 시도부터, 확인 안 되면 넣지 않고 `unresolved` / 원 단위, 기본 임대조건, 소득 구간은 줄을 나누고 `supplyType`에 함께 / 위치 미정 유형은 `[]` / 300곳 초과면 `units: []`와 `unresolved` 한 줄).

- [ ] **Step 5: 통과를 확인한다** — 같은 명령 → PASS. 전체 테스트도 PASS.

- [ ] **Step 6: 커밋** — `feat(housing): add per-address units to the notice detail format`

---

### Task 2: 규격 버전과 재추출 대기열

**Files:**
- Create: `supabase/migrations/20261214000000_housing_detail_schema_version.sql`
- Modify: `entities/housing-notices/lib/selectHousingQueue.ts`
- Modify: `entities/housing-notices/api/publishHousingDetail.ts`, `recordHousingSubmission.ts`, `getHousingDetails.ts`, `getHousingSubmissions.ts`
- Modify: `app/api/housing/muse/results/route.ts`, `app/api/housing/muse/queue/route.ts`(한도 사용처)
- Test: `entities/housing-notices/lib/selectHousingQueue.test.mjs`, `supabase/tests/housing_notice_details.test.sql`

**Interfaces:**
- Consumes: `HOUSING_DETAIL_SCHEMA` (Task 1)
- Produces:
  - `type DocumentRow = { notice_slug: string; document_version: string; schema_version?: number }` — 없으면 1로 본다(마이그레이션 전 호환).
  - `HousingDetailRow`에 `schema_version?: number`
  - `housingDailyLimit(env?: string | undefined): number` — `HOUSING_DAILY_LIMIT` 환경 변수가 양의 정수면 그 값, 아니면 10.

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```js
test('detail with an old schema goes back to the queue', () => {
  const details = [{ notice_slug: a.slug, document_version: version(a), schema_version: 1 }];
  assert.deepEqual(pendingHousingNotices({ notices: [a], details, rejections: [], now }).map((n) => n.slug), [a.slug]);
});
test('missing schema_version counts as 1', () => {
  const details = [{ notice_slug: a.slug, document_version: version(a) }];
  assert.equal(pendingHousingNotices({ notices: [a], details, rejections: [], now }).length, 1);
});
test('current schema detail is published', () => {
  const details = [{ notice_slug: a.slug, document_version: version(a), schema_version: 2 }];
  assert.equal(submissionOutcome({ notices: [a], details, rejections: [], now }, a.slug, version(a)), 'published');
});
test('rejections are counted per schema version', () => {
  const old = Array(3).fill({ notice_slug: a.slug, document_version: version(a), schema_version: 1 });
  assert.equal(countRejections(a, old), 0);
  const current = Array(3).fill({ notice_slug: a.slug, document_version: version(a), schema_version: 2 });
  assert.equal(countRejections(a, current), 3);
});
test('notices without a detail come before old-schema re-extraction', () => {
  // a: 옛 규격 상세, 마감 빠름 / b: 상세 없음, 마감 늦음
  const details = [{ notice_slug: a.slug, document_version: version(a), schema_version: 1 }];
  const queue = selectHousingQueue({ notices: [a, b], details, rejections: [], now, publishedToday: 0 });
  assert.deepEqual(queue.map((n) => n.slug), [b.slug, a.slug]);
});
test('daily limit can be overridden', () => {
  assert.equal(housingDailyLimit(undefined), 10);
  assert.equal(housingDailyLimit('40'), 40);
  assert.equal(housingDailyLimit('-1'), 10);
  assert.equal(housingDailyLimit('abc'), 10);
});
```

(`a`, `b`, `version`, `now`는 기존 테스트 파일의 픽스처 방식으로 만든다. 둘 다 수도권 임대.)

- [ ] **Step 2: 실패를 확인한다** — `node --test entities/housing-notices/lib/selectHousingQueue.test.mjs` → FAIL.

- [ ] **Step 3: `selectHousingQueue.ts`를 고친다.**
  - `findCurrent`는 `currentHousingDetail` 결과 중 `(row.schema_version ?? 1) === HOUSING_DETAIL_SCHEMA`인 것만 돌려준다. `currentHousingDetail` 자체(화면용)는 바꾸지 않는다.
  - `countRejections`는 `(row.schema_version ?? 1) === HOUSING_DETAIL_SCHEMA`인 반려만 센다.
  - 정렬 키 맨 앞에 "현재 원문의 상세가 아예 없음(=`currentHousingDetail`이 undefined)"을 먼저 두고, 그 다음 기존 수도권 우선·마감 순.
  - `HOUSING_DAILY_LIMIT` 상수 사용처를 `housingDailyLimit(process.env.HOUSING_DAILY_LIMIT)`로 바꾼다(lib 함수는 문자열 인자만 받고 `process`를 읽지 않는다. 읽는 곳은 route).

- [ ] **Step 4: 마이그레이션을 쓴다.**

```sql
alter table public.housing_notice_details add column schema_version int not null default 1;
alter table public.housing_detail_submissions add column schema_version int not null default 1;
```

`supabase/tests/housing_notice_details.test.sql`에 두 열이 있고 기본값이 1인지 확인하는 pgTAP 단언(`has_column`, `col_default_is`)을 기존 형식대로 추가한다.

- [ ] **Step 5: API를 고친다.** `publishHousingDetail`·`recordHousingSubmission`은 `schema_version: HOUSING_DETAIL_SCHEMA`를 함께 쓴다. `getHousingDetails`·`getHousingSubmissions`의 select에 `schema_version`을 추가한다. 열이 아직 없는 DB(`42703` undefined_column)면 열 없이 한 번 더 읽어 이전처럼 동작하게 한다.

- [ ] **Step 6: 통과를 확인한다** — 전체 테스트 PASS. Supabase 로컬이 있으면 `pnpm supabase test db` PASS(없으면 건너뛰고 보고에 적는다).

- [ ] **Step 7: 커밋** — `feat(housing): re-extract published details for the new format`

---

### Task 3: 주소 정규화·조회용 주소·지오코딩 (순수 함수)

**Files:**
- Create: `entities/geocoded-addresses/model/types.ts`
- Create: `entities/geocoded-addresses/lib/normalizeAddress.ts`, `addressQuery.ts`, `geocodeAddress.ts`
- Test: `entities/geocoded-addresses/lib/addressQuery.test.mjs`, `geocodeAddress.test.mjs`

**Interfaces:**
- Produces:
  - `GeocodeStatus = { FOUND: 'found', NOT_FOUND: 'not_found' } as const`
  - `GeocodePrecision = { EXACT: 'exact', APPROXIMATE: 'approximate' } as const`
  - `GEOCODE_MAX_ATTEMPTS = 5`, `STATION_RADIUS_M = 2000`
  - `type GeocodeResult = { status: GeocodeStatus; precision: GeocodePrecision | null; lat: number | null; lng: number | null; stationName: string | null; stationDistanceM: number | null }`
  - `type GeocodedAddress = GeocodeResult & { address: string; attempts: number; updatedAt: string }`
  - `normalizeAddress(address: string): string` — trim, 연속 공백 하나로.
  - `addressQuery(address: string): { query: string; exact: boolean; keywords: string[]; sido: string; sigungu: string | null }` — `exact`는 조회용 주소에 지번·도로명 번호가 남았는지.
  - `geocodeAddress(input: { address: string; name?: string }, deps: { kakaoKey: string; vworldKey?: string; fetch?: typeof fetch }): Promise<GeocodeResult>`

- [ ] **Step 1: `addressQuery` 실패 테스트를 쓴다** (실제 청약홈 주소)

```js
const cases = [
  ['부산광역시 부산진구 양정동 320-1번지 일원(양정1가로구역가로주택정비사업)',
    { query: '부산광역시 부산진구 양정동 320-1', exact: true, keywords: ['양정1가로구역가로주택정비사업'], sido: '부산광역시', sigungu: '부산진구' }],
  ['전남광주통합특별시 북구 용두동 296-1 번지 일원',
    { query: '전남광주통합특별시 북구 용두동 296-1', exact: true, keywords: [], sido: '전남광주통합특별시', sigungu: '북구' }],
  ['서울특별시 서초구 서초동 1448번지',
    { query: '서울특별시 서초구 서초동 1448', exact: true, keywords: [], sido: '서울특별시', sigungu: '서초구' }],
  ['경기도 시흥시 거모동, 군자동 일원 시흥거모 공공주택지구내 A-10블록',
    { query: '경기도 시흥시 거모동', exact: false, keywords: ['시흥거모 공공주택지구 A-10블록', '시흥거모 공공주택지구'], sido: '경기도', sigungu: '시흥시' }],
  ['경기도 의정부시 고산동 536번지 일원 의정부법조타운 공공주택지구 내 S3블록',
    { query: '경기도 의정부시 고산동 536', exact: true, keywords: ['의정부법조타운 공공주택지구 S3블록', '의정부법조타운 공공주택지구'], sido: '경기도', sigungu: '의정부시' }],
  ['경기도 용인시 처인구 원삼면 용인반도체클러스터 일반산업단지 D2BL',
    { query: '경기도 용인시 처인구 원삼면', exact: false, keywords: ['용인반도체클러스터 일반산업단지 D2BL', '용인반도체클러스터 일반산업단지'], sido: '경기도', sigungu: '용인시 처인구' }],
];
for (const [address, expected] of cases)
  test(`addressQuery ${address}`, () => assert.deepEqual(addressQuery(address), expected));
test('road address keeps its building number', () => {
  assert.equal(addressQuery('서울특별시 서초구 방배로 123').query, '서울특별시 서초구 방배로 123');
  assert.equal(addressQuery('서울특별시 서초구 방배로 123').exact, true);
});
```

시군구는 `data/regions.json`의 시도별 목록으로 판별한다(`용인시 처인구`처럼 구가 붙으면 둘 다). 지구·블록 키워드는 "지구/단지 이름 + 블록"과 "지구/단지 이름" 두 개, "내"·"내 " 는 뗀다. 괄호 안 글자는 키워드로 옮긴다.

- [ ] **Step 2: `geocodeAddress` 실패 테스트를 쓴다.** `fetch`를 URL별로 응답하는 가짜로 주입한다(카카오 `https://dapi.kakao.com/v2/local/search/address.json`, `…/search/keyword.json`, `…/search/category.json`, 브이월드 `https://api.vworld.kr/req/address`).

```js
test('exact lot match with nearest station', async () => {
  // address.json → documents[0].address_type 'REGION_ADDR', x '126.97399', y '37.48972'
  // category.json(SW8, radius 2000, sort distance) → [{ place_name: '총신대입구(이수)역 4호선', distance: '310' }]
  assert.deepEqual(await geocodeAddress({ address: '서울특별시 서초구 방배동 1955' }, deps), {
    status: 'found', precision: 'exact', lat: 37.48972, lng: 126.97399,
    stationName: '총신대입구(이수)역 4호선', stationDistanceM: 310,
  });
});
test('region-only match is not a pin', async () => {
  // address.json → address_type 'REGION' 만, keyword.json → []
  const result = await geocodeAddress({ address: '경기도 시흥시 거모동, 군자동 일원' }, deps);
  assert.equal(result.status, 'not_found');
  assert.equal(result.lat, null);
});
test('district keyword inside the sigungu is approximate without a station', async () => {
  // keyword.json('시흥거모 공공주택지구 A-10블록') → [{ x, y, address_name: '경기 시흥시 거모동 1234' }]
  const result = await geocodeAddress({ address: '경기도 시흥시 거모동, 군자동 일원 시흥거모 공공주택지구내 A-10블록' }, deps);
  assert.equal(result.precision, 'approximate');
  assert.equal(result.stationName, null);
});
test('keyword result outside sigungu is ignored', async () => {
  // keyword.json → [{ address_name: '경기 안산시 단원구 …' }]
  assert.equal((await geocodeAddress({ address: '경기도 시흥시 거모동 일원 시흥거모 공공주택지구' }, deps)).status, 'not_found');
});
test('complex name is the last keyword', async () => {
  // address·지구 키워드 실패, keyword.json('래미안 원페를라') → 서초구 안 결과
  const result = await geocodeAddress({ address: '서울특별시 서초구 방배동 일원', name: '래미안 원페를라' }, deps);
  assert.equal(result.precision, 'approximate');
});
test('vworld is tried only when kakao fails and a key exists', async () => {
  // kakao address.json → [], vworld getcoord PARCEL → status OK, point { x, y }
  assert.equal((await geocodeAddress({ address: '서울특별시 서초구 방배동 1955' }, { ...deps, vworldKey: 'k' })).precision, 'exact');
  assert.equal((await geocodeAddress({ address: '서울특별시 서초구 방배동 1955' }, deps)).status, 'not_found');
});
test('http error throws so the caller can retry later', async () => {
  await assert.rejects(geocodeAddress({ address: '서울특별시 서초구 방배동 1955' }, failingDeps));
});
```

- [ ] **Step 3: 실패를 확인한다** — `node --test "entities/geocoded-addresses/**/*.test.mjs"` → FAIL.

- [ ] **Step 4: 세 함수를 구현한다.** 순서는 스펙 1-4 그대로: 조회용 주소로 카카오 주소 검색 → `address_type`이 `REGION_ADDR`·`ROAD_ADDR`이고 `addressQuery().exact`이면 `exact` → 아니면 브이월드(키 있을 때, `exact` 주소만, `type=PARCEL` 후 `ROAD`) → 아니면 지구 키워드·`name` 순으로 키워드 검색, `address_name`이 `sigungu`(시도 약칭 무시)를 포함하는 첫 결과면 `approximate` → 모두 실패면 `not_found`. 역은 `exact`일 때만 조회. 카카오 헤더 `Authorization: KakaoAK ${kakaoKey}`. HTTP 오류·429는 throw.

- [ ] **Step 5: 통과를 확인한다** — 같은 명령 PASS.

- [ ] **Step 6: 커밋** — `feat(geocode): turn notice addresses into map positions`

---

### Task 4: 주소 사전 저장과 두 군데 조회 경로

**Files:**
- Create: `supabase/migrations/20261214000100_geocoded_addresses.sql`, `supabase/tests/geocoded_addresses.test.sql`
- Create: `entities/geocoded-addresses/model/cacheTags.ts`
- Create: `entities/geocoded-addresses/lib/geocodeAddresses.ts` (+ `.test.mjs`)
- Create: `entities/geocoded-addresses/api/getGeocodedAddresses.ts`, `findGeocodedAddresses.ts`, `saveGeocodedAddresses.ts`
- Create: `entities/housing-notices/api/getHousingLocations.ts`
- Create: `scripts/geocode/sync.mjs`
- Modify: `app/api/housing/muse/results/route.ts`, `app/api/revalidate/route.ts`, `.github/workflows/myhome-sync.yml`, `.env.example`, `docs/commands.md`

**Interfaces:**
- Consumes: Task 3 전부, `HousingLocation` (Task 1), `currentHousingDetail`, `HOUSING_DETAIL_SCHEMA`
- Produces:
  - `GEOCODED_ADDRESSES_CACHE_TAG = 'geocoded-addresses'`
  - `geocodeAddresses(input: { targets: { address: string; name?: string }[]; known: GeocodedAddress[]; geocode: (t: { address: string; name?: string }) => Promise<GeocodeResult>; now: number; limit?: number }): Promise<{ rows: GeocodedAddress[]; failed: string[] }>` — 정규화·중복 제거 후, 사전에 없거나 `not_found`이면서 `attempts < GEOCODE_MAX_ATTEMPTS`인 주소만 조회. `attempts`는 이전 값 + 1. 조회가 throw하면 그 주소는 `failed`에 넣고 행을 만들지 않는다(다음에 다시).
  - `getGeocodedAddresses(): Promise<GeocodedAddress[]>` — `"use cache"`, `cacheLife('hours')`, `cacheTag(GEOCODED_ADDRESSES_CACHE_TAG)`, `status = 'found'`만.
  - `findGeocodedAddresses(addresses: string[]): Promise<GeocodedAddress[]>` — admin, 캐시 없음.
  - `saveGeocodedAddresses(rows: GeocodedAddress[]): Promise<void>` — admin upsert.
  - `type HousingLocationRow = { notice_slug: string; document_version: string; schema_version?: number; locations: HousingLocation[] | null }`
  - `getHousingLocations(): Promise<HousingLocationRow[]>` — `getHousingDetails`와 같은 캐시 태그·방식, select `notice_slug, document_version, schema_version, locations:result->locations`.

- [ ] **Step 1: `geocodeAddresses` 실패 테스트를 쓴다**

```js
test('only unknown or retryable addresses are geocoded', async () => {
  const known = [
    { address: '서울특별시 서초구 방배동 1955', status: 'found', attempts: 1 /* … */ },
    { address: '경기도 시흥시 거모동', status: 'not_found', attempts: 4 /* … */ },
    { address: '경기도 구리시 인창동', status: 'not_found', attempts: 5 /* … */ },
  ];
  const calls = [];
  const { rows } = await geocodeAddresses({
    targets: [{ address: ' 서울특별시  서초구 방배동 1955' }, { address: '경기도 시흥시 거모동' }, { address: '경기도 구리시 인창동' }, { address: '부산광역시 서구 서대신동3가 662번지 일원' }],
    known, now, geocode: async (t) => (calls.push(t.address), notFound),
  });
  assert.deepEqual(calls, ['경기도 시흥시 거모동', '부산광역시 서구 서대신동3가 662번지 일원']);
  assert.equal(rows.find((r) => r.address === '경기도 시흥시 거모동').attempts, 5);
});
test('a throwing lookup is reported, not stored', async () => {
  const { rows, failed } = await geocodeAddresses({ targets: [{ address: 'x 1' }], known: [], now, geocode: async () => { throw new Error('429'); } });
  assert.deepEqual(rows, []);
  assert.deepEqual(failed, ['x 1']);
});
test('limit caps the lookups', async () => { /* 3개 대상, limit 2 → geocode 2번 */ });
```

- [ ] **Step 2: 실패 확인 → 구현 → 통과 확인** — `node --test entities/geocoded-addresses/lib/geocodeAddresses.test.mjs`.

- [ ] **Step 3: 마이그레이션을 쓴다.** 열은 스펙 1-4 표 그대로(`address text primary key`, `status text not null check (status in ('found','not_found'))`, `precision text check (precision in ('exact','approximate'))`, `lat double precision`, `lng double precision`, `station_name text`, `station_distance_m int`, `attempts int not null default 0`, `updated_at timestamptz not null default now()`). 권한·RLS는 `housing_notice_details`와 같은 형식(anon·authenticated select, service_role 전체). pgTAP 테스트로 anon이 select는 되고 insert는 안 되는지 확인한다.

- [ ] **Step 4: API 세 개와 `getHousingLocations`를 만든다.** DB 열 snake_case ↔ `GeocodedAddress` camelCase 변환은 각 api 파일 안에서 한다. `missingTable`이면 빈 배열. 캐시 태그를 `app/api/revalidate/route.ts` 허용 목록에 넣는다.

- [ ] **Step 5: Muse 결과 게시 직후 조회를 넣는다.** `results/route.ts`에서 게시 성공 뒤 `after()`(next/server)로: `KAKAO_REST_API_KEY`가 없으면 건너뜀 → `result.locations`의 주소를 `findGeocodedAddresses`로 읽고 `geocodeAddresses({ …, limit: 50 })` → `saveGeocodedAddresses` → `revalidateTag(GEOCODED_ADDRESSES_CACHE_TAG, 'max')`. 예외는 `console.error`만. 응답 내용은 바뀌지 않는다.

- [ ] **Step 6: `scripts/geocode/sync.mjs`를 만든다.** `createPublicationClient`(scripts/myhome/sync.mjs)로 Supabase에 접속해 ① `housing_notice_details`의 `result->locations`(현재 `schema_version`만) 주소와 장소 이름, ② `applyhome_sales` 스냅샷의 `address`(이름은 `title`)를 모으고, 기존 행을 읽어 `geocodeAddresses`(limit 없음) → upsert. 끝에 found·approximate·not_found·failed 건수와 못 찾은 주소 목록을 표로 출력한다. `--dry-run`이면 쓰지 않는다. `KAKAO_REST_API_KEY` 없으면 안내 후 종료 코드 0. 요청 사이 100ms 간격(`mapLimit` 동시성 2).

- [ ] **Step 7: 워크플로와 문서를 고친다.** `myhome-sync.yml`의 "Publish Applyhome sales" 다음에 `Geocode notice addresses` 단계(`if: ${{ !cancelled() && steps.catalog.outcome != 'skipped' }}`, `continue-on-error: true`, env `KAKAO_REST_API_KEY`, `VWORLD_API_KEY`, Supabase 두 개)를 넣고, 캐시 비우기 단계 인자에 `geocoded-addresses`를 더한다. 같은 워크플로의 테스트 단계에 `entities/geocoded-addresses/lib/*.test.mjs`를 더한다. `.env.example`에 `KAKAO_REST_API_KEY`, `NEXT_PUBLIC_KAKAO_MAP_KEY`, `VWORLD_API_KEY`(선택), `HOUSING_DAILY_LIMIT`(선택)를, `docs/commands.md`에 환경 변수 표 행과 `## 주소 좌표 동기화` 절(명령, 대상, 재시도 5회, 카카오 콘솔 도메인 등록, 쿼터 확인 위치)을 추가한다.

- [ ] **Step 8: 확인한다** — 전체 테스트 PASS. `KAKAO_REST_API_KEY`가 `.env.local`에 있으면 `node --env-file=.env.local scripts/geocode/sync.mjs --dry-run`을 돌려 출력 표를 보고서에 붙인다(없으면 건너뛰었다고 적는다).

- [ ] **Step 9: 커밋** — `feat(geocode): keep a shared address dictionary filled after publishing and daily`

---

### Task 5: 지도용 공고 목록 합치기

**Files:**
- Create: `features/housing-map/model/types.ts`
- Create: `features/housing-map/lib/toMapNotices.ts` (+ `.test.mjs`)
- Modify: `entities/sale-notices/model/types.ts`, `entities/sale-notices/lib/listSales.ts` (+ 기존 테스트)

**Interfaces:**
- Consumes: `listSales`, `toHousingNoticeSummary`, `isRentalListTarget`, `assessHousingNotice`, `currentHousingDetail`, `HOUSING_DETAIL_SCHEMA`, `HousingLocationRow`, `HousingDetailRow`, `GeocodedAddress`, `SaleSnapshot`, `MyhomeCatalogItem`, `HouseholdProfile`
- Produces:
  - `SaleListItem.source: { applyhomeId: string } | { catalogSlug: string }`
  - `MapNoticeStatus = { OPEN: '접수 중', UPCOMING: '접수 예정' } as const`
  - `type MapUnit = { supplyType: string; houseType: string; exclusiveAreaM2: number | null; supplyAreaM2: number | null; count: number | null; depositKrw: number | null; monthlyRentKrw: number | null; salePriceKrw: number | null }`
  - `type MapPlace = { name: string; address: string; position: { lat: number; lng: number } | null; approximate: boolean; station: { name: string; distanceM: number } | null; units: MapUnit[]; sourcePage: number | null }`
  - `type MapNotice = { key: string; href: string; kind: MyhomeKind; title: string; supplier: string | null; status: MapNoticeStatus; opensOn: string | null; closesOn: string | null; regions: string[]; recruitUnits: number | null; conditionLabel: string | null; matchesConditions: boolean; savable: boolean; saved: boolean; places: MapPlace[] }`
  - `APPLYHOME_KEY_PREFIX = 'applyhome-'`
  - `toMapNotices(input: { catalog: MyhomeCatalogItem[]; facts: HousingDetailRow[]; locations: HousingLocationRow[]; snapshot: SaleSnapshot | null; geocoded: GeocodedAddress[]; household: HouseholdProfile | null; savedSlugs: string[]; now: number }): MapNotice[]`

- [ ] **Step 1: `listSales` 테스트에 `source` 단언을 추가한다** — 청약홈 줄은 `{ applyhomeId: '1' }`, 카탈로그 줄은 `{ catalogSlug: <slug> }`. 실패 확인 → `fromApplyhome`·`fromCatalog`에 추가 → 통과.

- [ ] **Step 2: `toMapNotices` 실패 테스트를 쓴다**

```js
test('rental with current-schema locations becomes a map notice', () => {
  const [n] = toMapNotices(input({ rentals: [rental], locations: [row(rental, 2, [브릭스])], geocoded: [found('서울특별시 서초구 방배동 1955')] }));
  assert.equal(n.key, rental.slug);
  assert.equal(n.href, `/housing/${rental.slug}`);
  assert.equal(n.places[0].station.name, '총신대입구(이수)역 4호선');
  assert.equal(n.places[0].units[0].depositKrw, 50000000);
  assert.equal(n.places[0].sourcePage, 4);
});
test('old-schema or missing locations keep a rental off the map', () => {
  assert.deepEqual(toMapNotices(input({ rentals: [rental], locations: [row(rental, 1, [브릭스])] })), []);
});
test('toMapNotices drops notices with no positioned place', () => {
  assert.deepEqual(toMapNotices(input({ rentals: [rental], locations: [row(rental, 2, [브릭스])], geocoded: [] })), []);
  const two = toMapNotices(input({ rentals: [rental], locations: [row(rental, 2, [브릭스, 이수])], geocoded: [found(브릭스.address)] }));
  assert.equal(two[0].places[1].position, null);
});
test('approximate place has no station', () => {
  const [n] = toMapNotices(input({ sales: [applyhome], geocoded: [approx(applyhome.address)] }));
  assert.equal(n.places[0].approximate, true);
  assert.equal(n.places[0].station, null);
});
test('applyhome sale uses its address and house types', () => {
  const [n] = toMapNotices(input({ sales: [applyhome], geocoded: [found(applyhome.address)] }));
  assert.equal(n.key, 'applyhome-1');
  assert.deepEqual(n.places[0].units[0], { supplyType: '전체', houseType: '084.9543A', exclusiveAreaM2: 84.9543, supplyAreaM2: 112.3, count: 120, depositKrw: null, monthlyRentKrw: null, salePriceKrw: 600000000 });
});
test('closed notices are not on the map', () => { /* 마감 임대·분양 → [] */ });
test('conditions: rental by assessment, sale by region marks', () => {
  // 임대 ELIGIBLE → conditionLabel '내 조건에 맞아요', matchesConditions true
  // 임대 UNKNOWN → conditionLabel null, matchesConditions true (목록과 같이 INELIGIBLE만 제외)
  // 임대 INELIGIBLE → matchesConditions false
  // 분양 marks ['희망 지역'] → conditionLabel '희망 지역', matchesConditions true; marks [] → false
  // household null → 모두 conditionLabel null, matchesConditions false
});
test('only rentals are savable and saved follows savedSlugs', () => { /* … */ });
```

`count`는 청약홈이면 `generalUnits + specialUnits`. 전용면적은 주택형 이름 앞 숫자(`/^\d+(\.\d+)?/`), 읽지 못하면 null.

- [ ] **Step 3: 실패를 확인한다** — `node --test features/housing-map/lib/toMapNotices.test.mjs` → FAIL.

- [ ] **Step 4: 구현한다.** 임대: `isRentalListTarget` + 상태가 접수 중·예정 + `currentHousingDetail`이고 `schema_version`이 현재인 위치 행. 분양: `listSales` 결과 중 `SaleStatus.OPEN`·`UPCOMING`, `source`로 청약홈 공고 또는 카탈로그 위치 행을 찾는다(카탈로그 분양은 임대와 같은 위치 행 규칙). 좌표는 `normalizeAddress(address)`로 사전을 찾는다.

- [ ] **Step 5: 통과를 확인한다** — 전체 테스트 PASS.

- [ ] **Step 6: 커밋** — `feat(map): merge rentals, sales and positions into map notices`

---

### Task 6: 지도 필터·URL·범위 (순수 함수)

**Files:**
- Create: `features/housing-map/lib/mapSearchParams.ts`, `filterMapNotices.ts`, `mapBounds.ts` (+ 각 `.test.mjs`)

**Interfaces:**
- Consumes: `MapNotice`, `MapPlace` (Task 5)
- Produces:
  - `type Bounds = { south: number; west: number; north: number; east: number }`
  - `type MapFilters = { regions: string[]; kinds: MyhomeKind[]; statuses: MapNoticeStatus[]; areaMin: number | null; areaMax: number | null; depositMax: number | null; rentMax: number | null; conditions: boolean }`
  - `type MapSelection = { notice: string | null; place: number }`
  - `mapSearchParams(source: { get(key: string): string | null }): { filters: MapFilters; selection: MapSelection }` / `toMapSearch(filters: MapFilters, selection: MapSelection): URLSearchParams` — 키: `region`(쉼표), `kind`, `status`, `area`(`20-60`), `deposit`, `rent`(원 단위 정수), `conditions=on`, `notice`, `place`. 기본값은 파라미터를 쓰지 않는다.
  - `resolveSelection(notices: MapNotice[], selection: MapSelection): { notice: MapNotice; place: number } | null`
  - `filterMapNotices(notices: MapNotice[], filters: MapFilters, bounds: Bounds | null): { notice: MapNotice; places: number[] }[]` — `places`는 조건에 맞고(그리고 bounds 안인) 핀으로 보여줄 주소 순번.
  - `placesBounds(places: MapPlace[]): Bounds | null`, `inBounds(position, bounds): boolean`

- [ ] **Step 1: 실패 테스트를 쓴다**

```js
test('round trip keeps every filter and the selection', () => {
  const state = { filters: { regions: ['서울특별시|서초구'], kinds: ['임대'], statuses: ['접수 중'], areaMin: 20, areaMax: 60, depositMax: 100000000, rentMax: 500000, conditions: true }, selection: { notice: 'rent-1', place: 1 } };
  assert.deepEqual(mapSearchParams(toMapSearch(state.filters, state.selection)), state);
});
test('defaults write no params and garbage is ignored', () => {
  assert.equal(toMapSearch(emptyFilters, { notice: null, place: 0 }).toString(), '');
  assert.deepEqual(mapSearchParams(new URLSearchParams('area=abc&place=-3&kind=x')), { filters: emptyFilters, selection: { notice: null, place: 0 } });
});
test('selection falls back for unknown notice and place', () => {
  assert.equal(resolveSelection(notices, { notice: 'nope', place: 0 }), null);
  assert.equal(resolveSelection(notices, { notice: notices[0].key, place: 9 }).place, 0);
});
test('area filter is per address on exclusive area', () => {
  // 주소0: 20㎡만, 주소1: 40㎡ → areaMin 30 → places [1]
});
test('unparsed area never matches an area filter', () => { /* exclusiveAreaM2 null 줄만 → 제외 */ });
test('deposit and rent filters drop sales', () => { /* depositMax 설정 → 분양 공고 없음 */ });
test('conditions keep matchesConditions only', () => { /* … */ });
test('bounds restrict places and a notice needs one place inside', () => { /* … */ });
test('bounds null means no bounds filter', () => { /* 위치 null 주소는 places에 없지만 공고는 남는다(위치 있는 주소가 하나라도 있으면) */ });
test('region filter matches sido or sido|sigungu prefix', () => { /* '서울특별시' 고르면 서초구 공고 포함 */ });
test('placesBounds ignores null positions', () => { /* … */ });
```

- [ ] **Step 2: 실패 확인 → 구현 → 통과 확인** — `node --test "features/housing-map/lib/*.test.mjs"`.

- [ ] **Step 3: 커밋** — `feat(map): filter map notices by address, area, cost and view`

---

### Task 7: 카카오 지도 컴포넌트 (`shared`)

**먼저 Skill 도구로 `oil-ui`를 불러 그 절차를 따른다.**

**Files:**
- Create: `shared/lib/kakao/loadKakaoMap.ts`, `shared/lib/kakao/kakao.d.ts`(쓰는 API만 최소 타입)
- Create: `shared/ui/KakaoMap.tsx`
- Create: `shared/lib/kakao/clusterPoints.ts` (+ `.test.mjs`) — 직접 묶음 계산을 고른 경우만

**Interfaces:**
- Produces:
  - `loadKakaoMap(appKey: string): Promise<typeof kakao>` — `//dapi.kakao.com/v2/maps/sdk.js?appkey=…&autoload=false&libraries=clusterer`를 한 번만 삽입, `kakao.maps.load` 후 resolve. 실패 시 reject, 다음 호출에서 다시 시도.
  - `type MapPoint = { id: string; position: { lat: number; lng: number }; label: string; sublabel?: string; tone: 'default' | 'muted' | 'active'; approximate?: boolean; accessibleName: string }`
  - `KakaoMap` props: `{ points: MapPoint[]; fitTo?: Bounds | null; interactive?: boolean; cluster?: boolean; onSelect?: (id: string) => void; onBoundsChange?: (bounds: Bounds) => void; onHover?: (id: string | null) => void; className?: string }`. 공고를 모른다.

- [ ] **Step 1:** (직접 묶음을 고르면) `clusterPoints(points, zoomLevel)` 테스트 → 구현. 카카오 `MarkerClusterer`+`CustomOverlay`로 2-2 동작(숫자 원, 누르면 확대)을 지킬 수 있으면 이 파일은 만들지 않는다.
- [ ] **Step 2:** 로더와 컴포넌트를 구현한다. 핀은 `CustomOverlay`의 `<button>`(흰 말풍선, `active`는 `hub-accent` 바탕·흰 글자, `muted`는 작은 점, `approximate`는 점선 테두리), 키보드 초점·`aria-label={accessibleName}`. `fitTo`가 바뀌면 범위 이동(`prefers-reduced-motion`이면 애니메이션 없이). `interactive=false`면 드래그·확대 막음. 키가 없거나 로드 실패면 지도 자리에 "지도를 불러오지 못했어요"와 다시 시도 버튼을 그리고 `onBoundsChange`를 부르지 않는다.
- [ ] **Step 3:** `pnpm lint` PASS. 확인은 Task 8에서 화면과 함께 한다.
- [ ] **Step 4: 커밋** — `feat(map): add a Kakao map component with custom pins`

---

### Task 8: `/housing/map` 화면

**먼저 Skill 도구로 `oil-ui`를 불러 그 절차를 따른다.** 목업 `map-detail-v2.html`과 스펙 2-2·2-3을 기준으로 한다.

**Files:**
- Create: `app/housing/map/page.tsx`, `app/housing/map/loading.tsx`
- Create: `views/housing-maps/ui/HousingMapView.tsx`, `views/housing-maps/ui/HousingMapLoading.tsx`
- Create: `features/housing-map/model/useHousingMap.ts`
- Create: `features/housing-map/ui/MapNoticeList.tsx`, `MapFilterBar.tsx`, `MapSheet.tsx`
- Create: `widgets/housing-map-panels/ui/MapNoticePanel.tsx`
- Modify: `widgets/housing-navigation/ui/HousingKindTabs.tsx`, `app/_lib/seo.ts`(`publicPaths`), `app/sitemap.ts`
- Modify: `docs/architecture.md`, `docs/state-management.md`, `.gitignore`(`.superpowers/`)

**Interfaces:**
- Consumes: Task 4 `getGeocodedAddresses`, `getHousingLocations`; Task 5 `toMapNotices`; Task 6 전부; Task 7 `KakaoMap`; 기존 `getMyhomeCatalog`, `getHousingDetails`, `getSaleSnapshot`, `getCurrentAccount`, `getHouseholdProfile`, `getSavedHousingNotices`, `SaveNoticeButton`
- Produces:
  - `useHousingMap(notices: MapNotice[], initial: { filters: MapFilters; selection: MapSelection; fitTo: Bounds | null })` → `{ filters, setFilters, selected: { notice, place } | null, select(key: string | null, place?: number), hovered, setHovered, results, pendingBounds, applyBounds(), onBoundsChange(b) }`. 필터·선택이 바뀌면 `router.replace(?…, { scroll: false })`. 지도 범위·"이 지역에서 다시 찾기"로 정한 범위는 상태에만.
  - `HousingKindTabs`의 `current`가 `MyhomeKind | 'map'`을 받는다(상수 `HousingTab = { RENT, SALE, MAP }`로 바꿔도 된다).

- [ ] **Step 1: 페이지.** `page.tsx`는 기존 `/housing`처럼 `Suspense` + 내부 async 컴포넌트. 상세·분양·사전을 못 불러와도 빈 배열로 진행, 카탈로그가 없으면 throw. 처음 `fitTo`: 선택 공고의 `placesBounds` → 내 조건 `desired_regions`에 맞는 공고 주소들의 `placesBounds` → 서울 범위 상수(`{ south: 37.41, west: 126.76, north: 37.71, east: 127.19 }`). 메타데이터 `pageMetadata('/housing/map', '주택 공고 지도', …)`.
- [ ] **Step 2: 데스크톱 화면.** 스펙 2-2 그대로. 탐색: 제목, `MapFilterBar`, "이 지도 안의 공고 N건 · 주소 M곳"과 정렬(마감 임박순 기본, 최신순), `MapNoticeList`(줄 hover·focus → `setHovered`). 선택: `MapNoticePanel`(목록으로·저장·공유 / 상태·제목·기간·모집·공급기관·조건 표시 / 주소 칩(8곳 초과면 스크롤 목록) + 전체 주소 + 역 "직선 Nm · 길찾기"(`https://map.kakao.com/link/to/${name},${lat},${lng}`) 또는 대략적 위치 안내 / 공급 유형 칩(한 종류면 숨김, 내 조건이 신혼부부면 '신혼' 포함 유형을 처음 선택) + 표(임대: 주택형·전용면적·호수·보증금·월세, 분양: 주택형·공급면적·세대수·분양가) + "공고문 N쪽" / 아래 고정 "로드뷰"(`https://map.kakao.com/link/roadview/${lat},${lng}`)·"공고 상세 보기"). 위치 없는 주소는 "지도에서 위치를 찾지 못했어요". 지도: 탐색이면 공고마다 위치 있는 주소 핀(label 단지 이름, sublabel `N호`/`분양`), 선택이면 그 공고의 번호 핀 + 다른 공고는 `muted`. "이 지역에서 다시 찾기"는 `pendingBounds`가 있고 탐색 상태일 때만. 지역 필터를 바꾸면 그 지역 공고 주소들의 `placesBounds`로 지도를 옮기고 목록 범위도 그 범위로 다시 잡는다. 오른쪽 아래 "내 위치"는 `navigator.geolocation`으로 지도만 옮긴다(거부되면 토스트).
- [ ] **Step 3: 모바일.** 스펙 2-3. `md` 미만에서 머리줄 + 가로 스크롤 칩 + 지도 + `MapSheet`(접힘/펼침 두 단계, `motion` 사용 가능, 키보드로 펼치기 버튼 제공).
- [ ] **Step 4: 로딩·탭·사이트맵·문서.** `HousingMapLoading`은 실제 틀(왼쪽 목록 줄 스켈레톤 + 지도 자리 회색)로. `HousingKindTabs`에 "지도" 추가. `publicPaths`·sitemap에 `/housing/map`. `docs/architecture.md` 도메인 표·Important Paths, `docs/state-management.md` 지도 상태 절, `.gitignore`.
- [ ] **Step 5: 확인한다.**
  - `pnpm lint`, `pnpm format:check`, 전체 테스트 PASS, `pnpm build` 성공.
  - `pnpm dev`로 띄우고 `agent-browser` 스킬(또는 headless Chrome 스크린샷)로 1440×900과 390×844에서 `/housing/map`, `/housing/map?notice=<실제 key>`, `/housing/map?notice=nope`을 캡처해 목업과 비교한다. 키가 없으면 지도 대체 화면과 목록 동작을 캡처하고, 키가 있으면 핀·선택·다시 찾기를 캡처한다. 스크린샷 경로를 보고서에 적는다.
  - 키보드만으로 목록 → 공고 선택 → 목록으로가 되는지 확인한다.
- [ ] **Step 6: 커밋** — `feat(map): add the housing map page`

---

### Task 9: 공고 상세의 위치 미리보기

**먼저 Skill 도구로 `oil-ui`를 불러 그 절차를 따른다.**

**Files:**
- Create: `widgets/housing-map-panels/ui/LocationPreview.tsx`
- Create: `features/housing-map/lib/toPreviewPlaces.ts` (+ `.test.mjs`)
- Modify: `widgets/housing-notice-details/ui/HousingDetailSections.tsx`(overview 섹션 블록 뒤에 슬롯), `app/housing/[slug]/page.tsx`, `widgets/sale-notice-details/ui/SaleDetailSections.tsx`, `app/housing/sales/[id]/page.tsx`

**Interfaces:**
- Consumes: `GeocodedAddress`, `HousingLocation`, `SaleNotice`, `MapPlace`, `KakaoMap`, `placesBounds`
- Produces:
  - `toPreviewPlaces(places: { name: string; address: string }[], geocoded: GeocodedAddress[]): MapPlace[] | null` — 위치 있는 주소가 하나도 없으면 null(units는 빈 배열로 둔다).
  - `LocationPreview` props: `{ places: MapPlace[]; mapHref: string }` — 제목 "주택 위치", 첫 주소 이름·주소(+ "외 N곳"), `interactive={false}` 낮은 지도, 대략적 위치면 점선 핀과 안내 문구, 버튼 "지도에서 보기 · 주소 N곳".
  - `HousingDetailSections`에 `overviewExtra?: ReactNode` prop

- [ ] **Step 1:** `toPreviewPlaces` 테스트(위치 0개 → null, 일부 → 순서 유지·null 위치 포함, 정규화된 주소로 찾기) → 실패 확인 → 구현 → 통과.
- [ ] **Step 2:** 임대 상세: `detail.locations`가 있고 상세의 `schema_version`이 현재이면 `getGeocodedAddresses()`로 `toPreviewPlaces` → null이 아니면 `overviewExtra`로 넘긴다. `mapHref`는 `/housing/map?notice=${notice.slug}`. 분양 상세: 청약홈 `notice.address`·`title`로 같은 방식, 단지 정보 섹션(신혼 물량 위) 근처에 넣고 `mapHref`는 `/housing/map?notice=applyhome-${id}`.
- [ ] **Step 3: 확인한다** — lint·format·전체 테스트·build PASS. 실제 상세 두 개(임대·분양)를 1440·390 폭으로 캡처하고, 위치 없는 상세에서 블록이 없는지 확인한다.
- [ ] **Step 4: 커밋** — `feat(map): preview notice locations on detail pages`

---

## 마무리

- [ ] 전체 테스트, `pnpm lint`, `pnpm format:check`, `pnpm build`를 한 번 더 돌린다.
- [ ] 운영 적용 순서를 보고서에 적는다: 마이그레이션 2건 적용 → Vercel·GitHub에 `KAKAO_REST_API_KEY`·`NEXT_PUBLIC_KAKAO_MAP_KEY`(카카오 콘솔에 사이트 도메인 등록) → 배포 → `scripts/geocode/sync.mjs` 수동 1회 → Muse 재추출 진행 확인(필요하면 `HOUSING_DAILY_LIMIT` 상향).
