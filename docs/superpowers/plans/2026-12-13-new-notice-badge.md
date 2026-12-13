# 새 공고 NEW 뱃지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 공고일이 최근 7일 이내인 공고의 제목 뒤에 NEW 뱃지를 임대·분양 목록에 붙인다.

**Architecture:** 순수 함수 하나가 공고일과 오늘(KST)로 새 공고인지 판단한다. 목록 페이지가 요청 시각으로 요약을 만들 때 `isNew`를 채우고, 목록 컴포넌트는 그 값만 보고 뱃지를 그린다.

**Tech Stack:** Next.js 16 서버 컴포넌트, Tailwind 4, cva, `node --test`. 새 라이브러리 없음.

**Spec:** `docs/superpowers/specs/2026-12-13-new-notice-badge-design.md`

## Global Constraints

- 기준: `announceDate`가 오늘(KST) 포함 최근 7일 이내(오늘−6일 ≤ 공고일 ≤ 오늘). 없거나 미래면 아님.
- 분양 목록의 마감(`SaleStatus.CLOSED`) 공고에는 붙이지 않는다.
- 뱃지 글자는 `NEW`. `hub-accent` 바탕, 흰 글자, 11px 굵게.
- `HousingPreview`, 지도, 상세 화면은 건드리지 않는다.
- CLAUDE.md 규칙(상수 비교, `type` Props, `useMemo` 금지 등)을 따른다.

## Review Focus

- 공고일이 `null`인 공고 → 뱃지 없음 (Task 1 테스트).
- 공고일이 미래인 공고(예고 공고) → 뱃지 없음 (Task 1 테스트).
- 달·해가 바뀌는 경계(1월 2일에 12월 27일 공고) → 뱃지 있음 (Task 1 테스트).
- 최근 공고지만 이미 마감한 분양 → 뱃지 없음 (Task 2 테스트).
- 긴 제목이 좁은 화면에서 줄바꿈될 때 뱃지가 겹치거나 잘리지 않음 (Task 3 화면 확인).

---

### Task 1: 새 공고 판단 함수

**Files:**

- Create: `entities/housing-notices/lib/isNewAnnouncement.ts`
- Test: `entities/housing-notices/lib/isNewAnnouncement.test.mjs`

**Interfaces:**

- Produces: `isNewAnnouncement(announceDate: string | null, today: string): boolean` — 둘 다 `YYYY-MM-DD`.

- [ ] **Step 1:** 테스트 작성. today `'2026-12-13'` 기준: `'2026-12-13'` → true, `'2026-12-07'` → true, `'2026-12-06'` → false, `'2026-12-14'` → false, `null` → false. today `'2027-01-02'`에 `'2026-12-27'` → true, `'2026-12-26'` → false.
- [ ] **Step 2:** `node --test entities/housing-notices/lib/isNewAnnouncement.test.mjs` → 실패.
- [ ] **Step 3:** 구현. 기간은 상수 `NEW_DAYS = 7`.
- [ ] **Step 4:** 같은 명령 → 통과.

### Task 2: 요약에 `isNew` 채우기

**Files:**

- Modify: `entities/housing-notices/model/housingNotice.ts` (`HousingNoticeSummary.isNew: boolean`)
- Modify: `entities/housing-notices/lib/toHousingNoticeSummary.ts`
- Modify: `entities/sale-notices/model/types.ts` (`SaleListItem.isNew: boolean`)
- Modify: `entities/sale-notices/lib/listSales.ts`
- Test: `toHousingNoticeSummary.test.mjs`, `listSales.test.mjs`

**Interfaces:**

- Consumes: `isNewAnnouncement`, `koreanToday(now)`.
- Produces: `HousingNoticeSummary.isNew`, `SaleListItem.isNew`.

- [ ] **Step 1:** 테스트 추가. 임대: now 12-12, 공고일 12-04 → `isNew: false`; 공고일 12-06 → `true`. 분양: now 12-13, 청약홈 공고일 12-10·접수 중 → `true`; 공고일 12-10·마감(`endsOn` 12-12) → `false`; 카탈로그 공고일 12-01 → `false`.
- [ ] **Step 2:** 두 테스트 파일 실행 → 새 테스트만 실패.
- [ ] **Step 3:** 구현. 분양은 `listSales`의 마지막 `map`에서 `marks`와 함께 `isNew: item.status !== SaleStatus.CLOSED && isNewAnnouncement(item.announceDate, today)`로 채운다(`UnmarkedItem`에서 `isNew`도 뺀다).
- [ ] **Step 4:** `node --test "{entities,features,shared,widgets,scripts}/**/*.test.mjs"` → 전부 통과. `pnpm exec tsc --noEmit` 통과.

### Task 3: 뱃지 표시

**Files:**

- Modify: `shared/ui/Badge.tsx` (톤 `new`)
- Modify: `features/housing-filters/ui/HousingNoticeList.tsx` (`NoticeOverview`의 `h3`)
- Modify: `features/sale-filters/ui/SaleNoticeList.tsx` (`SaleOverview`의 `h3`)

**Interfaces:**

- Consumes: `notice.isNew`, `sale.isNew`.

- [ ] **Step 1:** `Badge`에 `new` 톤 추가: `bg-hub-accent text-white`, `px-1.5 py-0.5`, `text-[0.6875rem] leading-4 font-bold tracking-wide`.
- [ ] **Step 2:** 두 목록의 제목 `h3` 안, 제목 글자 뒤에 `{isNew && <Badge tone="new" className="…">NEW</Badge>}`를 인라인으로 넣는다. 제목 글자와 세로 가운데가 맞게 정렬한다.
- [ ] **Step 3:** `pnpm lint`, `pnpm format:check`, `pnpm exec tsc --noEmit` 통과.
- [ ] **Step 4:** `pnpm dev`로 `/housing`, `/housing/sales`를 데스크톱·모바일 폭으로 열어 긴 제목 줄바꿈과 뱃지 위치를 확인한다.
