# 문의하기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 푸터에서 들어가는 `/contact`에서 로그인 없이 문의를 받아 `public.inquiries`에 저장한다.

**Architecture:** 도메인 값과 zod 스키마는 `entities/inquiries`, react-hook-form 상태와 서버 액션은 `features/inquiry-forms`, 화면 조합은 `views/inquiries`에 둔다. 브라우저와 서버 액션이 같은 스키마로 검증하고, 저장은 서버 키로만 한다.

**Tech Stack:** Next.js 16, react-hook-form, @hookform/resolvers, zod, Radix(shadcn), Supabase

**Spec:** `docs/superpowers/specs/2026-12-15-inquiry-form-design.md`

## Global Constraints

- 유형: `notice_error`, `service_issue`, `suggestion`, `other`. 이메일 254자 이하, 내용 10~2,000자(코드 포인트 기준).
- 같은 이메일 1시간 5건, 전체 1시간 60건. 접수 1년 뒤 삭제.
- 이메일과 내용은 로그에 남기지 않는다. IP는 저장하지 않는다.
- `useMemo`·`useCallback` 금지, `type` Props, 컴포넌트는 `export default function`.
- 같은 워크트리에서 다른 작업(네이버 로그인)이 진행 중이다. 그 파일을 되돌리거나 전체 포맷하지 않는다. 사용자가 요청하기 전에는 커밋하지 않는다.
- 운영 DB에 마이그레이션을 적용하지 않는다.

## Review Focus

- 이모지만 쓴 내용: JS 길이와 Postgres `char_length`가 달라도 저장 오류가 나지 않는다 → Task 1 테스트.
- 앞뒤 공백·대문자 이메일: 정리한 값으로 저장하고 한도를 센다 → Task 1 테스트.
- 전송 중 네트워크가 끊김: 쓴 내용이 남고 오류가 보인다 → Task 3 브라우저 확인.
- 전송 버튼 연타: 한 건만 보낸다 → Task 3 브라우저 확인.
- 마이그레이션 적용 전 배포: 화면은 열리고 전송만 안내 문구와 함께 실패한다 → Task 3 브라우저 확인.

### Task 1: 문의 도메인과 테이블

**Files:**

- Create: `entities/inquiries/model/inquiryCategory.ts`, `entities/inquiries/model/inquirySchema.ts`, `entities/inquiries/api/createInquiry.ts`, `entities/inquiries/api/countRecentInquiries.ts`, `supabase/migrations/20261215000200_inquiries.sql`
- Test: `entities/inquiries/model/inquirySchema.test.mjs`, `supabase/tests/inquiries.test.sql`
- Modify: `package.json`, `pnpm-lock.yaml`, `shared/lib/supabase/createAdminClient.ts`(주석)

**Interfaces:**

- Produces: `InquiryCategory`, `InquiryCategoryLabel`, `inquirySchema`, `INQUIRY_MESSAGE_MAX`, `type Inquiry = { category; email; message }`, `createInquiry(inquiry: Inquiry): Promise<void>`, `countRecentInquiries(email?: string): Promise<number>`

- [ ] 패키지 설치: `pnpm add react-hook-form @hookform/resolvers zod`
- [ ] 스키마 테스트를 쓰고 실패를 확인한다: 공백·대문자 이메일 정리, 내용 9/10/2,000/2,001자, 이모지 5개 거절, 잘못된 이메일·유형 거절
- [ ] 유형과 스키마를 구현하고 `node --test entities/inquiries/model/inquirySchema.test.mjs` 통과를 확인한다
- [ ] 마이그레이션과 pgTAP 테스트를 쓴다. RLS 사용, `service_role`은 select·insert만, `anon`·`authenticated`는 권한 없음
- [ ] entity API 두 개를 구현한다. 오류에는 Supabase 오류 코드만 싣는다

### Task 2: 폼 기능

**Files:**

- Create: `features/inquiry-forms/model/inquiryFormSchema.ts`, `features/inquiry-forms/model/submitInquiry.ts`, `features/inquiry-forms/model/useInquiryForm.ts`, `features/inquiry-forms/ui/InquiryForm.tsx`, `features/inquiry-forms/ui/InquiryComplete.tsx`, `shared/ui/Field.tsx`, `shared/ui/Textarea.tsx`
- Modify: `shared/ui/Select.tsx` (`id`, `ref`, `onBlur`, `aria-invalid`, `aria-describedby` 전달)

**Interfaces:**

- Consumes: Task 1의 스키마와 API
- Produces: `inquiryFormSchema = inquirySchema.extend({ consent, website })`, `submitInquiry(input: unknown): Promise<{ ok: true } | { ok: false; message: string }>`, `<InquiryForm />`

- [ ] 폼 스키마: `consent`는 true만 통과, `website`는 보이지 않는 스팸 확인란
- [ ] 서버 액션: 재검증 → `website`가 차 있으면 저장 없이 성공 → 한도 확인 → 저장
- [ ] `Field`·`Textarea`를 만들고 `Select`에 속성 전달을 더한다
- [ ] 훅과 폼·완료 화면을 만든다. 상태는 `useFormState`로 읽는다(React Compiler가 `form.formState`를 캐시하지 않게)

### Task 3: 라우트, 연결, 문서, 확인

**Files:**

- Create: `app/contact/page.tsx`, `views/inquiries/ui/InquiryView.tsx`
- Modify: `app/_lib/seo.ts`, `widgets/site-footers/ui/SiteFooter.tsx`, `views/legal-documents/ui/PrivacyPolicyView.tsx`, `views/legal-documents/ui/TermsView.tsx`, `docs/architecture.md`, `docs/patterns.md`, `docs/commands.md`

- [ ] 라우트와 푸터 링크, sitemap 경로를 잇는다
- [ ] 방침에 수집 항목·1년 보관·계정과 별개임을, 약관 제13조에 문의하기 화면을 더한다
- [ ] 문서를 갱신한다
- [ ] `node --test`, `pnpm lint`, `tsc --noEmit`, 변경 파일 `prettier --check`, `pnpm build`
- [ ] 모바일·데스크톱 브라우저에서 오류·전송 중·실패·성공·키보드 흐름을 확인하고 새 리뷰어에게 한 번 검토받는다
