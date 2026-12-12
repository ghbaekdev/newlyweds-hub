# Muse 공고 상세 정리와 내 조건 검색 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Muse가 정리한 공고 상세를 형식·상식 검사만 거쳐 게시하고, 저장한 가구 조건으로 수도권 접수 중·예정 공고를 거른다.

**Architecture:** GitHub Actions가 원문 주소·해시·쪽수를 카탈로그에 올리면 사이트의 `GET /api/housing/muse/queue`가 작업을 내주고 `POST /api/housing/muse/results`가 검사 후 `housing_notice_details`에 게시한다. 대상 판별·문서 버전·검사·조건 판정은 `entities/housing-notices/lib`의 순수 함수 하나씩이고, 앱과 `scripts/myhome/*.mjs`가 같은 파일을 import한다(Node 26은 `.ts`를 바로 읽는다).

**Tech Stack:** Next.js 16.4.6(`cacheComponents`), React 19, Supabase, Node 26 `node --test`, Python 3.12(pypdfium2·openpyxl)

**Spec:** `docs/superpowers/specs/2026-12-12-muse-housing-detail-and-condition-search-design.md`

## Global Constraints

- FSD 방향 `app → views → widgets → features → entities → shared`. Props는 `type`, 컴포넌트는 `export default function`, `useMemo`/`useCallback` 금지, enum 대신 `const` 객체, 값 비교는 상수로. Entity API는 `server-only`, 파일당 함수 1개.
- 테스트에서 실행되는 순수 함수는 값 import를 상대 경로 + `.ts` 확장자로 쓴다(`@/`는 `import type`에만). 기존 `matchNoticeRegions.ts`가 예시다.
- Next.js 코드를 쓰기 전에 `node_modules/next/dist/docs/`의 해당 문서를 읽는다(AGENTS.md).
- 화면 문구는 `~해요`체. 요약 아래 문구는 정확히 "공고문을 바탕으로 AI가 정리했어요. 최종 조건은 공식 공고문에서 확인해 주세요." 조건 비교에는 "사전 확인"임을 밝힌다.
- 대상: 서울·경기·인천, 접수 중·예정, 접수 기간이 없으면 공고일 60일 이내. 취소·중복(`duplicateOf`) 제외.
- 하루 처리 상한 10건, 공고·원문 버전당 거절 3회까지.
- 상세 게시를 값 대조로 막지 않는다. 원문 숫자 대조는 보고용이다.
- 확인 명령: `node --test <파일>`, `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm format:check`, `pnpm build`.
- **운영에 닿는 일(마이그레이션 적용, 운영 DB 쓰기, 푸시, 배포, Actions 실행, 환경변수·시크릿 등록)은 실행 직전에 사용자 확인을 받는다.** `.env.local`은 운영 Supabase를 가리킨다.

## 스펙에서 열려 있던 것의 결정

- `facts.ageRange`·`marriage`·`residency`의 `null`은 시험 규격대로 "요건 없음"이다. 요건은 있는데 값을 확정하지 못하면 객체 안의 값을 모두 `null`로 둔다(→ 확인 필요). 요건이 없는 항목은 비교 목록에서 뺀다. 이렇게 하지 않으면 모든 공고가 확인 필요가 된다.
- 혼인 기간 초과는 대상이 신혼부부·예비신혼부부뿐일 때만 부적합이다. 한부모·신생아가구 등이 함께 있으면 확인 필요다(스펙의 "신청할 수 있는 공고를 못 보는 것" 방지).
- 대상 계층에 `기타`가 있으면 부적합으로 보지 않는다.
- 생년은 연도만 받아 `housing_conditions` JSON의 `applicantBirthYear`·`partnerBirthYear`에 둔다. 마이그레이션이 필요 없다. 만 나이는 1년 범위로 계산하고 경계에 걸치면 확인 필요다.
- 관심 공고의 값별 정정 비교는 없앤다. 스냅샷은 `{ recruitment, version }`만 남기고 버전이 달라지면 "저장한 뒤 공고문이 바뀌었어요"를 보여준다.
- 정적 샘플 2건(`data/myhome-notices.json`)과 샘플 전용 화면도 없앤다. 카탈로그를 못 읽으면 오류 안내를 보여준다.

## Review Focus

1. 정정으로 원문이 바뀐 직후: 예전 상세와 예전 판정이 새 공고에 붙어 보이면 안 된다 → Task 2 `currentHousingDetail` 테스트.
2. Muse가 응답을 못 받고 같은 결과를 다시 보냄: 거절 횟수가 늘지 않고 성공으로 응답해야 한다 → Task 2 `submissionOutcome` 테스트.
3. 시각 없는 마감일(`2026-12-24`)의 마감 당일 밤: 한국 시각 23:59까지 접수 중이어야 한다(서버는 UTC) → Task 1 `housingApplicationPeriod` 테스트.
4. 일부만 채운 가구 조건: 빈 값 때문에 부적합이 나오면 안 된다 → Task 7 테스트.
5. 예전 북마크(`?conditions=off&assessment=…&supplyType=…&route=…`): 오류나 빈 목록 없이 기본 목록이 열려야 한다 → Task 8 `housingSearchParams` 테스트.

## File Structure

```
entities/housing-notices/
  data/muse-task.md                 Muse 작업 지시문(정식)
  model/housingDetail.ts            결과 JSON 타입과 허용값 const
  model/housingNotice.ts            목록 카드용 타입
  lib/checkHousingDetail.ts         형식·근거·상식 검사
  lib/housingDocuments.ts           공고 → 문서 목록, 원문 버전
  lib/housingApplicationPeriod.ts   Muse 기간 우선, 없으면 카탈로그 기간
  lib/isHousingDetailTarget.ts      수도권·상태·60일 규칙
  lib/selectHousingQueue.ts         대기 목록 고르기, 제출 판단
  lib/assessHousingNotice.ts        조건 판정
  lib/toHousingNoticeSummary.ts     카탈로그 + facts → 카드
  api/getHousingDetails.ts          목록용 facts 조회
  api/getHousingDetail.ts           상세 한 건 조회
  api/getHousingSubmissions.ts      거절·오늘 게시 건수(서버 키)
  api/publishHousingDetail.ts       게시(서버 키)
  api/recordHousingSubmission.ts    제출 기록(서버 키)
shared/lib/supabase/createAdminClient.ts
shared/lib/api/hasBearerToken.ts
app/api/housing/muse/queue/route.ts, app/api/housing/muse/results/route.ts
widgets/housing-notice-details/ui/HousingDetailSections.tsx
features/housing-filters/ui/HousingAssessmentPanel.tsx
scripts/myhome/quality-report.mjs, scripts/myhome/fact-numbers.mjs
```

---

### Task 1: 정식 규격, 검사 함수, 대상·버전 순수 함수

**Files:**

- Create: 위 구조의 `data/muse-task.md`, `model/housingDetail.ts`, `lib/checkHousingDetail.ts`, `lib/housingDocuments.ts`, `lib/housingApplicationPeriod.ts`, `lib/isHousingDetailTarget.ts`
- Modify: `entities/housing-notices/model/myhomeCatalog.ts`
- Test: 각 lib 파일 옆 `*.test.mjs`

**Interfaces (Produces):**

```ts
// model/housingDetail.ts
export const HousingSectionId = { OVERVIEW: 'overview', /* 스펙의 14종을 고정 순서로 */ } as const;
export const HousingTenure = { MONTHLY: '월세', JEONSE: '전세', SALE: '분양' } as const;
export const HousingTarget = { GENERAL: '일반', /* 시험 규격의 13종 */ } as const;
export type HousingSource = { documentHash: string; page?: number; sheet?: string };
export type HousingBlock = /* text | list | table | steps, 모두 source?: HousingSource */;
export type HousingFacts; // 시험 규격 + marriage.unmarriedRequired: boolean | null
export type HousingDetail = { slug; documentHash; startedAt; finishedAt; summary: string[]; sections; facts: HousingFacts; unresolved: string[] };

// lib/housingDocuments.ts
export type HousingDocument = { title: string; main: boolean; format: 'pdf' | 'xlsx'; url: string; documentHash: string; pageCount: number | null };
export function housingDocuments(notice: MyhomeCatalogItem): HousingDocument[]; // 준비 안 됐으면 []
export function housingDocumentVersion(notice: MyhomeCatalogItem): string | null;

// lib/checkHousingDetail.ts
export function checkHousingDetail(result: unknown, notice: { slug: string; announceDate: string | null; documents: HousingDocument[] }): { errors: string[]; warnings: string[] };

// lib/housingApplicationPeriod.ts
export function housingApplicationPeriod(notice: MyhomeCatalogItem, facts?: HousingFacts | null): { opensAt: number | null; closesAt: number | null }; // epoch ms
export function housingApplicationStatus(notice, facts, now: number): ApplicationStatus; // 기존 const 사용

// lib/isHousingDetailTarget.ts
export function isHousingDetailTarget(notice: MyhomeCatalogItem, facts: HousingFacts | null | undefined, now: number): boolean;
```

`MyhomeCatalogItem`에 `pdfPageCount?: number | null`, `documentIssue?: string`, `pdfAnnexes[].title?: string`, `pdfAnnexes[].pageCount?: number | null`을 더하고 `MyhomePdfStatus.LINKED: 'linked'`(라벨 "공고문 링크 확인")를 추가한다. 파일을 못 받았지만 주소와 크기는 아는 상태다.

- [ ] **Step 1: 문서·버전 테스트를 쓴다** (`housingDocuments.test.mjs`)
  - `parsed`·`no_text`·`linked`이고 `pdfUrl`·`pdfHash`가 있으면 본문이 `main: true`로 첫 번째다. `pending`·`correction_pending`·`cancelled`·`failed`, `duplicateOf`, `pdfAnnexPending`, `pdfOriginalPending`이면 `[]`이고 버전은 `null`.
  - 별첨 순서나 `pdfUrl`만 바뀌면 버전이 같고, 별첨 해시나 `documentRevision`이 바뀌면 달라진다.
- [ ] **Step 2: 기간·대상 테스트를 쓴다**

```js
// now = Date.parse('2026-12-12T12:00:00+09:00'), notice()는 경기도·parsed 기본값
assert.equal(
  housingApplicationStatus(
    notice(),
    facts({ opensAt: '2026-12-01', closesAt: '2026-12-24' }),
    Date.parse('2026-12-24T23:30:00+09:00'),
  ),
  ApplicationStatus.OPEN,
);
assert.equal(
  housingApplicationStatus(
    notice(),
    facts({ opensAt: '2026-12-01', closesAt: '2026-12-24' }),
    Date.parse('2026-12-25T00:00:30+09:00'),
  ),
  ApplicationStatus.CLOSED,
);
assert.equal(
  isHousingDetailTarget(
    notice({ regions: ['부산광역시 해운대구'], endsOn: '2026-12-31' }),
    null,
    now,
  ),
  false,
);
assert.equal(
  isHousingDetailTarget(notice({ startsOn: null, endsOn: '2026-12-18' }), null, now),
  true,
);
assert.equal(
  isHousingDetailTarget(
    notice({ startsOn: null, endsOn: null, announceDate: '2026-10-13' }),
    null,
    now,
  ),
  true,
);
assert.equal(
  isHousingDetailTarget(
    notice({ startsOn: null, endsOn: null, announceDate: '2026-10-12' }),
    null,
    now,
  ),
  false,
);
// 카탈로그에 기간이 없어도 Muse 기간이 끝났으면 제외(SH 사례)
assert.equal(
  isHousingDetailTarget(
    notice({ startsOn: null, endsOn: null, announceDate: '2026-12-01' }),
    facts({ opensAt: '2026-12-02', closesAt: '2026-12-03' }),
    now,
  ),
  false,
);
```

취소·`duplicateOf`는 false. `correction_pending`은 카탈로그 기간을 무시하고 공고일 규칙을 쓴다.

- [ ] **Step 3: 검사 테스트를 쓴다.** 유효한 최소 결과를 만드는 `validResult()`를 두고 한 값씩 망가뜨린다. 유효하면 `errors`가 `[]`. 각각 오류가 나야 하는 것: 필수 섹션 누락, 섹션 순서 뒤바뀜, 표 칸 수 불일치, 모르는 해시, `pageCount` 밖 쪽, xlsx 근거에 `sheet` 없음, 시작이 마감보다 늦음, 3인 소득 한도가 2인보다 작음, `depositMinKrw > depositMaxKrw`, 월 소득 한도 `3432`(천원 표기), `facts.costs.depositMinKrw` 키 없음, `ageRange: { min: '19' }`, `marriage: { maxYears: '7년' }`, `steps[].how`가 객체, 2026-02-30 같은 없는 날짜. `null`·`[]`·`'x'`·`{ sections: [null] }`·`{ facts: { income: [null] } }`를 넣어도 예외 없이 오류를 돌려준다. `pageCount: null`인 PDF는 1 이상의 정수면 통과. 총자산 한도 `34_500`은 경고이고 오류가 아니다. `marriage`에 `unmarriedRequired`가 없으면 경고(없는 값은 `null`로 다룬다).
- [ ] **Step 4:** `node --test entities/housing-notices/lib/` → 새 테스트가 모듈 없음으로 FAIL.
- [ ] **Step 5: 구현한다.** `checkHousingDetail`은 `scripts/housing-spike/spike.mjs`의 `checkResult`를 옮기고 Step 3의 차이를 반영한다. 엑셀 판별은 `pageCount === null`이 아니라 `format`으로 한다. 버전은 `JSON.stringify([pdfHash, 정렬·중복 제거한 별첨 해시, documentRevision ?? null])`.
- [ ] **Step 6: 지시문을 옮긴다.** `scripts/housing-spike/MUSE_TASK.md`를 `data/muse-task.md`로 복사해 고친다. 시험 문구·Mac 저장 단계를 빼고, 공고마다 결과를 `submitUrl`로 POST(대기 목록과 같은 `Authorization` 헤더)하고 `errors`가 오면 고쳐 총 세 번까지 다시 보내며 한 공고가 실패해도 다음으로 넘어가라고 적는다. 스펙 "시험에서 드러나 규격에 반영할 것" 3개, `unmarriedRequired`, "요건은 있으나 값을 확정 못 하면 객체 안 값을 모두 null" 규칙, HWP 등 읽을 수 없는 파일은 건너뛴다는 규칙을 넣는다.
- [ ] **Step 7:** 테스트·`tsc`·`lint` 통과. 시험 결과 3건도 확인한다: `.cache/housing-spike/results/*.json`을 `.cache/myhome/catalog.json`의 공고로 검사하는 일회용 스크립트를 스크래치패드에서 돌려 세 건 모두 `errors: []`.
- [ ] **Step 8: Commit** `feat(housing): add Muse detail contract and checks`

### Task 2: 저장 테이블, 대기 목록·제출 주소

**Files:**

- Create: `supabase/migrations/20261212000000_housing_notice_details.sql`, `supabase/tests/housing_notice_details.test.sql`, `shared/lib/supabase/createAdminClient.ts`, `shared/lib/api/hasBearerToken.ts`, `entities/housing-notices/lib/selectHousingQueue.ts`, `lib/currentHousingDetail.ts`, `api/` 5개, `app/api/housing/muse/{queue,results}/route.ts`
- Modify: `.env.example`, `next.config.ts`
- Test: `selectHousingQueue.test.mjs`, `currentHousingDetail.test.mjs`, `shared/lib/api/hasBearerToken.test.mjs`

**Interfaces:**

- Consumes: Task 1 전부.
- Produces:

```ts
export type HousingDetailRow = {
  notice_slug: string;
  document_version: string;
  facts: HousingFacts;
  organized_at: string;
};
export function currentHousingDetail<T extends { document_version: string }>(
  notice: MyhomeCatalogItem,
  row: T | undefined,
): T | undefined;
export const HOUSING_DAILY_LIMIT = 10;
export const HOUSING_MAX_REJECTIONS = 3;
type QueueInput = {
  notices: MyhomeCatalogItem[];
  details: HousingDetailRow[];
  rejections: { notice_slug: string; document_version: string }[];
  now: number;
};
export function pendingHousingNotices(input: QueueInput): MyhomeCatalogItem[];
export function selectHousingQueue(
  input: QueueInput & { publishedToday: number },
): MyhomeCatalogItem[];
export function submissionOutcome(
  input: QueueInput,
  slug: string,
): 'accept' | 'published' | 'closed';
export function hasBearerToken(request: Request, secret: string | undefined): boolean;
export async function getHousingDetails(): Promise<HousingDetailRow[]>;
export async function getHousingDetail(
  notice: MyhomeCatalogItem,
): Promise<{ result: HousingDetail; organized_at: string } | undefined>;
```

**DB:** `housing_notice_details(notice_slug text pk, document_version text, result jsonb, organized_at timestamptz default now(), regions text[], tenure text, target_groups text[], application_opens_at timestamptz, application_closes_at timestamptz, deposit_min_krw·deposit_max_krw·monthly_rent_min_krw·monthly_rent_max_krw bigint, quality jsonb)`. RLS 켜고 `anon`·`authenticated`는 select만, `service_role`은 select·insert·update. `housing_detail_submissions(id bigint identity pk, notice_slug, document_version, accepted boolean, errors jsonb, warnings jsonb, submitted_at timestamptz default now())`는 `service_role`만 접근. 다시 게시하면 `quality`는 `null`로 돌아간다.

- [ ] **Step 1: 대기 목록 테스트를 쓴다.** 현재 버전 상세가 있으면 빠지고, 예전 버전 상세만 있으면 들어온다. 문서가 준비 안 된 공고는 빠진다. 같은 버전 거절 3회면 빠지고, 거절 3회가 예전 버전이면 들어온다. `publishedToday: 8`이면 2건, `12`면 0건. 마감 임박순, 마감 없는 공고는 뒤. `submissionOutcome`: 대기 공고는 `accept`, 현재 버전이 이미 게시됐으면 `published`, 그 밖은 `closed`.
- [ ] **Step 2: 나머지 테스트를 쓴다.** `currentHousingDetail`은 버전이 다르거나 공고의 버전이 `null`이면 `undefined`. `hasBearerToken`은 일치만 true, 비밀이 비었거나 헤더가 없거나 길이가 다르면 false(양쪽 SHA-256을 `timingSafeEqual`).
- [ ] **Step 3:** 실행해 FAIL 확인 → 순수 함수 구현 → PASS.
- [ ] **Step 4: 마이그레이션과 pgTAP 테스트를 쓴다.** anon이 상세를 읽을 수 있고 쓸 수 없으며, 제출 기록은 읽을 수 없다는 것을 검사한다. Docker·psql이 없으므로 스크래치패드에 `@electric-sql/pglite`를 설치해 `anon`·`authenticated`·`service_role` 역할을 만든 뒤 마이그레이션이 적용되는지와 위 권한을 확인한다.
- [ ] **Step 5: 서버 클라이언트와 entity API를 쓴다.** `createAdminClient`는 `SUPABASE_SECRET_KEY`를 쓰고 없으면 예외. `getHousingDetails`는 `facts:result->facts`만 골라 읽는다. 공개 조회 두 개는 테이블이 아직 없으면(`42P01`·`PGRST205`) 빈 결과로 처리한다.
- [ ] **Step 6: route 두 개를 쓴다.** 카탈로그는 `getMyhomeCatalog(true)`로 읽고, `verificationUnavailable`이면 503.
  - 공통: `HOUSING_MUSE_TOKEN`이 없으면 503, 토큰이 틀리면 401, 응답에 `Cache-Control: no-store`.
  - `GET queue` → `{ instructions, submitUrl, notices: [{ slug, title, supplier, kind, supplyType, announceDate, officialUrl, documents }] }`. `instructions`는 `muse-task.md` 전문이고, `next.config.ts`의 `outputFileTracingIncludes`에 그 파일을 넣는다. `submitUrl`은 요청 origin 기준.
  - `POST results` → 본문 1 MiB 초과 413, JSON 아님 400, `closed` 409, `published` 200 `{ status: 'published' }`(기록하지 않음), 검사 실패 422 `{ status: 'rejected', errors, attemptsLeft }`(거절 기록), 통과 200 `{ status: 'published', warnings }`(게시 후 기록).
- [ ] **Step 7: 로컬 확인.** `HOUSING_MUSE_TOKEN=test pnpm dev`로 두 주소의 503·401·400·413을 `curl`로 확인한다. `pnpm build` 통과, `.next/server/app/api/housing/muse/queue/route.js.nft.json`에 `muse-task.md`가 있는지 확인.
- [ ] **Step 8: Commit** `feat(housing): accept Muse details through authenticated endpoints`
- [ ] **Step 9: [사용자 확인] 운영 확인.** 마이그레이션 적용을 사용자에게 요청한다. 적용 뒤 허락을 받아 로컬 서버에서 시험 결과를 제출한다. `gh-apply-01-864`와 `lh-2015122300021156`은 게시되고(원문 버전이 그대로이고 접수가 끝나지 않았을 때) 재제출도 200이어야 한다. `sh-310650`은 공고일이 9월 30일이고 접수가 끝나 409가 맞다. anon 키로 조회되는지 확인한다.

### Task 3: GitHub Actions 원문 확보와 품질 보고

**Files:**

- Modify: `scripts/myhome/sync.mjs`, `scripts/myhome/provider-documents.mjs`, `scripts/myhome/parse-pdf.py`, `.github/workflows/myhome-sync.yml`
- Create: `scripts/myhome/fact-numbers.mjs`, `scripts/myhome/quality-report.mjs`
- Test: `sync.test.mjs`, `parse-pdf.test.py`, `fact-numbers.test.mjs`

**Interfaces:**

- Consumes: `isHousingDetailTarget`, `housingDocuments`, `housingDocumentVersion`, 두 테이블.
- Produces: 카탈로그의 `pdfPageCount`, `pdfAnnexes[].pageCount`, `pdfStatus: 'linked'`, `documentIssue`. `checkFactNumbers(facts, documents: { documentHash, pages: { number, text }[] }[]): { where: string; value: number; status: 'found' | 'other_page' | 'missing'; pages: number[] }[]`.

- [ ] **Step 1: 파서 테스트.** `parse-pdf.py --text <파일>`은 PDF면 `{ pageCount, textPages, pages: [{ number, text }] }`(pypdfium2), XLSX면 `{ pageCount: null, pages: [{ sheet, text }] }`(openpyxl, `read_only`·`data_only`)를 낸다. FAIL 확인 → 구현 → PASS. 기존 추출 모드는 Task 9까지 둔다.
- [ ] **Step 2: 수집 테스트를 쓴다.**
  - 원문 확인 대상은 `isHousingDetailTarget`을 통과한 공고뿐이다. 수도권 밖·종료 공고는 첨부를 요청하지 않는다. 같은 날 이미 확인한 공고는 건너뛰고 실패는 다음 실행에서 다시 한다.
  - 본문과 PDF 별첨의 쪽수가 카탈로그에 남는다.
  - 첨부 주소는 찾았는데 파일 요청이 403이면, HEAD의 `content-length`로 `pdfStatus: 'linked'`, `pdfHash`는 `${url}|${size}`의 SHA-256, `pdfPageCount: null`. 크기도 모르면 `failed`. 이미 해시를 확인한 공고가 일시 실패하면 기존 해시를 지킨다(기존 테스트 유지).
  - 공고문이 HWP·HWPX뿐이면 `pdfStatus: 'unavailable'`, `documentIssue: 'HWP 공고문만 있어요.'`.
- [ ] **Step 3:** FAIL 확인 → 구현 → `node --test scripts/myhome/*.test.mjs` PASS. `sync`에서 `publishSpreadsheetRents` 호출과 함수를 없애고 `createPublicationClient`를 `sync.mjs`로 옮겨 export한다. 파싱은 `--text` 모드로 바꾸고 `extracted`는 남기지 않는다. 끝에 기관별 `대상/확보/linked/HWP/실패` 건수와 실패 공고의 사유를 출력한다.
- [ ] **Step 4: 숫자 대조 테스트를 쓴다.** 소득·자산은 근거 쪽에서 찾으면 `found`, 같은 문서 다른 쪽에만 있으면 `other_page`와 그 쪽 번호, 없으면 `missing`. 금액은 원·천원·만원 표기와 `1억 8,761만원` 꼴을 모두 찾고(187,610,000), 긴 숫자의 일부는 일치로 보지 않는다(`34,500`을 `134,500`에서 찾지 않는다). 비용·면적은 모든 문서에서 찾는다.
- [ ] **Step 5: `quality-report.mjs`를 구현한다.** `quality is null`인 상세를 현재 문서와 대조해 `quality`에 저장하고, 공고별 결과와 세 번 거절된 공고·마지막 오류를 `GITHUB_STEP_SUMMARY`(없으면 stdout)에 표로 쓴다. 원문이 실행 중 캐시에 없으면 `ensureDocumentCache`로 받는다. 한 공고 실패는 기록하고 계속한다.
- [ ] **Step 6: 워크플로를 바꾼다.** cron `7 7 * * *`, `MYHOME_PARSE_LIMIT: 100`, 수집 뒤 `node scripts/myhome/quality-report.mjs` 단계를 `if: always()`·`continue-on-error: true`로 더한다. `timeout-minutes: 40` 유지.
- [ ] **Step 7:** 로컬에서 게시 없이 `node --env-file=.env.local scripts/myhome/sync.mjs`를 돌려 기관별 확보 건수를 기록한다. 주소 없이 남은 공고는 원인을 보고 `provider-documents.mjs`의 규칙을 고친다(사례마다 테스트 추가).
- [ ] **Step 8: Commit** `feat(housing): collect notice documents in GitHub Actions`
- [ ] **Step 9: [사용자 확인]** 푸시 후 Actions에서 **Run workflow**. SH·GH·LH가 막히는지 요약으로 확인하고, 막힌 기관은 `linked`로 남는지 본다.

### Task 4: Muse 예약 연결

**Files:** Modify: `docs/commands.md`, `.env.example`

- [ ] **Step 1:** `docs/commands.md`에 "Muse 예약" 절을 쓴다: `HOUSING_MUSE_TOKEN`(`openssl rand -hex 32`로 생성)과 `SUPABASE_SECRET_KEY`를 사이트 환경변수에 등록, 매일 17:00(한국 시각) 예약, 토큰을 바꾸고 잘못된 상세 행을 지우는 복구 방법. 붙여넣을 문장:

```
매일 17:00(한국 시각)에 https://<사이트 주소>/api/housing/muse/queue 를 "Authorization: Bearer <토큰>" 헤더로 읽고, 응답의 instructions에 적힌 지시를 notices의 모든 공고에 그대로 수행해 줘.
```

- [ ] **Step 2: Commit** `docs(housing): document the Muse schedule`
- [ ] **Step 3: [사용자 확인]** 배포와 환경변수 등록 뒤 사용자가 예약을 건다. 다음 날 `housing_detail_submissions`로 승인 카드 없이 POST까지 끝났는지, 처리 건수와 첫 제출~마지막 제출 시간을 확인해 `docs/commands.md`에 적는다. 기다리는 동안 Task 5로 넘어간다.

### Task 5: 상세 페이지를 새 구조로 교체

**Files:**

- Create: `entities/housing-notices/model/housingNotice.ts`, `lib/toHousingNoticeSummary.ts`(+테스트), `widgets/housing-notice-details/ui/HousingDetailSections.tsx`
- Modify: `app/housing/[slug]/page.tsx`, `views/housing-notices/ui/{HousingNoticeCatalogView,HousingNoticeHeader}.tsx`, `getMyhomeNotice.ts`, `getNoticeHousingCosts.ts`, `entities/benefits/lib/personalizedBenefits.ts`(+테스트), `entities/saved-housing-notices/**`, `features/saved-housing-notices/**`, `app/my-page/page.tsx`와 그 view, `app/page.tsx`, `views/support-hubs/ui/HousingPreview.tsx`, `app/sitemap.ts`
- Delete: `views/housing-notices/ui/HousingNoticeDetailView.tsx`, `widgets/housing-notice-details/ui/{HousingNoticeSelection,HousingPublicGuide,PublishedHousingDetails}.tsx`, `features/housing-filters/ui/HousingMatchDetails.tsx`, `features/housing-filters/model/confirmHousingMatch.ts`, `entities/housing-notices/api/readPublishedHousingDetail.ts`, `entities/housing-notices/lib/{getPublishedHousingDetail,resolveCorrectedHousingSelection}.*`, `entities/saved-housing-notices/lib/compareSavedHousing.*`. 목록 페이지가 아직 쓰는 `housingMatchAnswers`·`getMyhomeNoticeDetails`·`data/myhome-notices.json` 등은 Task 8에서 지운다

**Interfaces:**

- Consumes: `getHousingDetail`, `housingApplicationPeriod`, `housingApplicationStatus`, `housingDocumentVersion`.
- Produces:

```ts
export type HousingNoticeSummary = {
  slug: string;
  title: string;
  kind: MyhomeKind;
  supplier: string;
  supplyType: string;
  regions: string[];
  announceDate: string | null;
  tenure: HousingTenure | null;
  targetGroups: HousingTarget[];
  applicationStatus: ApplicationStatus;
  opensAt: number | null;
  closesAt: number | null;
  organized: boolean;
  assessment?: HousingAssessment;
};
export function toHousingNoticeSummary(
  notice: MyhomeCatalogItem,
  facts: HousingFacts | null | undefined,
  now: number,
): HousingNoticeSummary;
export async function getMyhomeNotice(
  slug: string,
): Promise<{ notice: MyhomeCatalogItem; relatedSlugs: string[] } | null>;
```

상세가 없을 때 `tenure`는 `kind === 분양` → 분양, `supplyType`에 "전세"가 있으면 전세, 그 밖은 `null`. `regions`는 facts가 있으면 `시도|시군구`, 없으면 카탈로그 값을 같은 형식으로 바꾼다. (`HousingAssessment` 타입은 Task 7에서 만들고 그때 필드를 더한다.)

- [ ] **Step 1:** `toHousingNoticeSummary` 테스트(위 규칙, facts 기간 우선)를 쓰고 FAIL → 구현 → PASS.
- [ ] **Step 2: `HousingDetailSections`를 만든다.** Props `{ detail: HousingDetail; documents: HousingDocument[] }`. 스펙 화면 순서대로 핵심 요약 + Global Constraints의 안내 문구, 번호 붙은 섹션, 섹션·블록별 원문 링크(`url#page=n`, "원문 p.n" / 엑셀은 "별첨 시트명"). 링크는 공고의 `documents`에서 해시로 찾아 만들고 결과 JSON의 주소는 쓰지 않는다. 표는 기존 `shared/ui/Table`을 가로 스크롤로, `steps`는 `<ol>`. `unresolved`가 있으면 "공고문에서 확인하지 못한 내용"으로 보여준다.
- [ ] **Step 3: 상세 페이지를 바꾼다.** 헤더는 스펙 화면대로 상태·기관·유형·지역, 공고일, 온라인 신청(공식 주소)·원문 보기·저장, 신청 기간, 비용·면적·호수 한 줄. facts 값이 `null`이면 "확인 필요". 상세가 없으면 카탈로그 정보 + 공식 링크 + "상세 정리 준비 중". 수도권 밖·종료 공고도 주소로는 열린다. `generateStaticParams`는 샘플 제거와 함께 없애고 `pnpm build`가 통과하는지 본다. 주거비 지원 블록은 유지한다.
- [ ] **Step 4: 딸린 화면을 정리한다.** 관심 공고 스냅샷과 마이페이지를 위 결정대로 바꾸고 예전 모양(`values`가 있는) 스냅샷은 비교하지 않는다. `housingBenefitContext`는 `{ notice, facts?, unverified }`를 받도록 바꾸고 샘플 테스트를 카탈로그 기준으로 고친다. `getNoticeHousingCosts`는 `housingCostOptions`만 쓴다. 첫 화면은 `isHousingDetailTarget` 공고 중 신혼 관련 4건, 사이트맵은 카탈로그 공고만.
- [ ] **Step 5:** 전체 테스트·`tsc`·`lint`·`build` 통과. `pnpm dev`에서 상세 있는 공고, 없는 공고, 종료 공고, 없는 주소를 데스크톱·모바일 폭으로 열어 확인한다(운영 DB에 상세가 아직 없으면 시험 결과를 읽는 임시 분기로 확인하고 되돌린다).
- [ ] **Step 6: Commit** `feat(housing): render Muse details on notice pages`

### Task 6: 가구 조건에 생년 추가

**Files:**

- Modify: `entities/household-profiles/model/types.ts`, `entities/household-profiles/lib/parseHousingConditions.ts`, `features/household-profiles/lib/{conditionDraft,conditionSummary}.ts`, `features/household-profiles/ui/{HousingConditionFields,HouseholdProfileForm}.tsx`
- Test: `conditionDraft.test.mjs`, `parseHouseholdProfile.test.mjs`

**Interfaces (Produces):** `HousingConditions.applicantBirthYear?: number | null`, `partnerBirthYear?: number | null`.

기존 4번 질문(가구원 수)의 `housing`에 두 키를 넣는다. 질문 번호(3·7·10)와 저장된 초안의 `nextStep`이 그대로 유지된다. 제목 "함께 거주할 가구원과 태어난 해를 알려주세요", 요약 라벨 "본인 출생 연도"·"배우자 출생 연도".

- [ ] **Step 1: 테스트를 쓴다.** 1900~올해의 정수만 받고 `1991.5`·`1800`·`'1991'`은 거부. 4번 단계 폼에서 두 값이 저장된다. 혼인 상태를 "그 외"로 바꾸면 `partnerBirthYear`가 지워지고 제외 목록에 "배우자 출생 연도"가 나온다.
- [ ] **Step 2:** FAIL 확인 → 구현(배우자 입력은 배우자·예비부부일 때만, 요약에서는 천 단위 쉼표 없이 "1991년") → PASS.
- [ ] **Step 3: Commit** `feat(household): ask for birth years`

### Task 7: 조건 판정 함수

**Files:**

- Create: `entities/housing-notices/lib/assessHousingNotice.ts`, 같은 폴더 `assessHousingNotice.test.mjs`
- Modify: `entities/housing-notices/model/housingNotice.ts`

**Interfaces:**

- Consumes: `HousingFacts`, `HouseholdProfile`(Task 6), `matchNoticeRegions`.
- Produces:

```ts
export const AssessmentStatus = {
  ELIGIBLE: '적합',
  UNKNOWN: '확인 필요',
  INELIGIBLE: '부적합',
} as const;
export type AssessmentItem = {
  key:
    | 'region'
    | 'budget'
    | 'homeless'
    | 'income'
    | 'assets'
    | 'age'
    | 'marriage'
    | 'target'
    | 'subscription';
  label: string;
  status: AssessmentStatus;
  reason: string;
};
export type HousingAssessment = { status: AssessmentStatus; items: AssessmentItem[] };
export function assessHousingNotice(
  facts: HousingFacts | null | undefined,
  profile: HouseholdProfile,
  asOf: string,
): HousingAssessment; // asOf = 공고일, 없으면 오늘(YYYY-MM-DD)
```

**규칙** (스펙 표 + 아래. 어느 쪽이든 값이 없으면 확인 필요, 요건이 없으면 항목을 뺀다):

| 항목     | 정한 것                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 전체     | facts가 없으면 `확인 필요`, `items: []`                                                                                                                                                                                                                                                                                                                                                                              |
| 지역     | `matched` → 적합, `approximate`만 → 확인 필요, 둘 다 없음 → 부적합                                                                                                                                                                                                                                                                                                                                                   |
| 예산     | 보증금·월세를 따로 본다. 최소값이 0이면 통과. 하나라도 한도 초과면 부적합. 분양은 확인 필요                                                                                                                                                                                                                                                                                                                          |
| 무주택   | `householdHomeOwnership` 우선. 없으면 본인·(혼인신고한) 배우자가 소유면 부적합, 예비 배우자만 소유거나 세대 값이 없으면 확인 필요                                                                                                                                                                                                                                                                                    |
| 소득     | `assessedHouseholdIncomeKrw`, 없으면 본인+배우자(둘 다 있을 때). 적용 구간은 `dualIncome === false`일 때만 라벨이 맞벌이·배우자 소득·모두 소득인 구간을 뺀다. 그 가구원수의 한도가 모든 적용 구간에 있고 전부 초과하면 부적합. 전부 이하이거나, 라벨에 자녀·출생·출산·태아·맞벌이·배우자·한부모가 없는 구간(맞벌이면 맞벌이 구간도) 하나라도 이하이면 적합. 그 밖은 확인 필요                                        |
| 자산     | `hasVehicle === false`면 차량가액 0. 모든 구간에서 총자산이나 차량이 초과면 부적합, 모든 구간에서 둘 다 이하면 적합, 그 밖은 확인 필요                                                                                                                                                                                                                                                                               |
| 나이     | 본인·배우자(있을 때) 중 한 명이라도 확실히 안이면 적합, 모두 확실히 밖이면 부적합                                                                                                                                                                                                                                                                                                                                    |
| 혼인     | `unmarriedRequired`: 기혼 부적합, 예비 확인 필요, 그 외 적합. `maxYears`: 기한 안 적합, 초과는 위 결정대로. 예비부부는 `includesEngaged`면 적합, 아니면 확인 필요                                                                                                                                                                                                                                                    |
| 대상     | 일반 있으면 적합. 신혼부부(혼인 `maxYears ?? 7`년 이내, `includesEngaged`면 예비도), 예비신혼부부, 신생아가구(2년 이내 출생 또는 태아), 한부모, 다자녀(3명 이상 해당, 2명 확인 필요), 고령자(만 65세), 청년(만 19~39세이고 기혼·예비면 확인 필요), 수급자·차상위를 판별. 하나라도 해당하면 적합, 값이 비어 판별 못 한 계층이나 `기타`가 있으면 확인 필요, 판별 가능한 계층이 하나도 없으면 확인 필요, 그 밖은 부적합 |
| 청약통장 | `required: true`만 항목을 만든다(`null`은 확인 필요)                                                                                                                                                                                                                                                                                                                                                                 |

- [ ] **Step 1: 테스트를 쓴다.** 항목마다 적합·확인 필요·부적합을 하나씩, 그리고 다음을 이름 붙여 쓴다.
  - 빈 프로필(모든 값 `null`)과 어떤 facts든 부적합 항목이 없다. facts의 모든 nullable 값을 `null`로 둬도 예외가 없고 부적합이 없다.
  - LH 시험 공고 facts: 3인 6,500,000원 맞벌이 → 소득 적합, 외벌이 → 부적합, 맞벌이 미입력 → 확인 필요.
  - GH 시험 공고 facts: 3인 9,000,000원 → 확인 필요(자녀 구간 100%는 9,802,115원), 10,000,000원 → 부적합.
  - 혼인 8년: 대상이 신혼부부뿐 → 부적합, LH 공고(기타·한부모 포함) → 전체가 부적합이 아니다.
  - 대상 `['대학생','자립준비청년']` → 확인 필요. `['청년','신혼부부']`에 혼인 9년·만 45세 → 부적합.
  - 1987년생, 상한 만 39세, 공고일 2026-12-04 → 만 38~39세라 적합. 1986년생 → 만 39~40세라 확인 필요.
  - 전체 상태: 부적합 하나면 부적합, 없고 확인 필요가 있으면 확인 필요, 모두 적합이면 적합.
- [ ] **Step 2:** FAIL 확인 → 구현(항목별 함수로 나눔) → PASS. `reason`은 "3인 기준 월 571만 7,900원 이하"처럼 비교한 값을 담은 한 줄.
- [ ] **Step 3: Commit** `feat(housing): assess notices against saved household conditions`

### Task 8: 목록 필터, 내 조건 검색, 상세의 조건 비교

**Files:**

- Create: `features/housing-filters/ui/HousingAssessmentPanel.tsx`, `features/housing-filters/lib/filterHousingNotices.ts`
- Modify: `app/housing/page.tsx`, `app/housing/[slug]/page.tsx`, `views/housing-notices/ui/HousingNoticesView.tsx`, `features/housing-filters/ui/HousingNoticeList.tsx`, `features/housing-filters/lib/housingSearchParams.ts`, `features/saved-housing-notices/ui/SaveNoticeButton.tsx`
- Delete: `features/housing-filters/ui/HousingBudgetForm.tsx`, `features/housing-filters/model/{applyHousingBudget,housingBudgetSession,housingMatchAnswers}.ts`, `features/housing-filters/lib/{personalizeNotices,sortHousingMatches}.*`, `entities/housing-notices/lib/{getReviewedHousingRoutes,matchHousingRoutes,toMyhomeNoticeSummary}.*`, `entities/housing-notices/model/{samplePdfHashes,housingEligibility,myhomeNoticeDetails}.ts`, `entities/housing-notices/api/getMyhomeNoticeDetails.ts`, `data/myhome-notices.json`
- Test: `filterHousingNotices.test.mjs`, `housingSearchParams.test.mjs`

**Interfaces:**

- Consumes: `isHousingDetailTarget`, `getHousingDetails`, `currentHousingDetail`, `toHousingNoticeSummary`, `assessHousingNotice`.
- Produces: `filterHousingNotices(notices: HousingNoticeSummary[], filters: { query; region; tenure; target; status; sort; hideIneligible: boolean }): { visible: HousingNoticeSummary[]; hidden: number }`. URL 키는 `q, region, tenure, target, status, sort, conditions`뿐이고 `HousingSort = { LATEST: 'latest', DEADLINE: 'deadline' }`(기본 최신).

- [ ] **Step 1: 테스트를 쓴다.** `region=경기도|남양주시`는 그 시·군·구와 시·군·구를 모르는 경기도 공고를 포함한다. `tenure`·`target`은 값이 없는 공고를 뺀다. 마감임박은 마감 없는 공고를 뒤로 보낸다. `hideIneligible`이면 부적합만 빠지고 `hidden`은 다른 필터를 통과한 부적합 건수다. `assessment`가 없는 공고는 숨기지 않는다. `housingSearchParams`는 예전 키(`assessment`, `includeIneligible`, `supplyType`, `supplier`, `kind`, `applicationStatus`, `route`, `version`, `option`)를 버리고 `conditions`는 `on`만 남긴다. 모르는 `status`·`tenure` 값은 전체로 본다.
- [ ] **Step 2:** FAIL 확인 → 구현 → PASS.
- [ ] **Step 3: 목록 페이지를 바꾼다.** 카탈로그를 `isHousingDetailTarget(notice, 현재 버전 facts, now)`로 줄이고 카드로 바꾼다. 로그인하고 조건을 저장했으면 `assessment`를 붙인다. "내 조건 검색" 버튼은 `conditions=on`을 켜고 끈다. 켜면 "부적합 공고 n건을 숨겼어요"와 펼치기(화면 상태, URL에 넣지 않음), 카드의 적합·확인 필요 표시가 나온다. 로그인하지 않았으면 로그인으로, 조건이 없으면 조건 입력으로 보낸다. 조건을 못 불러오면 기존 오류 문구를 쓴다.
- [ ] **Step 4: `HousingAssessmentPanel`을 만들어 상세에 넣는다.** Props `{ assessment: HousingAssessment | null; conditionPath: string; signedIn: boolean }`. 제목 "내 조건과 비교", 적합·확인 필요·부적합 건수, 항목별 한 줄 사유, "저장한 조건으로 미리 확인한 결과예요. 최종 자격은 공급기관이 판단해요." 조건이 없으면 입력 안내. 상세가 없는 공고에는 "상세가 정리되면 비교할 수 있어요."
- [ ] **Step 5:** `grep -rnE "housingBudget|matchHousingRoutes|getReviewedHousingRoutes|samplePdfHashes|includeIneligible|HousingMatchDetails" app entities features views widgets` 결과 없음. 전체 테스트·`tsc`·`lint`·`build` 통과. 로그아웃·조건 없음·조건 있음 세 경우와 예전 북마크 주소를 화면으로 확인한다.
- [ ] **Step 6: Commit** `feat(housing): search open metro notices by saved conditions`

### Task 9: 예전 파이프라인 코드·문서 삭제

**선행 조건: [사용자 확인]** Muse 예약으로 대상 공고의 상세가 운영에 게시된 것을 확인한 뒤에 한다. 확인 전이면 여기서 멈추고 사용자에게 알린다.

**Files:**

- Delete: 스펙 "걷어내는 코드"의 `scripts/myhome/` 파일·`matching-scopes/`와 테스트, `publication-store.mjs`, `parse-annex.*`, `read-scanned-pages.swift`, `entities/housing-notices/data/*.json`, `scripts/housing-spike/`
- Modify: `scripts/myhome/parse-pdf.py`와 테스트(`--text` 동작만 기본으로 남김), `sync.mjs`, `scripts/myhome/requirements.txt`(pdfplumber 대신 pypdfium2를 직접 고정), `docs/{commands,architecture,patterns}.md`

- [ ] **Step 1:** 삭제하고 `docs/commands.md`에서 공고문 추출 후보 검토·승인·Herdr·Codex·Luna·Orca 절을 새 수집·Muse·품질 보고 설명으로 바꾼다. `docs/superpowers/`의 지난 문서는 기록이라 둔다.
- [ ] **Step 2:** `grep -rniE "herdr|codex|luna|orca|extract-matching|process-details|publish-detail" scripts docs/*.md entities features app .github` 결과 없음. `node --test $(git ls-files '*.test.mjs')`, `tsc`, `lint`, `build` 통과. 로컬 `sync.mjs`를 게시 없이 한 번 돌려 성공.
- [ ] **Step 3: Commit** `refactor(housing): remove the row-matching pipeline`
- [ ] **Step 4:** Herdr의 `newlyweds-housing-details`·`newlyweds-housing-pdf` 예약을 사용자가 끄도록 안내한다.

### Task 10: 예전 테이블·함수 삭제 마이그레이션

**Files:** Create: `supabase/migrations/20261213000000_drop_legacy_housing_details.sql`. Delete: `supabase/tests/{housing_detail_publication,myhome_detail_queue}.test.sql`

- [ ] **Step 1:** `myhome_detail_queue`·`myhome_detail_work`·`myhome_published_details`와 `20261206000000`·`20261206000200`·`20261207000000`이 만든 함수를 지운다. `replace_myhome_catalog`와 `myhome_catalog.write_revision`은 수집이 쓰므로 남긴다. `saved_housing_notices.official_snapshot`은 `values` 키가 있는 행만 `null`로 비운다.
- [ ] **Step 2:** 스크래치패드의 pglite에서 주택 관련 마이그레이션을 순서대로 적용해 성공하고, 뒤에 `replace_myhome_catalog` 호출이 되는지 확인한다.
- [ ] **Step 3: Commit** `chore(housing): add migration dropping legacy detail tables`
- [ ] **Step 4: [사용자 확인]** 새 앱이 배포된 뒤(예전 앱은 `read_myhome_detail`을 부른다) 운영 적용을 사용자가 결정한다.
