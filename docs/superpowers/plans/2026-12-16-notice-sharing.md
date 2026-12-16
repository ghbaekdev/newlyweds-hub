# 공고 공유 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 공고 상세와 지도에서 모바일은 기본 공유창, 데스크탑은 카카오톡·링크 복사 메뉴로 공고를 보낸다.

**Architecture:** `features/notice-sharing`의 버튼 하나를 공고 상세 머리와 지도 패널의 자리(slot)에 끼운다. 공유 주소는 화면이 아니라 부르는 쪽이 경로로 넘긴다. 카카오 공유 SDK는 메뉴를 열 때만 받는다.

**Tech Stack:** Next.js 16, `radix-ui` Popover, 카카오 JavaScript SDK 2.8.5, `node --test`. 새 패키지 없음.

**Spec:** `docs/superpowers/specs/2026-12-16-notice-sharing-design.md`

## Global Constraints

- 기본 공유창 조건: `navigator.share`가 있고 `(pointer: coarse)`. 나머지는 메뉴.
- 공유 주소에 검색 필터와 `conditions`를 넣지 않는다.
- 스크립트: `https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js`, `sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj`
- 알림 문구는 설계 문서 그대로 쓴다.

## Review Focus

- 공유창을 닫음(`AbortError`) → 알림 없음 (Task 3 브라우저 확인).
- 신청 기간을 모르는 공고 → 카드에 설명 없음 (Task 1 테스트).
- SDK를 못 받음 → 링크 복사는 그대로 되고 카카오톡만 오류 알림 (Task 3 브라우저 확인).
- 필터가 걸린 지도에서 공유 → 공고와 주소 순번만 남음 (Task 1 테스트, Task 3 확인).
- 없는 공고가 적힌 지도 주소 → 지도 제목으로 미리보기 (Task 4 확인).

---

### Task 1: 순수 함수

**Files:** Create `features/notice-sharing/lib/kakaoNoticeCard.ts`, `features/housing-map/lib/mapNoticePath.ts`와 각 `.test.mjs`. Modify `features/housing-map/lib/noticeMapPreview.ts`.

**Interfaces:**

- `kakaoNoticeCard({ title, period, url, imageUrl }: { title: string; period?: string | null; url: string; imageUrl: string }): KakaoFeed`
- `mapNoticePath(key: string, place?: number): string` — `toMapSearch(emptyMapFilters, …)`를 쓴다. `noticeMapPreview.ts`의 같은 조립을 대신한다.

- [x] 테스트: 기간이 있으면 `description`이 `신청 기간 12.20 ~ 12.24`, 없으면 `description` 키가 없음. 링크 두 종류와 `공고 보기` 버튼이 모두 `url`.
- [x] 테스트: `mapNoticePath('rent-1')` = `/map?notice=rent-1`, `('rent-1', 2)` = `/map?notice=rent-1&place=2`.
- [x] 실패 확인 → 구현 → `node --test` 통과.

### Task 2: 카카오 공유 SDK 로더

**Files:** Create `shared/lib/kakao/loadKakaoShare.ts`, `shared/lib/kakao/kakaoShare.d.ts`.

**Interfaces:** `loadKakaoShare(appKey: string): Promise<KakaoShareSdk>`. 전역은 `window.Kakao`(지도의 `window.kakao`와 다르다). 한 번만 받고, 실패하거나 10초를 넘기면 스크립트를 지워 다음에 다시 시도한다. `isInitialized()`가 아니면 `init`.

- [x] 구현 후 `npx tsc --noEmit` 통과.

### Task 3: 버튼과 두 화면 연결

**Files:** Create `features/notice-sharing/ui/ShareNoticeButton.tsx`. Modify `HousingNoticeHeader.tsx`, `HousingNoticeCatalogView.tsx`, `SaleNoticeView.tsx`, 두 상세 `page.tsx`, `MapNoticePanel.tsx`, `HousingMapView.tsx`.

**Interfaces:** `ShareNoticeButton({ title, period, path, appKey, compact })`. 머리는 `shareControl`, 지도 패널은 `shareAction` 자리.

- [x] 구현. 지도 패널의 기존 `share()`와 버튼은 지운다.
- [x] 브라우저 확인: 메뉴 열기·복사·키보드·초점 복귀, 터치에서 `navigator.share` 인자, 닫기, SDK 차단, 좁은 화면.

### Task 4: 링크 미리보기

**Files:** Create `public/brand/share.png`(1200×630). Modify `app/_lib/seo.ts`, `app/layout.tsx`, `app/map/page.tsx`.

- [x] `pageMetadata`와 루트 레이아웃의 `openGraph`에 이미지를 넣는다.
- [x] `/map`을 `generateMetadata`로 바꿔 `notice`의 공고명을 제목으로 쓴다. canonical은 `/map`.
- [x] `curl`로 임대·분양·지도(공고 있음/없음/모르는 공고)의 메타 태그 확인.

### Task 5: 문서와 전체 확인

- [x] `docs/architecture.md`(도메인 표, Important Paths), `docs/commands.md`(키 용도) 갱신.
- [x] 전체 테스트, `tsc`, lint, Prettier, `pnpm build`.
