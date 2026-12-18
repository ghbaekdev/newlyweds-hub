# 관심 공고 캘린더 연결 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 로그인한 사용자가 비공개 구독 주소 하나로 관심 공고 일정을 구글·애플·네이버 캘린더에서 보게 한다.

**Architecture:** 계정마다 무작위 값 하나를 `calendar_feeds` 테이블에 둔다. `GET /api/calendar/<값>`이 세션 없이 그 값으로 계정을 찾아, 사이트 캘린더와 같은 `toCalendarNotices` → `calendarDays().mine`으로 일정을 뽑고 iCalendar 문자열로 돌려준다. 일정 계산과 형식 변환은 순수 함수로 두고, 읽기·쓰기는 주입한 함수(ports)로 받아 `node --test`로 검사한다.

**Tech Stack:** Next.js 16.4 route handler·server action, Supabase(RLS, 관리자 키 조회), `node:crypto`, `node --test`. 새 패키지 없음.

**Spec:** `docs/superpowers/specs/2026-12-18-calendar-subscription-design.md`

## Global Constraints

- 관심 공고만 넣는다. 일정은 모두 종일 일정이고 미리 알림(`VALARM`)을 넣지 않는다.
- 캘린더 이름 `내집알림 관심 공고`. 일정 제목은 `<단계> · <공고 제목>`.
- 주소와 응답에 이름·이메일·계정 ID를 넣지 않는다.
- 데이터를 일부라도 못 불러오면 503. 빈 캘린더는 관심 공고가 정말 없을 때만 돌려준다.
- 값이 없거나 죽었으면 404. 탈퇴를 요청한 순간 행이 지워진다.
- 화면 문구는 `~해요` 말투.
- `lib`의 순수 함수는 실행 시 import를 상대 경로 + `.ts`로 쓴다(`node --test`가 읽는다). `@/`는 `import type`에만 쓴다.
- Entity API는 `server-only`, 파일당 함수 1개. Props는 `type`, 컴포넌트는 `export default function`, `useMemo`·`useCallback` 금지.
- Next.js 16은 학습한 것과 다르다. route handler·server action을 쓰기 전에 `node_modules/next/dist/docs/`의 해당 문서를 읽는다. `params`는 `await ctx.params`(`app/api/gov24/service/[id]/route.ts` 참고).
- 화면을 고치기 전에 `oil-ui` 스킬을 먼저 부른다(Task 4, 5).
- 마이그레이션은 사용자가 Supabase SQL Editor에서 적용한다. `supabase db push`를 쓰지 않는다.
- `main`에서 바로 작업하지 않는다. 브랜치 `calendar-subscription`에서 한다.

## Review Focus

- 공고 제목에 쉼표·세미콜론·역슬래시·줄바꿈이 있거나 한글로 75바이트를 넘김 → 캘린더 앱이 제목을 그대로 읽는다. 접힌 줄이 한글 한 글자를 가르지 않는다 (Task 2 테스트).
- 상세나 청약홈 공고만 못 불러온 날 → 503이고, 저장한 분양 일정이 빠진 200이 나가지 않는다 (Task 3 테스트).
- 저장한 뒤 정정되거나 청약홈 공고와 묶여 키가 바뀐 공고 → 일정이 계속 나온다 (Task 3 테스트).
- 주소 자리에 아주 긴 값, `../`, 한글, 빈 값이 옴 → DB를 조회하지 않고 404 (Task 1, 3 테스트).
- 일정이 정정돼 날짜만 바뀜 → 같은 UID로 자리를 옮긴다. 한 공고의 일정끼리 UID가 겹치지 않는다 (Task 2 테스트).

## 파일 구조

| 위치                                                    | 책임                                                           |
| ------------------------------------------------------- | -------------------------------------------------------------- |
| `supabase/migrations/20261218000100_calendar_feeds.sql` | 테이블, RLS, 탈퇴 요청 때 지우는 트리거                        |
| `entities/calendar-feeds/lib/feedToken.ts`              | 값 만들기와 모양 검사                                          |
| `entities/calendar-feeds/api/`                          | 본인 값 읽기·만들기(다시 만들기)·지우기, 값으로 관심 공고 읽기 |
| `features/calendar-feeds/lib/`                          | 일정 목록, iCalendar 문자열, 연결 링크                         |
| `features/calendar-feeds/model/`                        | 피드 조립(ports), 서버 배선, 서버 액션                         |
| `features/calendar-feeds/ui/CalendarFeedPanel.tsx`      | 마이페이지의 `캘린더 연결` 구역                                |
| `app/api/calendar/[token]/route.ts`                     | 피드 응답                                                      |

---

### Task 1: 테이블과 entity

**Files:**

- Create: `supabase/migrations/20261218000100_calendar_feeds.sql`
- Create: `entities/calendar-feeds/lib/feedToken.ts`, `feedToken.test.mjs`
- Create: `entities/calendar-feeds/api/getCalendarFeedToken.ts`, `issueCalendarFeedToken.ts`, `removeCalendarFeed.ts`, `getCalendarFeedSaved.ts`

**Interfaces (Produces):**

- `newFeedToken(): string` — `randomBytes(24).toString('base64url')`, 32자
- `isFeedToken(value: unknown): value is string` — `/^[A-Za-z0-9_-]{32}$/`
- `getCalendarFeedToken(userId: string): Promise<string | null>` — 요청 세션 클라이언트
- `issueCalendarFeedToken(userId: string): Promise<string>` — 새 값으로 upsert. 처음 연결과 다시 만들기를 함께 맡는다
- `removeCalendarFeed(userId: string): Promise<void>`
- `getCalendarFeedSaved(token: string): Promise<{ notice_slug: string }[] | null>` — 관리자 키. 값에 맞는 행이 없으면 null, 조회 오류는 throw

- [ ] **Step 1:** `feedToken.test.mjs`를 쓴다.

```js
test('만든 값은 32자이고 검사를 통과한다', () => {
  const token = newFeedToken();
  assert.equal(token.length, 32);
  assert.equal(isFeedToken(token), true);
  assert.notEqual(token, newFeedToken());
});
test('모양이 다르면 거절한다', () => {
  for (const value of [
    '',
    'a'.repeat(31),
    'a'.repeat(33),
    'a'.repeat(4000),
    '../'.repeat(11),
    '가'.repeat(32),
    `${'a'.repeat(31)}.`,
    undefined,
    null,
    1,
  ])
    assert.equal(isFeedToken(value), false);
});
```

- [ ] **Step 2:** `node --test entities/calendar-feeds/lib/*.test.mjs` → 모듈이 없어 FAIL.
- [ ] **Step 3:** `feedToken.ts`를 쓴다. 다시 실행해 PASS.
- [ ] **Step 4:** 마이그레이션을 쓴다. `20261216000000_push_alerts.sql`의 방식을 따른다.
  - `public.calendar_feeds (user_id uuid primary key references auth.users (id) on delete cascade, token text not null unique check (token ~ '^[A-Za-z0-9_-]{32}$'), created_at timestamptz not null default now())`
  - RLS를 켜고 `revoke all ... from public, anon, authenticated, service_role`.
  - `authenticated`에 `select, insert, update (token, created_at), delete`. 정책은 `for all`, `user_id = (select auth.uid()) and (select public.is_active_service_account())`.
  - `service_role`에 `select`만. `saved_housing_notices`의 `select`는 이미 있다.
  - `before insert` 트리거로 `account_private.require_active_profile_write()`.
  - `account_private.remove_withdrawing_calendar_feed()`와 `after insert on account_private.withdrawals` 트리거. `remove_withdrawing_push_subscriptions`와 같은 꼴.
- [ ] **Step 5:** api 네 개를 쓴다. 앞의 셋은 `entities/push-alerts/api/getAlertSettings.ts`처럼 `getRequestAuthClient`를, `getCalendarFeedSaved`는 `getAlertInput.ts`처럼 `createAdminClient`를 쓴다. `getCalendarFeedSaved`는 `calendar_feeds`에서 `user_id`를 찾고(없으면 null) 그 `user_id`의 `saved_housing_notices.notice_slug`를 `saved_at` 내림차순으로 읽는다. `issueCalendarFeedToken`은 `{ user_id, token: newFeedToken(), created_at: now }`를 `onConflict: 'user_id'`로 upsert하고 값을 돌려준다.
- [ ] **Step 6:** `pnpm lint`. 사용자에게 마이그레이션 SQL을 SQL Editor에서 적용해 달라고 알린다. 적용되기 전에도 Task 2, 3은 진행한다.
- [ ] **Step 7:** 커밋 `feat(calendar-feed): store one private feed address per account`

### Task 2: 일정 목록과 iCalendar

**Files:**

- Create: `features/calendar-feeds/model/types.ts`
- Create: `features/calendar-feeds/lib/feedEvents.ts`, `toICalendar.ts`, `feedLinks.ts`와 각 `.test.mjs`

**Interfaces:**

- Consumes: `calendarDays` (`features/notice-calendar/lib/calendarDays.ts`), `CalendarNotice`
- Produces:
  - `type FeedEvent = { uid: string; on: string; summary: string; description: string; url: string }` (`on`은 YYYY-MM-DD)
  - `feedEvents(notices: CalendarNotice[], origin: string): FeedEvent[]`
  - `toICalendar(input: { name: string; events: FeedEvent[]; now: number }): string`
  - `feedLinks(origin: string, token: string): { https: string; webcal: string; google: string }`

- [ ] **Step 1:** `feedEvents.test.mjs`를 쓴다. 공고 픽스처는 `calendarDays.test.mjs`의 `notice()`에 `title`, `href`, `location`을 더해 쓴다.

```js
test('저장한 공고만, 사이트 캘린더의 내 관심 공고 줄과 같게 낸다', () => {
  const events = feedEvents(
    [
      notice('rent', '2026-12-14', '2026-12-16', {
        saved: true,
        title: '행복주택',
        href: '/housing/rent',
        location: '서울 강남구',
      }),
      notice('other', '2026-12-14', '2026-12-16'),
      notice('sale', '2026-12-10', '2026-12-12', {
        saved: true,
        title: '분양',
        href: '/housing/sales/1',
        location: '',
        stages: [
          { label: '특별공급', on: '2026-12-10' },
          { label: '당첨자 발표', on: '2026-12-20' },
        ],
      }),
    ],
    'https://zipalim.app',
  );
  assert.deepEqual(
    events.map(({ on, summary }) => [on, summary]),
    [
      ['2026-12-10', '특별공급 · 분양'],
      ['2026-12-14', '접수 시작 · 행복주택'],
      ['2026-12-16', '접수 마감 · 행복주택'],
      ['2026-12-20', '당첨자 발표 · 분양'],
    ],
  );
  assert.equal(events[1].url, 'https://zipalim.app/housing/rent');
  assert.equal(events[1].description, '서울 강남구\nhttps://zipalim.app/housing/rent');
  assert.equal(events[0].description, 'https://zipalim.app/housing/sales/1');
});
test('날짜가 바뀌어도 UID는 같고, 한 공고의 일정끼리는 겹치지 않는다', () => {
  const at = (closesOn) =>
    feedEvents(
      [notice('a', '2026-12-14', closesOn, { saved: true, title: 't', href: '/h', location: '' })],
      'https://zipalim.app',
    );
  assert.equal(at('2026-12-16')[1].uid, at('2026-12-18')[1].uid);
  const same = feedEvents(
    [
      notice('a', null, null, {
        saved: true,
        title: 't',
        href: '/h',
        location: '',
        stages: [
          { label: '계약', on: '2026-12-01' },
          { label: '계약', on: '2026-12-02' },
        ],
      }),
    ],
    'https://zipalim.app',
  );
  assert.notEqual(same[0].uid, same[1].uid);
  assert.match(same[0].uid, /^[0-9a-f]{40}@zipalim\.app$/);
});
test('저장한 공고가 없으면 빈 목록', () =>
  assert.deepEqual(feedEvents([notice('a', '2026-12-14', null)], 'https://zipalim.app'), []));
```

- [ ] **Step 2:** `toICalendar.test.mjs`를 쓴다.

```js
const event = {
  uid: 'u1@zipalim.app',
  on: '2026-12-31',
  summary: '접수 마감 · 제목',
  description: '서울\nhttps://zipalim.app/h',
  url: 'https://zipalim.app/h',
};
const lines = (text) => text.split('\r\n');

test('종일 일정 하나를 낸다', () => {
  const text = toICalendar({
    name: '내집알림 관심 공고',
    events: [event],
    now: Date.UTC(2026, 11, 18, 1, 2, 3),
  });
  assert.equal(text.endsWith('END:VCALENDAR\r\n'), true);
  for (const line of [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//zipalim//calendar-feed//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:내집알림 관심 공고',
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
    'UID:u1@zipalim.app',
    'DTSTAMP:20261218T010203Z',
    'DTSTART;VALUE=DATE:20261231',
    'DTEND;VALUE=DATE:20270101',
    'SUMMARY:접수 마감 · 제목',
    'DESCRIPTION:서울\\nhttps://zipalim.app/h',
    'URL:https://zipalim.app/h',
    'TRANSP:TRANSPARENT',
  ])
    assert.equal(lines(text).includes(line), true, line);
  assert.equal(text.includes('VALARM'), false);
});
test('특수 문자를 이스케이프한다', () => {
  const text = toICalendar({ name: 'n', events: [{ ...event, summary: 'a,b;c\\d\ne' }], now: 0 });
  assert.equal(lines(text).includes('SUMMARY:a\\,b\\;c\\\\d\\ne'), true);
});
test('75바이트를 넘으면 글자를 가르지 않고 접는다', () => {
  const summary = '가'.repeat(60);
  const text = toICalendar({ name: 'n', events: [{ ...event, summary }], now: 0 });
  for (const line of lines(text)) assert.equal(Buffer.byteLength(line) <= 75, true);
  assert.equal(text.includes('\uFFFD'), false);
  assert.equal(text.replaceAll('\r\n ', '').includes(`SUMMARY:${summary}`), true);
});
test('일정이 없어도 올바른 캘린더다', () => {
  const text = toICalendar({ name: 'n', events: [], now: 0 });
  assert.equal(text.includes('BEGIN:VEVENT'), false);
  assert.equal(lines(text)[0], 'BEGIN:VCALENDAR');
});
```

- [ ] **Step 3:** `feedLinks.test.mjs`를 쓴다.

```js
test('세 가지 주소를 만든다', () => {
  const token = 'a'.repeat(32);
  assert.deepEqual(feedLinks('https://zipalim.app', token), {
    https: `https://zipalim.app/api/calendar/${token}`,
    webcal: `webcal://zipalim.app/api/calendar/${token}`,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(`webcal://zipalim.app/api/calendar/${token}`)}`,
  });
});
```

- [ ] **Step 4:** `node --test features/calendar-feeds/lib/*.test.mjs` → FAIL.
- [ ] **Step 5:** 세 함수를 쓴다.
  - `feedEvents`: `calendarDays(notices)`의 `mine`을 날짜순으로 펼친다. 같은 날은 `mine`의 순서를 지킨다. UID는 `sha1("<notice.key>\n<label>")`의 16진수 + `@zipalim.app`. 한 공고에서 같은 label이 다시 나오면 해시 입력에 `\n2`, `\n3`…을 붙인다. `description`은 `location`이 비었으면 주소만.
  - `toICalendar`: 줄 끝은 CRLF. 접기는 UTF-8 바이트로 세고 이어지는 줄은 공백 하나로 시작한다. `DTEND`는 다음 날.
- [ ] **Step 6:** 다시 실행해 PASS. `pnpm lint`.
- [ ] **Step 7:** 커밋 `feat(calendar-feed): turn saved notices into an iCalendar document`

### Task 3: 피드 조립과 응답 주소

**Files:**

- Create: `features/calendar-feeds/model/calendarFeed.ts`, `calendarFeed.test.mjs`, `loadCalendarFeed.ts`
- Create: `app/api/calendar/[token]/route.ts`

**Interfaces:**

- Consumes: Task 1의 `isFeedToken`, `getCalendarFeedSaved`. Task 2의 `feedEvents`, `toICalendar`. `toCalendarNotices`, `currentNoticeKeys`(`features/push-alerts/lib/toAlertNotices.ts`).
- Produces:
  - `type FeedPorts = { saved: (token: string) => Promise<{ notice_slug: string }[] | null>; catalog: () => Promise<MyhomeCatalog | null>; facts: () => Promise<HousingDetailRow[]>; snapshot: () => Promise<SaleSnapshot | null> }`
  - `type FeedResult = { status: 'ok'; body: string } | { status: 'not_found' } | { status: 'unavailable' }`
  - `calendarFeed(token: string, input: { now: number; origin: string }, ports: FeedPorts): Promise<FeedResult>` (`calendarFeed.ts`, `server-only` 없음)
  - `loadCalendarFeed(token: string, now: number, origin: string): Promise<FeedResult>` (`loadCalendarFeed.ts`, `server-only`, 실제 entity API를 ports로 넘긴다)

- [ ] **Step 1:** `calendarFeed.test.mjs`를 쓴다. 카탈로그·청약홈 픽스처는 `features/push-alerts/lib/toAlertNotices.test.mjs`의 것을 본뜬다. 아래 여덟 가지를 각각 한 테스트로 둔다.
  - 모양이 틀린 값(`'x'`, `'a'.repeat(4000)`) → `not_found`이고 어떤 port도 불리지 않는다.
  - `saved`가 null → `not_found`.
  - `catalog`가 null을 주거나, `verificationUnavailable: true`이거나, throw → `unavailable`.
  - `facts`가 throw → `unavailable`. `snapshot`이 null을 주거나 throw → `unavailable`.
  - `saved`가 throw → `unavailable`.
  - 저장한 수도권 밖 임대 하나 → `ok`이고 body에 `접수 시작 · <제목>`과 `X-WR-CALNAME:내집알림 관심 공고`가 있다.
  - 정정 전 slug로 저장한 분양, 청약홈 공고와 묶인 카탈로그 분양 → `ok`이고 지금 공고의 일정이 body에 있다.
  - `saved`가 `[]` → `ok`이고 body에 `BEGIN:VEVENT`가 없다.
- [ ] **Step 2:** `node --test features/calendar-feeds/model/*.test.mjs` → FAIL.
- [ ] **Step 3:** `calendarFeed.ts`를 쓴다. `isFeedToken`이 아니면 바로 `not_found`. `saved`를 먼저 읽고(null이면 `not_found`) 나머지 셋을 함께 읽는다. 어느 것이든 throw하면 `unavailable`. 공고 목록은 `toCalendarNotices({ catalog, facts, snapshot, household: null, savedSlugs: saved.map(currentKey), mapHrefs: new Map(), now, everyRegion: true })`. 정정을 기다리는 공고도 빼지 않는다.
- [ ] **Step 4:** PASS 확인.
- [ ] **Step 5:** `loadCalendarFeed.ts`를 쓴다. ports는 `getCalendarFeedSaved`, `getMyhomeCatalog()`, `getHousingDetails()`, `getSaleSnapshot()`. 캐시된 값을 쓴다(`fresh` 인자를 주지 않는다). `.catch`로 삼키지 않는다.
- [ ] **Step 6:** `route.ts`의 `GET`을 쓴다. `origin`은 `new URL(request.url).origin`. 결과별 응답:
  - `ok` → 200, `Content-Type: text/calendar; charset=utf-8`, `Content-Disposition: inline; filename="zipalim.ics"`
  - `not_found` → 404, 본문 없음
  - `unavailable` → 503, `Retry-After: 3600`, 본문 없음
  - 모두 `Cache-Control: private, no-store`, `X-Robots-Tag: noindex`. 오류는 값 없이 `console.error`로 남긴다.
- [ ] **Step 7:** 확인. `pnpm dev`에서 `curl -i localhost:3000/api/calendar/x` → 404. `curl -i localhost:3000/api/calendar/$(printf 'a%.0s' {1..32})` → 마이그레이션이 적용됐으면 404, 아니면 503. `proxy.ts`의 matcher에 이 경로를 넣지 않는다.
- [ ] **Step 8:** 커밋 `feat(calendar-feed): serve the feed at a private address`

### Task 4: 마이페이지의 캘린더 연결 구역

**Files:**

- Create: `features/calendar-feeds/model/feedActions.ts`, `features/calendar-feeds/ui/CalendarFeedPanel.tsx`
- Modify: `app/my-page/(overview)/page.tsx`

**Interfaces:**

- Consumes: Task 1의 api 셋, Task 2의 `feedLinks`
- Produces:
  - 서버 액션 `connectCalendarFeed(): Promise<string>`, `reissueCalendarFeed(): Promise<string>`, `disconnectCalendarFeed(): Promise<string>` — 성공하면 빈 문자열, 아니면 보여줄 문구(`features/push-alerts/model/alertActions.ts`와 같은 약속). 끝에 `revalidatePath('/my-page')`
  - `CalendarFeedPanel` props: `{ links: { https: string; webcal: string; google: string } | null | undefined }` — 연결 전이면 null, 불러오지 못했으면 undefined

- [ ] **Step 1:** `oil-ui` 스킬을 부른다. `AlertSettingsPanel`의 구역 모양과 간격을 그대로 따른다.
- [ ] **Step 2:** `feedActions.ts`를 쓴다. 세 액션 모두 `getCurrentAccount()`가 없으면 `다시 로그인해 주세요.`. 실패 문구는 `캘린더를 연결하지 못했어요. 다시 시도해 주세요.`, `주소를 다시 만들지 못했어요. 다시 시도해 주세요.`, `연결을 끊지 못했어요. 다시 시도해 주세요.`.
- [ ] **Step 3:** `CalendarFeedPanel.tsx`를 쓴다. 구역 `id="calendar-feed"`, 제목 `캘린더 연결`.
  - 연결 전: `관심 공고의 접수·발표·계약 일정이 내 캘린더에 들어가요.`와 `연결하기`.
  - 연결 뒤: `구글 캘린더에 추가`(`links.google`, 새 탭), `애플 캘린더에 추가`(`links.webcal`), `주소 복사`(`links.https`를 클립보드에. 성공 `주소를 복사했어요.`, 실패 `주소를 복사하지 못했어요. 다시 시도해 주세요.`).
  - 안내 세 줄: `관심 공고를 바꾸면 캘린더에도 반영돼요. 구글 캘린더는 하루쯤 걸릴 수 있어요.` / `네이버 캘린더는 PC에서 캘린더 만들기의 URL 추가에 주소를 붙여 넣어요.` / `이 주소를 아는 사람은 내 관심 공고 일정을 볼 수 있어요.`
  - `주소 다시 만들기`는 누르면 `지금 주소는 바로 쓸 수 없게 돼요. 캘린더 앱에서 예전 구독을 지우고 다시 추가해 주세요.`를 확인받는다. `연결 끊기`는 `캘린더 앱에 남은 구독은 직접 지워 주세요.`를 확인받는다. 확인 창은 `shared/ui`에 있는 것을 쓰고 `window.confirm`은 쓰지 않는다.
  - undefined면 `캘린더 연결 상태를 불러오지 못했어요.`만 보인다.
  - 결과는 `useToast`로 알린다.
- [ ] **Step 4:** `page.tsx`의 `Promise.allSettled`에 `getCalendarFeedToken(account.id)`를 더하고, `alerts`에 `AlertSettingsPanel` 다음으로 `CalendarFeedPanel`을 넣는다. `links`는 값이 있으면 `feedLinks(origin, token)`. `origin`은 `siteOrigin`(`app/_lib/seo.ts`), 없으면 `headers()`의 `host`로 만든다.
- [ ] **Step 5:** 확인(마이그레이션 적용 뒤). 로그인해 `/my-page?tab=alerts`에서 연결 → 주소 복사 → `curl -i <주소>`가 200과 `BEGIN:VCALENDAR`. 관심 공고를 하나 저장하고 다시 받아 그 공고의 `SUMMARY`가 있는지 본다. 다시 만들기 뒤 옛 주소가 404, 끊기 뒤 새 주소도 404. 휴대폰 너비와 데스크톱 너비를 캡처한다. 마이그레이션이 아직이면 확인하지 못한 것으로 보고한다.
- [ ] **Step 6:** `pnpm lint`, `pnpm format:check`. 커밋 `feat(calendar-feed): connect a calendar from my page`

### Task 5: 캘린더 화면의 입구, 문서, 마무리

**Files:**

- Modify: `views/notice-calendars/ui/NoticeCalendarView.tsx` (또는 `features/notice-calendar/ui/CalendarFilters.tsx`. `oil-ui`로 자리를 정한다)
- Modify: `docs/architecture.md`, `app/robots.ts`(이미 `/api/`를 막고 있으면 그대로)

- [ ] **Step 1:** `oil-ui` 스킬을 부른다. `/calendar`에 `내 캘린더에 연결` 링크를 둔다. 로그인했으면 `/my-page?tab=alerts#calendar-feed`, 아니면 `loginPath('/my-page?tab=alerts#calendar-feed')`. 필터 줄을 한 줄 더 늘리지 않는다.
- [ ] **Step 2:** `docs/architecture.md`의 도메인 목록에 `calendar-feeds`를 더한다. 개인정보처리방침은 고치지 않는다(새로 받는 개인정보 없음).
- [ ] **Step 3:** `node --test entities/calendar-feeds/lib/*.test.mjs features/calendar-feeds/lib/*.test.mjs features/calendar-feeds/model/*.test.mjs features/notice-calendar/lib/*.test.mjs`, `pnpm lint`, `pnpm format:check`, `pnpm build`가 모두 통과한다.
- [ ] **Step 4:** `/calendar`, `/my-page`를 열어 화면이 깨지지 않았는지 본다.
- [ ] **Step 5:** 커밋 `feat(calendar): link the calendar page to the calendar connection`
- [ ] **Step 6:** 사용자에게 넘긴다. 배포 뒤 사용자가 실제 주소로 확인할 것: 구글 캘린더(`구글 캘린더에 추가`가 URL로 추가 화면을 여는지), 애플 캘린더, 네이버 캘린더 `URL 추가`. `links.google`의 꼴이 안 맞으면 그 버튼을 `주소 복사` 안내로 바꾼다.
