# 청약홈 분양 공고 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**목표:** 청약홈 APT 공고를 원본으로 한 전국 분양 목록·상세를 만들고, `/housing`은 임대만 남긴다.

**구조:** 하루 한 번 수집 작업이 카탈로그를 게시한 뒤 청약홈 공고를 받아 정규화하고, 카탈로그 공고와 묶어 Supabase 스냅샷 한 건으로 올린다. 새 entity `sale-notices`가 스냅샷을 읽고, 화면은 스냅샷과 카탈로그의 분양 공고를 합쳐 보여준다. 정규화·묶기·목록 만들기는 모두 순수 함수다.

**기술:** Next.js 16 서버 컴포넌트, Supabase, `node --test`. 새 라이브러리 없음.

**스펙:** `docs/superpowers/specs/2026-12-13-applyhome-sale-notices-design.md`

## 공통 제약

- `CLAUDE.md` 규칙을 따른다: FSD 방향, entity API는 `server-only`에 파일당 함수 1개, `type` Props, `export default function`, 비교는 `const` 객체로, `useMemo`·`useCallback` 금지.
- `scripts/*.mjs`와 테스트가 불러오는 `lib/*.ts`는 값 import를 상대 경로 + `.ts`로 쓴다(`@/` 금지). `lib/isHousingDetailTarget.ts`와 같은 방식이다.
- 분양 화면에는 "적합"·"부적합"을 쓰지 않는다. 가구 조건은 지역 표시에만 쓰고, 조건 값은 클라이언트로 보내지 않는다.
- 서비스 키를 로그나 오류 문구에 남기지 않는다.
- 운영 DB 마이그레이션 적용과 `--publish` 실행은 사용자가 승인한 뒤에만 한다. 그 전에는 로컬 파일로 확인한다.
- 작업 브랜치: `feat/sale-notices`. 작업마다 커밋한다.
- 전체 테스트: `node --test "{entities,features,shared,widgets,scripts}/**/*.test.mjs"` (지금 195개 통과).

## 실제 응답으로 확인한 것 (2026-12-13)

- 128건 × 4개 엔드포인트를 동시 3건으로 받는 데 약 15초. **매일 전부 다시 받는다.** 확정 공고를 건너뛰는 처리는 만들지 않는다.
- `SUBSCRPT_AREA_CODE_NM`은 `광주`, `전남`, `경북`처럼 온다. `data/regions.json`에는 `광주`·`전남`이 `전남광주통합특별시` 하나로 있다. 앞글자 비교로는 `경북`·`전남` 등이 맞지 않으므로 표로 바꾼다.
- 경쟁률은 주택형 × 순위(1, 2) × 거주구분(해당지역·기타경기·기타지역)마다 한 줄이다.
- 1순위 접수일이 해당지역과 기타지역에서 다른 공고가 128건 중 11건이다.
- `TOT_SUPLY_HSHLDCO`가 주택형 합계와 다른 공고가 9건이다. 총 세대수는 `TOT_SUPLY_HSHLDCO`를 쓴다.
- LH 정정공고는 원공고와 별도 slug로 남아 있는 경우가 있다(`안산신길2 B-1`, `시흥거모 S-1`, `인천계양 A6`, `양주회천 A-26`). 정정 전후를 하나로 봐야 LH 18건 중 16건이 묶인다.

## 스펙에서 정하지 않아 여기서 정한 것

- `분양전환 가능임대`(`RENT_SECD === '1'`)는 분양 목록에서 뺀다. 임대 공고이기 때문이다.
- 시·군·구까지 고른 희망 지역은 시·군·구가 같을 때만 "희망 지역"이다(`경기도|고양시`를 골랐으면 시흥 공고에는 붙지 않는다).
- 정정공고는 `[정정공고]`·`[정정]` 표기를 뗀 제목, 공급기관, 공고일이 같으면 원공고와 한 건으로 본다.
- 카탈로그 공고 한 건이 청약홈 공고 둘에 대응하면(광교 A17 공공분양·지분적립형) 둘 다 그 공고에 연결한다.
- 마감 공고는 접수 종료 뒤 60일까지 목록에 남긴다. 상세 주소는 스냅샷(모집공고일 기준 120일)에 있는 동안 열린다.
- Muse 하루 한도(10건)와 PDF 처리 한도는 그대로 둔다. 수도권 밖 분양은 기존 대상 **뒤**에 세워 임대가 밀리지 않게 한다.
- 첫 화면의 주택 공고 미리보기는 `/housing` 목록과 같은 기준(임대)으로 맞춘다.

## Review Focus

1. 분양 테이블이 아직 없거나 청약홈 스냅샷이 비어 있을 때: 카탈로그 분양만으로 목록이 나오고 안내가 붙는다(작업 5).
2. 광주·전남·경북 공고: 지역 필터와 희망 지역 표시가 동작한다(작업 2, 5).
3. 수집 뒤 정정공고가 새 대표 공고가 됐을 때: 같은 공고가 다시 두 줄로 나오지 않는다(작업 5).
4. 접수 마지막 날 밤: 한국 시각 23:59까지 "접수 중"이다(작업 5).
5. 청약홈이 200 응답으로 빈 목록이나 오류 본문을 줄 때: 이전 스냅샷을 덮어쓰지 않는다(작업 4).

## 파일 구성

```
entities/sale-notices/model/types.ts                  SaleNotice, SaleSnapshot, SaleListItem, 상수
entities/sale-notices/lib/toSaleNotice.ts             청약홈 행 → SaleNotice
entities/sale-notices/lib/parseSaleCompetition.ts     경쟁률·가점·특공 접수
entities/sale-notices/lib/linkSaleNotices.ts          카탈로그와 묶기
entities/sale-notices/lib/listSales.ts                스냅샷 + 카탈로그 → 목록
entities/sale-notices/lib/saleStatus.ts               접수 상태
entities/sale-notices/lib/saleRegionMarks.ts          희망 지역·거주 지역
entities/sale-notices/lib/formatSale.ts               금액, 물량, 날짜 문구
entities/sale-notices/api/getSaleSnapshot.ts          스냅샷 조회
scripts/applyhome/sync.mjs                            수집·게시
supabase/migrations/20261213000300_applyhome_sales.sql
features/sale-filters/lib/{saleSearchParams,filterSales}.ts
features/sale-filters/ui/SaleNoticeList.tsx
widgets/housing-navigation/ui/HousingKindTabs.tsx     임대·분양 전환
widgets/sale-notice-details/lib/saleDetailToc.ts
widgets/sale-notice-details/ui/SaleDetailSections.tsx
views/sale-notices/ui/{SaleNoticesView,SaleNoticeView}.tsx
app/housing/sales/{page,loading}.tsx, app/housing/sales/[id]/{page,loading}.tsx
```

---

### Task 1: 임대 목록과 PDF 정리 대상 나누기

**파일:**

- 수정: `entities/housing-notices/lib/isHousingDetailTarget.ts`, `selectHousingQueue.ts`와 각 테스트
- 생성: `entities/housing-notices/lib/isRentalListTarget.ts`
- 수정: `scripts/myhome/sync.mjs`(`documentCandidates`), `scripts/myhome/sync.test.mjs`
- 수정: `app/housing/page.tsx`, `app/page.tsx`, `views/housing-notices/ui/HousingNoticesView.tsx`, `features/housing-filters/lib/housingSearchParams.ts`와 테스트, `features/housing-filters/ui/HousingNoticeList.tsx`

**제공:**

- `isHousingDetailTarget(notice, facts, now): boolean`: 이름과 인자는 그대로, 수도권 임대 + 전국 분양
- `isCapitalArea(notice: Pick<MyhomeCatalogItem, 'regions'>): boolean`: 같은 파일에서 export
- `isRentalListTarget(notice, facts, now): boolean`: `kind === MyhomeKind.RENT && isHousingDetailTarget(...)`

- [ ] **1. 실패하는 테스트.** `notice()` 기본값에 `kind: '임대'`를 넣고 추가한다.

```js
test('sale notices are organized nationwide but stay out of the rental list', () => {
  const busan = { regions: ['부산광역시 해운대구'] };
  assert.equal(isHousingDetailTarget(notice({ ...busan, kind: '분양' }), null, now), true);
  assert.equal(isHousingDetailTarget(notice({ ...busan, kind: '임대' }), null, now), false);
  assert.equal(
    isHousingDetailTarget(notice({ ...busan, kind: '분양', endsOn: '2026-12-11' }), null, now),
    false,
  );
  assert.equal(isRentalListTarget(notice({ kind: '분양' }), null, now), false);
  assert.equal(isRentalListTarget(notice({ kind: '임대' }), null, now), true);
});
```

`selectHousingQueue.test.mjs`: 마감이 가장 빠른 부산 분양 1건과 수도권 임대 10건이면 10건 모두 임대, 임대가 2건이면 `[임대, 임대, 부산 분양]` 순서.
`sync.test.mjs`: `documentCandidates`도 같은 순서. 정정 대기 공고라도 수도권 밖 분양은 기존 대상 뒤에 온다.
`housingSearchParams.test.mjs`: `tenure=분양`은 버려진다.

- [ ] **2.** `node --test "{entities,features,scripts}/**/*.test.mjs"` → 새 테스트만 실패.
- [ ] **3. 구현.** 두 정렬 모두 첫 기준으로 `isCapitalArea`(참이 먼저)를 넣고 나머지 기준은 유지한다. `housingSearchParams.ts`에서 `rentalTenures`(`HousingTenure`에서 `SALE` 제외)를 export해 검증과 목록 선택지에 함께 쓴다.
- [ ] **4. 화면 적용.** `app/housing/page.tsx`와 `app/page.tsx`는 `isRentalListTarget`을 쓴다. `/housing/[slug]`는 `isHousingDetailTarget`을 그대로 쓴다. `/housing` 설명은 "서울·경기·인천에서 접수 중이거나 접수 예정인 임대 공고예요.", metadata 설명의 "공공임대·공공분양"은 "공공임대"로 바꾼다.
- [ ] **5.** 같은 테스트 통과, `npx tsc --noEmit` 통과.
- [ ] **6. 커밋** `feat(housing): keep the housing list to rentals and organize sales nationwide`

---

### Task 2: 청약홈 응답을 분양 공고로 정규화

**파일:**

- 생성: `entities/sale-notices/model/types.ts`, `lib/toSaleNotice.ts`, `lib/parseSaleCompetition.ts`와 각 `.test.mjs`

**제공:**

```ts
export const SaleKind = { PRIVATE: '민영', PUBLIC: '공공분양', NEWLYWED_TOWN: '신혼희망타운' } as const;
export const ResidenceArea = { LOCAL: '해당지역', GYEONGGI: '기타경기', OTHER: '기타지역' } as const;

export type SalePeriod = { startsOn: string; endsOn: string };
export type SaleHouseType = {
  name: string;                    // '084.9772A' → '84.9772A'
  supplyAreaM2: number | null;
  topPriceManwon: number | null;
  generalUnits: number; specialUnits: number; newlywedUnits: number; newbornUnits: number;
};
export type SpecialDemand = { units: number; applicants: number };
export type SaleRate = { ratio: number } | { shortBy: number };
export type SaleCompetition = {
  newlywed: SpecialDemand | null;
  newborn: SpecialDemand | null;
  general: { houseType: string; area: ResidenceArea; rate: SaleRate }[];   // 1순위만
  scores: { houseType: string; area: ResidenceArea; min: number | null; average: number | null; max: number | null }[];
};
export type SaleNotice = {
  id: string; title: string; kind: SaleKind;
  region: string;                  // '경기도|시흥시' 또는 '세종특별자치시'
  location: string;                // '경북 영주시 가흥동'
  address: string; totalUnits: number; announceDate: string;
  application: SalePeriod;         // RCEPT_*
  special: SalePeriod | null;
  firstRank: (SalePeriod & { area: ResidenceArea })[];
  secondRank: (SalePeriod & { area: ResidenceArea })[];
  winnersOn: string | null; contract: SalePeriod | null; moveInMonth: string | null;  // 'YYYY-MM'
  houseTypes: SaleHouseType[]; competition: SaleCompetition | null;
  developer: string; builder: string | null; phone: string | null;
  regulations: string[]; url: string;
  catalogSlugs: string[];          // 묶인 카탈로그 공고. [0]이 링크 대상
};
export type SaleSnapshot = { fetchedAt: string; notices: SaleNotice[] };

type Row = Record<string, string | number | null>;
toSaleNotice(detail: Row, rows: { models: Row[]; special: Row[]; rates: Row[]; scores: Row[] }): SaleNotice | null
parseSaleCompetition(rows: { special: Row[]; rates: Row[]; scores: Row[] }): SaleCompetition | null
parseRate(value: unknown): SaleRate | null
```

- [ ] **1. 실패하는 테스트** (고정 입력은 아래 실제 값을 쓴다):

```js
assert.deepEqual(parseRate('2.07'), { ratio: 2.07 });
assert.deepEqual(parseRate('(△50)'), { shortBy: 50 });
assert.equal(parseRate('-'), null);
assert.equal(parseRate(null), null);
```

- 특공: `NWWDS_NMTW_HSHLDCO` 6, 접수 68(해당)·94(기타경기)·128(기타) → `newlywed: { units: 6, applicants: 290 }`. 신생아는 `NWBB_NWBBSHR_*`에서 16세대, 49+53+79 → `{ units: 16, applicants: 181 }`. 주택형이 여러 줄이면 합한다. 배정 0이면 `null`.
- 2순위 경쟁률은 `general`에 넣지 않는다. 가점 `32/39.79/68`은 숫자로, `-`와 `0`은 `null`로, 셋 다 `null`인 줄은 뺀다. 남은 값이 하나도 없으면 전체가 `null`.
- `toSaleNotice`: 영주 `트리븐 가흥`(민영, `SUBSCRPT_AREA_CODE_NM: '경북'`, 주소 `경상북도 영주시 가흥동 1059-10 일원`) → `region: '경상북도|영주시'`, `location: '경북 영주시 가흥동'`, 주택형 `84.9772A` 52700만원, 신혼 45, 신생아 30.
- `경기도 시흥시 거모동, 군자동 일원 …` → `location: '경기 시흥시 거모동'`. `경기도 부천시 소사구 …` → `경기도|부천시`. `세종특별자치시 합강동 …` → `세종특별자치시`.
- `광주`와 `전남` 모두 `전남광주통합특별시`로 시작하는 region이 된다. 17개 약칭이 모두 `data/regions.json`의 키로 바뀐다.
- `HOUSE_SECD: '10'` → 신혼희망타운(`HOUSE_DTL_SECD`가 `03`이어도), `01`+`03` → 공공분양, `01`+`01` → 민영. `RENT_SECD: '1'` → `null`.
- `SPSPLY_RCEPT_*`가 비면 `special: null`. `GNRL_RNK*_ETC_GG_*`가 비면 그 지역 줄이 없다. `MVN_PREARNGE_YM: '203004'` → `'2030-04'`. 금액 `'52,700'`도 52700.

- [ ] **2.** 실행해 실패 확인. **3.** 구현. 지역은 `AREA_PROVINCES` 표로 시·도를 정하고 주소의 둘째 단어를 `data/regions.json`의 시·군·구와 맞춘다. 표에 없는 약칭은 오류를 던진다. 규제 문구는 값이 `Y`인 것만: `PARCPRC_ULS_AT` 분양가상한제, `MDAT_TRGET_AREA_SECD` 조정대상지역, `SPECLT_RDN_EARTH_AT` 투기과열지구, `IMPRMN_BSNS_AT` 정비사업, `LRSCL_BLDLND_AT` 대규모 택지개발지구, `PUBLIC_HOUSE_EARTH_AT` 공공주택지구, `NPLN_PRVOPR_PUBLIC_HOUSE_AT` 수도권 민영 공공주택지구.
- [ ] **4.** 테스트·`tsc` 통과. **5. 커밋** `feat(sales): normalize Applyhome notices`

---

### Task 3: 카탈로그 공고와 묶기

**파일:** 생성 `entities/sale-notices/lib/linkSaleNotices.ts`와 테스트

**사용:** `SaleNotice`(작업 2), `indexHousingRecruitments`
**제공:**

- `saleBlockKey(title: string): string | null`
- `linkSaleNotices(sales: SaleNotice[], catalog: MyhomeCatalogItem[]): SaleNotice[]`: `catalogSlugs`를 채운 새 배열

- [ ] **1. 실패하는 테스트.** 같은 키가 나와야 하는 쌍:

| 청약홈                                                            | 카탈로그                                                                         |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `시흥거모지구 A-10블록 공공분양주택(본청약)`                      | `시흥거모 A-10블록 공공분양주택 입주자모집공고`                                  |
| `의정부우정 A2블록 공공분양주택(본청약)`                          | `의정부우정 A-2블록 공공분양주택 입주자모집공고`                                 |
| `양주회천지구 A-26블록 공공분양주택`                              | `[정정공고]양주회천 A-26BL 공공분양주택 입주자모집공고`                          |
| `병점복합타운 주복1블록 공공분양`                                 | `병점복합타운 주복1블록 공공분양주택 입주자모집공고`                             |
| `광교 자연앤 센트레빌(A17BL) 공공분양주택`                        | `광교 A17블록 자연&센트레빌 지분적립형 분양주택 및 공공분양주택 입주자 모집공고` |
| `시흥 거모 아테라(시흥거모 A-6BL) 신혼희망타운(공공분양)(본청약)` | `시흥거모 A-6블록 신혼희망타운`                                                  |
| `고덕강일지구 3단지 토지임대부(본청약)`                           | `[정정] 고덕강일지구 3단지 토지임대부 분양주택 입주자모집공고`                   |

그리고 `삼도이동 2지구 토지임대부 공공분양주택` → `null`, `안산신길2 A-6블록`과 `안산신길2지구 B-1블록`은 다른 키.

`linkSaleNotices`: 공고일이 다르면 안 묶임 / 민영은 안 묶임 / 카탈로그 임대는 후보가 아님 / 제목이 다른 후보 둘이면 `[]` / `[정정공고]`만 다른 두 건이면 정정공고가 `[0]`이고 둘 다 들어감 / `duplicateOf`인 공고는 대표 slug로 한 번만 / 광교처럼 청약홈 두 건이 같은 slug에 연결됨.

- [ ] **2.** 실패 확인. **3. 구현.** 키 규칙은 실제 데이터로 시험했다.

```ts
const BLOCK = /((?:[A-Z]{1,2}|주복)?[\s-]?\d+)\s*(?:블록|블럭|BL)|(\d+단지)/i;
const squash = (value: string) =>
  value
    .replace(/지구/g, '')
    .replace(/[\s\-·]/g, '')
    .toUpperCase();
```

`[...]`를 뗀 제목에서 첫 블록 표기를 찾는다. 지구 이름은 그 앞 글자인데, 블록이 닫히지 않은 괄호 안에 있으면 괄호 안의 앞 글자만 쓴다. 그것이 비면 제목의 첫 단어를 쓴다. 키는 `지구|블록`, 어느 쪽이든 없으면 `null`.

- [ ] **4.** 통과 확인. **5. 커밋** `feat(sales): link Applyhome notices to the catalog`

---

### Task 4: 수집과 저장

**파일:**

- 생성: `scripts/applyhome/sync.mjs`, `sync.test.mjs`, `supabase/migrations/20261213000300_applyhome_sales.sql`
- 수정: `.github/workflows/myhome-sync.yml`

**사용:** `toSaleNotice`, `linkSaleNotices`, `entities/housing-notices/lib/mapLimit.ts`, `createPublicationClient`(`scripts/myhome/sync.mjs`)
**제공:** 테이블 `public.applyhome_sales(id smallint = 1, snapshot jsonb)`, 로컬 파일 `<MYHOME_DATA_DIR>/applyhome.json`, `collectSales(key: string, now: Date): Promise<SaleNotice[]>`, `syncSales({ directory, publish, now }): Promise<SaleSnapshot>`

- [ ] **1. 마이그레이션.** `20261122000100_myhome_catalog.sql`과 같은 구조·RLS·권한(공개 읽기, 쓰기는 `service_role`)으로 만든다.
- [ ] **2. 실패하는 테스트** (`fetch`를 가짜로 바꾼다):
  - 요청 조건이 오늘에서 120일 전 `cond[RCRIT_PBLANC_DE::GTE]`다. `matchCount`가 남으면 다음 쪽을 받는다.
  - 429와 5xx, 연결 실패는 최대 5번 다시 시도한다. 테스트에서는 대기 함수를 주입해 기다리지 않는다.
  - 상세 목록이 0건이면 오류. 200인데 JSON이 아니거나 `data`가 배열이 아니면 오류. 공고 한 건의 하위 요청이 끝내 실패해도 오류. 모두 파일과 DB에 쓰지 않는다.
  - 오류 문구에 서비스 키(원문과 인코딩된 값)가 없다.
  - `publish: false`이면 로컬 `catalog.json`으로 묶고 `applyhome.json`만 쓴다.
- [ ] **3. 구현.** 공고는 동시에 3건씩, 엔드포인트는 스펙 표의 네 개. `--publish`면 게시된 `myhome_catalog`를 읽어 묶고 `applyhome_sales`에 `upsert`한다. 끝에 전체·유형별·묶인 건수, 묶이지 않은 LH 공고의 제목을 출력한다.
- [ ] **4. 워크플로.** 테스트 단계를 `node --test scripts/myhome/*.test.mjs scripts/applyhome/*.test.mjs`로 바꾼다. "Publish notices to Supabase" 다음에 `Publish Applyhome sales` 단계(`node scripts/applyhome/sync.mjs --publish`, 서비스 키와 Supabase 두 값)를 넣는다. `if: ${{ !cancelled() }}`로 두어 카탈로그 수집이 실패해도 이전 카탈로그로 실행한다. 실패해도 앞 단계의 게시에는 영향이 없다.
- [ ] **5. 실제 수집(로컬만).** `node --env-file=.env.local scripts/myhome/sync.mjs`를 `MYHOME_PARSE_LIMIT=0`으로 실행해 로컬 카탈로그를 갱신한 뒤 `node --env-file=.env.local scripts/applyhome/sync.mjs`를 실행한다. 기대: 127건 안팎, LH 18건 중 16건 안팎이 묶인다. 크게 다르면 원인을 찾은 뒤 진행한다.
- [ ] **6. 커밋** `feat(sales): collect Applyhome sales after the catalog`

---

### Task 5: 분양 목록 데이터

**파일:** 생성 `entities/sale-notices/api/getSaleSnapshot.ts`, `lib/{saleStatus,listSales,saleRegionMarks,formatSale}.ts`와 테스트

**사용:** 작업 2의 타입, `isHousingDetailTarget`, `housingApplicationPeriod`, `indexHousingRecruitments`, `matchNoticeRegions`, `koreanToday`, `missingTable`
**제공:**

```ts
export const SaleStatus = { UPCOMING: '접수 예정', OPEN: '접수 중', CLOSED: '마감', UNKNOWN: '접수 일정 확인 필요' } as const;
export const SaleRegionMark = { DESIRED: '희망 지역', RESIDENCE: '거주 지역 공고' } as const;
export type SaleListItem = {
  href: string; title: string; kind: SaleKind; regions: string[]; location: string;
  status: SaleStatus; closesOn: string | null; announceDate: string | null;
  totalUnits: number | null; minPriceManwon: number | null;
  newlywed: string | null;         // '신혼부부 특공 45세대 · 신생아 특공 30세대', 카탈로그 전용은 null
  hasNewlywedUnits: boolean;
  schedule: string[];              // ['특별공급 12.02', '1순위 12.03', '발표 12.10']
  marks: SaleRegionMark[];
};
getSaleSnapshot(): Promise<SaleSnapshot | null>
saleStatus(period: SalePeriod, today: string): SaleStatus
saleRegionMarks(household: HouseholdProfile | null, regions: string[]): SaleRegionMark[]
listSales(input: { snapshot: SaleSnapshot | null; catalog: MyhomeCatalogItem[]; household: HouseholdProfile | null; now: number }): SaleListItem[]
newlywedSupply(notice: SaleNotice): string
formatManwon(value: number): string
```

- [ ] **1. 실패하는 테스트**
  - `saleStatus`: 접수 12.10~12.13, 한국 시각 12.13 23:59 → 접수 중, 12.14 00:00 → 마감, 12.09 → 접수 예정(`koreanToday`로 날짜를 만든다).
  - `formatManwon(52700)` → `'5.27억'`, `9800` → `'9,800만'`, `100000` → `'10억'`.
  - `newlywedSupply`: 신혼희망타운 → `'전 세대 신혼부부 대상'`, 둘 다 0 → `'신혼 특공 없음'`, 45·0 → `'신혼부부 특공 45세대'`.
  - `saleRegionMarks`: `['경기도|고양시']`는 `경기도|고양시`에만 붙고 `경기도|시흥시`에는 안 붙는다. `['경상북도']`는 `경상북도|영주시`에 붙는다. 배우자 거주 시·도만 같아도 거주 지역. 조건이 `null`이면 `[]`.
  - `listSales`: 스냅샷이 `null`이면 카탈로그 분양만 / 묶인 카탈로그 공고는 빠짐 / `catalogSlugs`의 공고가 나중에 `duplicateOf`로 새 대표에 합쳐져도 새 대표가 따로 나오지 않음 / 임대·취소 공고 제외 / 마감 60일째는 포함, 61일째는 제외(양쪽 원본 모두) / 카탈로그 전용은 `href: '/housing/<slug>'`, 제목에 `신혼희망타운`이 있으면 그 유형이고 `hasNewlywedUnits: true`.
- [ ] **2.** 실패 확인. **3. 구현.** 카탈로그 전용 공고는 공고문 정리 내용을 읽지 않고 `facts` 없이 판단한다. `getSaleSnapshot`은 `getMyhomeCatalog`의 캐시 읽기와 같은 방식(`'use cache'`, `cacheLife('minutes')`)이다. 게시된 값을 먼저 쓰고, 테이블이나 행이 없으면 로컬 `applyhome.json`, 그것도 없으면 `null`.
- [ ] **4.** 테스트·`tsc` 통과. **5. 커밋** `feat(sales): build the sale list from both sources`

---

### Task 6: 분양 목록 화면

**파일:**

- 생성: `features/sale-filters/lib/{saleSearchParams,filterSales}.ts`와 테스트, `features/sale-filters/ui/SaleNoticeList.tsx`, `widgets/housing-navigation/ui/HousingKindTabs.tsx`, `views/sale-notices/ui/SaleNoticesView.tsx`, `app/housing/sales/{page,loading}.tsx`
- 수정: `views/housing-notices/ui/HousingNoticesView.tsx`, `app/_lib/seo.ts`, `features/account-sessions/lib/returnPath.ts`와 테스트, `app/housing/[slug]/page.tsx`

**제공:**

- `saleSearchParams(source: { get(key: string): string | null }): URLSearchParams`: `q`, `region`(시·도), `kind`, `status`, `newlywed=on`, `sort=deadline`만 남긴다
- `filterSales(items: SaleListItem[], filters): SaleListItem[]`
- `HousingKindTabs({ current }: { current: MyhomeKind })`

- [ ] **1. 디자인 준비.** 스펙이 지정한 oil-ui를 저장소 밖 새 폴더에 받아 내용을 읽고, 이상이 없으면 `~/.claude/skills/oil-ui`에 둔다. 그 절차대로 `/housing` 목록과 상세의 기준 스크린샷(1440px, 390px)을 남긴다.
- [ ] **2. 실패하는 테스트.**
  - `filterSales`: 상태를 고르지 않으면 마감만 빠진다. `마감`을 고르면 마감만 나온다. `region: '전남광주통합특별시'`가 시·군·구 공고를 포함한다. `newlywed`는 `hasNewlywedUnits`만 남긴다. 마감 임박순에서 `closesOn: null`은 맨 뒤.
  - `saleSearchParams`: 모르는 시·도, 유형, 상태는 버린다.
  - `getReturnPath('/housing/sales?kind=민영')`과 `getReturnPath('/housing/sales/2026000589')`가 유지된다. `/housing/rent-1/x`는 여전히 `/my-page`.
- [ ] **3.** 실패 확인 뒤 구현하고 통과 확인.
- [ ] **4. 화면.** `SaleNoticeList`는 `HousingNoticeList`의 검색·필터·빈 상태·정렬 배치를 따르고 저장 버튼과 내 조건은 두지 않는다. 한 줄은 스펙의 5줄 스케치, 값이 없는 조각은 뺀다. `HousingKindTabs`는 `임대`·`분양` 링크 두 개에 `aria-current="page"`를 쓰고 두 목록의 제목 아래에 둔다. 스냅샷이 `null`이면 목록 위에 "청약홈 공고를 불러오지 못했어요. 공급기관 공고만 보여드려요."를 보여준다. 카탈로그와 스냅샷이 모두 없을 때만 오류를 던진다. 가구 조건 조회 실패는 표시 없이 목록을 보여준다.
- [ ] **5. 연결.** `publicPaths`에 `/housing/sales`를 추가한다. `/housing/[slug]`의 공고가 분양이면 "공고 목록"이 `/housing/sales`로 돌아가고 분양 필터를 유지한다.
- [ ] **6.** `pnpm lint`, `tsc`, 테스트. 브라우저에서 필터·뒤로 가기·390px 확인. **7. 커밋** `feat(sales): add the sale notice list`

---

### Task 7: 분양 상세 화면

**파일:** 생성 `widgets/sale-notice-details/lib/saleDetailToc.ts`와 테스트, `widgets/sale-notice-details/ui/SaleDetailSections.tsx`, `views/sale-notices/ui/SaleNoticeView.tsx`, `app/housing/sales/[id]/{page,loading}.tsx`. 수정 `app/_lib/seo.ts`, `app/sitemap.ts`

**사용:** `getSaleSnapshot`, `saleStatus`, `saleRegionMarks`, `newlywedSupply`, `PageToc`/`TocItem`, `HousingNoticeHeader`의 배치
**제공:** `saleDetailToc(notice: SaleNotice, status: SaleStatus): TocItem[]`, `showsCompetition(notice, status): boolean`, `saleNoticePath(id: string)`

- [ ] **1. 실패하는 테스트.** 목차 순서: 한눈에 보기, 신혼 물량, 접수 일정, 지역, 경쟁 정보, 소득·자산, 공급 정보. 경쟁 정보는 마감이고 `competition`이 있을 때만 들어간다(접수 중, `null`이면 빠짐).
- [ ] **2.** 실패 확인 뒤 구현하고 통과 확인.
- [ ] **3. 화면.** 스펙의 여섯 구역을 그 순서로 만든다.
  - 신혼 물량: `newlywedSupply` 한 줄과 주택형 표(주택형, 공급면적, 최고 분양가, 일반, 신혼, 신생아). 신혼희망타운은 일반·신혼·신생아 대신 공급 세대수(`specialUnits`) 한 열.
  - 접수 일정: 1·2순위는 세 지역의 날짜가 모두 같으면 한 줄, 다르면 지역마다 한 줄. 빈 일정은 줄을 만들지 않는다.
  - 지역: 주소와 표시. 거주 지역이면 "우선공급 대상인지는 공고문에서 확인해 주세요."를 덧붙인다.
  - 경쟁 정보: 특공은 배정·접수·경쟁률(접수 ÷ 배정, 소수 둘째 자리). 일반은 주택형별 1순위를 지역과 함께 `2.07:1` 또는 `50세대 미달`. 가점은 주택형별 최저·평균·최고.
  - 소득·자산: "소득·자산 기준은 공고문에서 확인해 주세요." 묶인 공고는 `/housing/${catalogSlugs[0]}`로 가는 "공고문 기준 자격 보기"를 먼저, 그다음 청약홈 링크.
  - 공급 정보: 사업주체, 시공사, 규제, 문의처. 좁은 화면에서 표는 자체 가로 스크롤.
- [ ] **4. 페이지.** 없는 id는 `notFound()`. 스냅샷을 못 읽으면 404가 아니라 오류 화면이다. 지역 표시는 `Suspense` 안에서 계정을 읽는다. 사이트맵에 스냅샷 공고를 넣되 스냅샷이 없어도 사이트맵은 나온다.
- [ ] **5.** `pnpm lint`, `tsc`, 테스트 통과. **6. 커밋** `feat(sales): add the sale notice detail`

---

### Task 8: 쓰지 않는 청약홈·마이홈 조회 지우기

- [ ] **1.** `grep -rnE "loadApplyhome|loadHousing|loadMyhome|housingClient|HousingSnapshot|ApplyhomeItem|MyhomeItem|NEWLYWED_TOWN_HOUSE_TYPE|/api/housing[^/]" app entities features widgets views shared scripts`로 남은 사용처가 지울 파일뿐인지 확인한다. 다른 사용처가 있으면 멈추고 알린다.
- [ ] **2. 삭제:** `app/api/housing/route.ts`, `entities/housing-notices/api/{housingClient,loadApplyhome,loadHousing,loadMyhome}.ts`, `model/types.ts`의 `MyhomeKind` 외 타입·상수. `app/api/housing/muse/*`, `isNewlywedNotice`, `mapLimit`은 남긴다.
- [ ] **3.** 전체 테스트, `tsc`, `pnpm build`. **4. 커밋** `refactor(housing): remove the unused Applyhome and Myhome loaders`

---

### Task 9: 문서와 전체 확인

- [ ] **1. 문서.** `architecture.md`(도메인 표, `scripts/applyhome/`), `patterns.md`(사라진 `/housing` 새로고침 예시를 다른 실제 예시로), `conventions.md`(`loadHousing` 예시), `commands.md`(분양 수집, 새 마이그레이션, 전국 분양 정리 대상과 순서).
- [ ] **2. 자동 확인.** 전체 테스트, `pnpm lint`, `pnpm format:check`, `npx tsc --noEmit`, `pnpm build`.
- [ ] **3. 브라우저** (1440px, 390px): 임대 목록에 분양 없음 / 분양 필터 전부 / 조건 저장 전후 지역 표시 / 마감 공고(`트리븐 가흥`)의 경쟁 정보 / 신혼희망타운 상세 / 묶인 공고의 카탈로그 링크 / 기존 `/housing/[slug]` 분양 상세와 저장한 공고 / `applyhome.json`을 잠시 치웠을 때의 목록.
- [ ] **4. 독립 화면 검토.** oil-ui 절차에 따라 새 화면 스크린샷을 한 번 검토받고 지적을 반영한다.
- [ ] **5. 커밋** `docs(sales): document the sale notice flow`
- [ ] **6. 배포 순서를 사용자에게 전달한다** (직접 실행하지 않는다): SQL Editor에서 `20261213000300_applyhome_sales.sql` 적용 → 배포 → Actions의 **Sync Myhome notices** 수동 실행 → `/housing/sales` 확인.
