# 공고 상세 목차 구현 계획

**목표:** 공고 상세 왼쪽에 현재 위치를 보여주는 고정 목차를 두고, 분양 상세에서도 그대로 쓸 수 있게 한다.

**스펙:** `docs/superpowers/specs/2026-12-13-notice-detail-toc-design.md`

## 작업 1: 공용 목차

- [x] `shared/lib/currentSection.test.mjs`를 먼저 쓴다: 맨 위, 섹션 사이, 페이지 끝, 끝에서 누른 항목이 보일 때와 안 보일 때, 빈 목록.
- [x] `shared/lib/currentSection.ts`: `currentSection(sections: { id, top }[], viewport: { height, remaining, hash }): string | undefined`
- [x] `shared/ui/PageToc.tsx`: `PageToc({ title, items }: { title: string; items: TocItem[] })`, `TocItem = { id: string; label: string; number?: string }`. 화면에 아직 없는 id는 건너뛴다.
- [x] `app/globals.css`: 두 열 배치 `hub-detail`.

## 작업 2: 주택 공고 상세에 적용

- [x] `widgets/housing-notice-details/lib/housingDetailToc.ts`: `housingDetailToc(detail: HousingDetail): TocItem[]`와 테스트.
- [x] 머리글, 핵심 요약, 확인하지 못한 내용, 주거비 지원에 이동할 id를 붙인다. 조건을 불러오지 못했을 때도 `housing-match`가 있게 한다.
- [x] 가로 목차는 1024px 미만에서만 보인다. 상세가 없으면 기존 배치를 유지한다.

## 확인

- [x] `node --test`, `pnpm lint`, `npx tsc --noEmit`, `pnpm build`
- [x] 브라우저 1440px, 1024px, 390px에서 이동과 현재 위치 표시, 상세 없는 공고
