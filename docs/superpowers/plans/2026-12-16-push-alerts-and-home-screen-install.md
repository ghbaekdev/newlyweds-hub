# 공고 알림(웹 푸시)과 홈 화면 설치 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 저장한 공고의 일정과 내 조건에 맞는 새 공고를 웹 푸시로 알리고, 아이폰에서도 받을 수 있게 홈 화면 설치를 지원한다.

**Architecture:** 보낼 알림은 발송 시점에 순수 함수(`planAlerts`)로 계산하고, 발송 기록 테이블의 기본 키로 중복을 막는다. 조건 일치와 날짜는 캘린더의 `toCalendarNotices`를 그대로 쓴다. Muse 예약 하나가 사이트 주소를 차례로 불러 동기화 → 정리 → 발송을 하고, Supabase `pg_cron`이 19:00에 발송을 한 번 더 부른다.

**Tech Stack:** Next.js 16.4, Supabase(RLS, `pg_cron`, `pg_net`, Vault), `web-push` 4.0.0 + `@types/web-push` 3.6.4, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-16-push-alerts-and-home-screen-install-design.md`

## Global Constraints

- 날짜는 모두 한국 시각. 발송은 08:00 이상 21:00 미만에만 한다.
- 한 사람에게 하루에 종류별로 한 통.
- 서비스 워커에 `fetch` 핸들러를 두지 않는다. 알림을 켤 때만 등록한다.
- `VAPID_PUBLIC_KEY`가 없으면 알림 관련 화면을 전혀 그리지 않는다. 방침 시행일 전에 코드를 배포해 둘 수 있게 하는 스위치다.
- 이름 `내집알림`, 테마 색 `#3662E3`, 배경 `#ffffff`.
- 알림과 화면 문구는 `~해요` 말투. 알림에 광고·홍보 문구를 넣지 않는다.
- `lib`의 순수 함수는 실행 시 import를 상대 경로 + `.ts`로 쓴다(`node --test`가 읽는다). `@/`는 `import type`에만 쓴다.
- 새 환경변수: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `ALERTS_SEND_TOKEN`, `GITHUB_ACTIONS_TOKEN`. 값은 로그와 응답에 남기지 않는다.
- 마이그레이션은 사용자가 Supabase SQL Editor에서 적용한다. `supabase db push`를 쓰지 않는다.

## Review Focus

- 정정으로 대표 slug가 바뀌거나 카탈로그 분양이 나중에 청약홈 공고와 묶임 → 이미 알린 공고를 새 공고로 다시 알리지 않는다 (Task 3 테스트).
- 기기가 꺼져 있다가 밤에 켜짐 → 푸시 서비스가 보관하던 알림이 밤에 뜨지 않는다. TTL을 21:00까지로 준다 (Task 4 테스트).
- 화면을 열 때 인증 서버가 잠깐 응답하지 않음 → 로그아웃으로 오해해 구독을 풀지 않는다 (Task 5 테스트).
- 모든 기기에서 알림을 껐다가 몇 주 뒤 다시 켬 → 그동안의 공고가 한꺼번에 오지 않는다 (Task 2 SQL, Task 5 확인).
- 구독 엔드포인트에 임의의 주소를 넣음 → 서버가 그 주소로 요청하지 않는다 (Task 2 테스트).

## 파일 구조

| 위치                                                                                     | 책임                                                                |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `entities/push-alerts/model/types.ts`                                                    | `AlertKind`, 설정·구독·발송 기록 타입                               |
| `entities/push-alerts/lib/`                                                              | 구독 검증, 발송 시각·TTL                                            |
| `entities/push-alerts/api/`                                                              | 본인 설정·구독 읽고 쓰기, 발송용 조회·기록·전송                     |
| `features/push-alerts/lib/`                                                              | 보낼 알림 계산, 문구, 기기 환경 판별                                |
| `features/push-alerts/model/`                                                            | 서버 액션, 기기 구독 훅, 발송 실행                                  |
| `features/push-alerts/ui/`                                                               | 설정 화면, 환경별 안내, 저장 뒤 권유, 구독 주인 확인, 로그아웃 버튼 |
| `public/sw.js`                                                                           | `push`, `notificationclick`                                         |
| `app/api/alerts/send`, `app/api/alerts/device`, `app/api/housing/muse/daily`, `.../sync` | 발송, 구독 주인 확인, Muse 하루 작업                                |

---

### Task 1: 홈 화면 설치

**Files:**

- Create: `app/manifest.ts`, `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (`~/Desktop`의 같은 이름 파일을 복사), `public/icons/badge-96.png`
- Modify: `app/layout.tsx`, `features/notice-sharing/ui/ShareNoticeButton.tsx`

- [ ] **Step 1:** 아이콘 세 장을 복사한다. `badge-96.png`는 `public/brand/logo-symbol.svg`로 만든다: 96×96 투명 배경, 집과 점은 흰색, 종은 투명하게 뚫는다. 헤드리스 브라우저로 그려 저장하고 새 패키지를 넣지 않는다. 어두운 배경에 얹은 미리보기를 사용자에게 보여준다.
- [ ] **Step 2:** `app/manifest.ts`를 만든다. `id: '/'`, `start_url: '/'`, `name`·`short_name`은 `brand.name`, `description`은 `brand.description`, `lang: 'ko'`, `display: 'standalone'`, 색은 Global Constraints대로. 마스커블 아이콘만 `purpose: 'maskable'`.
- [ ] **Step 3:** `app/layout.tsx`에 `export const viewport: Viewport = { themeColor: '#3662E3', viewportFit: 'cover' }`와 `metadata.appleWebApp = { capable: true, title: siteName, statusBarStyle: 'default' }`를 넣는다.
- [ ] **Step 4:** 공유 실패 문구를 `링크를 복사하지 못했어요. 다시 시도해 주세요.`로 바꾼다. 공고 공유 설계 문서의 같은 문구도 고친다.
- [ ] **Step 5:** 확인. `pnpm dev`에서 `curl -s localhost:3000/manifest.webmanifest`가 위 값을 돌려주고, 첫 화면 `<head>`에 `viewport-fit=cover`, `theme-color`, manifest 링크가 있다. 휴대폰 너비로 탭 바, 지도 시트, 로그인, 내 조건 화면 아래쪽을 캡처해 바꾸기 전과 비교한다. 로그인(X), 내 조건(뒤로), 지도(뒤로)는 이미 돌아가는 버튼이 있어 더 넣지 않는다.
- [ ] **Step 6:** 커밋 `feat(pwa): make the site installable to the home screen`

### Task 2: 테이블과 entity

**Files:**

- Create: `supabase/migrations/20261216000000_push_alerts.sql`, `entities/push-alerts/model/types.ts`, `entities/push-alerts/lib/parsePushSubscription.ts` + `.test.mjs`, `entities/push-alerts/api/getAlertSettings.ts`, `setAlertKind.ts`, `registerPushSubscription.ts`, `removePushSubscription.ts`

**Interfaces (Produces):**

```ts
export const AlertKind = { OPENS: 'opens', CLOSES: 'closes', WINNERS: 'winners', MATCHES: 'matches' } as const;
export type AlertSettings = Record<AlertKind, boolean> & { matches_enabled_on: string };
export type PushDevice = { endpoint: string; p256dh: string; auth: string };
export type SentAlert = { notice_slug: string; kind: AlertKind; target_on: string; sent_at: string };
/** 새 공고 알림의 기준 날짜 고정값 */
export const MATCH_TARGET_ON = '1970-01-01';

parsePushSubscription(value: unknown): PushDevice | null   // PushSubscription.toJSON() 모양을 받는다
getAlertSettings(userId: string): Promise<AlertSettings | null>
setAlertKind(userId: string, kind: AlertKind, enabled: boolean): Promise<void>
registerPushSubscription(device: PushDevice): Promise<void>   // rpc
removePushSubscription(endpoint: string): Promise<void>       // 관리자 클라이언트. 엔드포인트를 아는 기기만 부를 수 있다
```

- [ ] **Step 1:** `parsePushSubscription` 테스트. 통과: `https://fcm.googleapis.com/…`, `https://updates.push.services.mozilla.com/…`, `https://web.push.apple.com/…`, `https://wns2-….notify.windows.com/…`. `null`: `http://`, `https://example.com/…`, `https://fcm.googleapis.com.evil.com/…`, 사용자 정보나 포트가 든 주소, 2,048자 초과, `keys.p256dh`·`keys.auth` 누락 또는 base64url이 아닌 값.
- [ ] **Step 2:** 실패 확인 → 호스트 허용 목록(정확히 같거나 `.` + 이름으로 끝남)으로 구현 → `node --test entities/push-alerts/lib/*.test.mjs` 통과.
- [ ] **Step 3:** 마이그레이션을 쓴다.
  - `push_subscriptions`: `endpoint text primary key`, `user_id`, `p256dh`, `auth`, `created_at`, `last_success_at`. `user_id` 인덱스.
  - `alert_settings`: `user_id` 기본 키, `opens`·`closes`·`winners`·`matches boolean not null default true`, `consented_at timestamptz not null`, `matches_enabled_on date not null`.
  - `alert_deliveries`: `user_id`, `notice_slug`, `kind`(check), `target_on date`, `sent_at timestamptz default now()`. 네 열(`user_id, notice_slug, kind, target_on`)이 기본 키.
  - 세 테이블 모두 `user_id … references auth.users (id) on delete cascade`, RLS 켬, `public`·`anon`·`authenticated` 권한 회수.
  - `alert_settings`는 `authenticated`에 `select`, `update (opens, closes, winners, matches, matches_enabled_on)`만 준다. 정책은 `saved_housing_notices`와 같은 조건(본인 + `is_active_service_account()`). 구독과 발송 기록은 `authenticated`에 아무 권한도 주지 않는다.
  - `service_role`에 새 세 테이블의 `select, insert, update, delete`와 `saved_housing_notices`, `household_profiles`의 `select`를 준다.
  - `public.register_push_subscription(p_endpoint text, p_p256dh text, p_auth text)`: `security definer`, `search_path = ''`, `authenticated`만 실행. 활성 계정이 아니면 예외. 한 트랜잭션에서 ① 이 사용자에게 구독이 있었는지 보고 ② 같은 엔드포인트 행을 지우고(주인이 달라도) ③ 새로 넣고 ④ 설정이 없으면 기본값으로 만들고, 있는데 ①이 거짓이면 `consented_at`과 `matches_enabled_on`을 지금(한국 날짜)으로 바꾼다.
  - `account_private.withdrawals`에 `after insert` 트리거를 걸어 그 사용자의 구독을 모두 지운다. 탈퇴 처리가 끝나기 전에도 알림이 가지 않는다.
- [ ] **Step 4:** api 함수를 만든다. `setAlertKind`는 `matches`를 켤 때 `matches_enabled_on`도 `koreanToday(Date.now())`로 바꾼다. 이미 켜져 있으면 날짜를 바꾸지 않는다.
- [ ] **Step 5:** `npx tsc --noEmit` 통과. 커밋 `feat(alerts): add push subscription and alert settings storage`
- [ ] **Step 6 (사용자):** SQL Editor에서 마이그레이션을 적용한다. Task 5의 브라우저 확인 전까지 필요하다. 그 전에는 SQL이 실행으로 검증되지 않은 상태다.

### Task 3: 보낼 알림 계산

**Files:**

- Create: `features/push-alerts/lib/toAlertNotices.ts`, `planAlerts.ts`, `alertMessage.ts`와 각 `.test.mjs`
- Modify: `features/notice-calendar/lib/toCalendarNotices.ts` + 테스트

**Interfaces:**

```ts
// toCalendarNotices의 Input에 더한다. 기본 false. true면 수도권 밖 임대도 남긴다.
everyRegion?: boolean;

type AlertNotice = {
  key: string; href: string; title: string;
  opensOn: string | null; closesOn: string | null; winnersOn: string | null; announcedOn: string | null;
  saved: boolean; matches: boolean;
  datesReliable: boolean;  // 정정 확인 중이면 false
  detailReady: boolean;    // 임대는 currentHousingDetail이 있음, 분양은 항상 true
};
toAlertNotices(input: { catalog; facts; snapshot; household; saved: { notice_slug: string }[]; now: number }): AlertNotice[]
currentNoticeKeys(catalog, snapshot): (slug: string) => string   // toAlertNotices.ts에서 함께 export

type PlannedAlert = { kind: AlertKind; items: { key: string; targetOn: string; notice: AlertNotice }[] };
planAlerts(input: { today: string; settings: AlertSettings; notices: AlertNotice[]; sent: SentAlert[]; currentKey: (slug: string) => string }): PlannedAlert[]
alertMessage(alert: PlannedAlert, today: string): { title: string; body: string; url: string; tag: string }
```

- `matches`는 캘린더의 `matchesConditions`에 두 조건을 더한다: 희망 지역이 하나 이상 있고, 임대는 수도권(`isCapitalArea`)이다. 알림을 눌러 열리는 캘린더에 그 공고가 보여야 한다.
- `currentNoticeKeys`는 `saleSaveLinks` → `indexHousingRecruitments` 순서로 지금의 키를 찾고, 없으면 그대로 돌려준다.

- [ ] **Step 1:** `toAlertNotices` 테스트(`toCalendarNotices.test.mjs`의 표본을 쓴다): 저장한 부산 임대가 남고 `matches`는 false / 희망 지역이 비면 전부 `matches: false` / 저장하지 않은 청약홈 분양도 `winnersOn`이 있음 / 정정 확인 중인 공고는 `datesReliable: false` / 취소 공고는 없음. `toCalendarNotices`의 기본 동작 테스트는 그대로 통과한다.
- [ ] **Step 2:** `planAlerts` 테스트. 오늘은 `2026-12-16`.

| 경우                                                                           | 결과                  |
| ------------------------------------------------------------------------------ | --------------------- |
| 저장, `opensOn` 12-16 또는 12-15                                               | 접수 시작             |
| 저장, `opensOn` 12-14                                                          | 없음                  |
| 저장, `opensOn` 12-15, `closesOn` 12-15                                        | 없음(이미 마감)       |
| 저장, `closesOn` 12-19, 12-18, 12-17                                           | 마감 임박             |
| 저장, `closesOn` 12-20, 12-16                                                  | 없음                  |
| 저장한 분양, `winnersOn` 12-16 또는 12-15                                      | 당첨자 발표           |
| `datesReliable: false`                                                         | 일정 알림 없음        |
| 저장하지 않음                                                                  | 일정 알림 없음        |
| `matches`, 접수 중이거나 예정, `announcedOn` ≥ `matches_enabled_on`, 상세 있음 | 새 공고               |
| 위와 같고 상세 없음, `announcedOn` 12-15 / 12-14                               | 없음 / 새 공고        |
| `announcedOn`이 `matches_enabled_on`보다 앞섬, 또는 null                       | 새 공고 없음          |
| 종류를 끔                                                                      | 그 종류 없음          |
| 같은 키·종류·기준 날짜가 발송 기록에 있음                                      | 없음                  |
| `closesOn`이 바뀌어 기준 날짜가 다름                                           | 다시 마감 임박        |
| 발송 기록의 slug가 예전 slug이고 `currentKey`가 지금 키로 바꿔 줌              | 없음                  |
| 오늘(한국 날짜) 같은 종류를 보낸 기록이 있음                                   | 그 종류 전체 없음     |
| `sent_at`이 `2026-12-15T16:00:00Z`(한국 12-16)                                 | 오늘 보낸 것으로 본다 |

새 공고의 "접수 중이거나 예정"은 `closesOn >= today` 또는 `opensOn > today`다. 마감 임박은 마감이 가까운 순, 새 공고는 게시일이 늦은 순으로 담는다.

- [ ] **Step 3:** `alertMessage` 테스트.

| 종류        | 한 건 제목 / 본문                                                                        | `url`       |
| ----------- | ---------------------------------------------------------------------------------------- | ----------- |
| 접수 시작   | `접수 시작 · {공고명}` / `12월 16일(수)부터 접수해요`                                    | 공고 `href` |
| 마감 임박   | `마감 3일 전 · {공고명}`, 하루 남으면 `내일 마감 · {공고명}` / `12월 19일(토) 접수 마감` | 공고 `href` |
| 당첨자 발표 | `당첨자 발표 · {공고명}` / `12월 16일(수) 발표예요. 청약홈에서 확인해 주세요`            | 공고 `href` |
| 새 공고     | `새 공고 · {공고명}` / `내 조건과 맞는지 확인해 보세요`                                  | 공고 `href` |

세 건이면 제목은 `{첫 공고의 한 건 제목} 외 2건`. 일정 알림 본문은 `관심 공고에서 확인해 주세요`, `url`은 `/my-page?tab=saved`. 새 공고 본문은 `캘린더에서 확인해 주세요`, `url`은 `/calendar?conditions=on`. `tag`는 종류와 오늘 날짜(`closes-2026-12-16`).

- [ ] **Step 4:** 실패 확인 → 구현 → `node --test 'features/push-alerts/lib/*.test.mjs' 'features/notice-calendar/lib/*.test.mjs'` 통과.
- [ ] **Step 5:** 커밋 `feat(alerts): work out which alerts each person should get`

### Task 4: 발송

**Files:**

- Create: `entities/push-alerts/lib/sendWindow.ts` + `.test.mjs`, `entities/push-alerts/api/getAlertRecipients.ts`, `getAlertInput.ts`, `claimAlerts.ts`, `releaseAlerts.ts`, `sendPush.ts`, `features/push-alerts/model/deliverAlerts.ts` + `.test.mjs`, `features/push-alerts/model/sendAlerts.ts`, `app/api/alerts/send/route.ts`, `entities/household-profiles/lib/toHouseholdProfile.ts`
- Modify: `package.json`, `entities/household-profiles/api/getHouseholdProfile.ts`(행 변환을 `toHouseholdProfile`로 옮겨 함께 쓴다), `entities/sale-notices/api/getSaleSnapshot.ts`(`getSaleSnapshot(fresh = false)`, `getMyhomeCatalog`와 같은 방식)

**Interfaces:**

```ts
sendWindow(now: number): { open: boolean; ttl: number }   // ttl = 한국 시각 21:00까지 남은 초
getAlertRecipients(): Promise<{ userId: string; devices: PushDevice[] }[]>
getAlertInput(userId): Promise<{ settings: AlertSettings; saved: { notice_slug: string }[]; household: HouseholdProfile | null; sent: SentAlert[] } | null>
claimAlerts(userId, kind, items: { key; targetOn }[]): Promise<{ key; targetOn }[]>   // 새로 들어간 행만
releaseAlerts(userId, kind, items): Promise<void>
PushResult = { DELIVERED: 'delivered', GONE: 'gone', FAILED: 'failed' } as const
sendPush(device: PushDevice, message, ttl: number): Promise<PushResult>

type DeliveryPorts = { claim; release; send; removeDevice; markDelivered };   // 위 함수들과 같은 모양
deliverAlerts(userId, devices, alerts: PlannedAlert[], today, ttl, ports: DeliveryPorts): Promise<{ sent: number; skipped: number; failed: number; removedDevices: number }>
sendAlerts(now: number): Promise<{ sent; skipped; failed; removedDevices; users } | { skippedReason: 'quiet_hours' }>
```

- [ ] **Step 1:** `pnpm add web-push@4.0.0`, `pnpm add -D @types/web-push@3.6.4`. 타입이 4.0.0의 `sendNotification` 옵션과 맞는지 `npx tsc --noEmit`으로 본다.
- [ ] **Step 2:** `sendWindow` 테스트. 한국 시각 07:59 닫힘, 08:00 열림, 20:59 열림에 `ttl` 60, 21:00 닫힘, 17:00에 `ttl` 14400.
- [ ] **Step 3:** `deliverAlerts` 테스트(가짜 ports).
  - 두 기기 중 하나만 성공 → `sent: 1`, `release`를 부르지 않는다.
  - 모두 `FAILED` → `release`를 같은 항목으로 부르고 `failed: 1`.
  - 모두 `GONE` → 기기를 지우고 `release`를 부른다.
  - 첫 종류에서 `GONE`인 기기에는 다음 종류를 보내지 않는다.
  - `claim`이 빈 배열 → 보내지 않고 `skipped: 1`.
  - 세 건 중 `claim`이 두 건만 돌려줌 → 문구가 두 건 기준(`외 1건`).
- [ ] **Step 4:** 실패 확인 → 구현 → 테스트 통과.
- [ ] **Step 5:** api 함수를 만든다.
  - `getAlertRecipients`는 1,000행 제한에 걸리지 않게 `range`로 끝까지 읽는다.
  - `getAlertInput`의 발송 기록은 최근 180일만 읽는다. 설정이 없으면 null.
  - `claimAlerts`는 `upsert(…, { ignoreDuplicates: true }).select()`.
  - `sendPush`는 `urgency: 'normal'`, `timeout: 10_000`, 주체 `mailto:` + `brand.contactEmail`. 404·410은 `GONE`, 그 밖의 오류는 `FAILED`. 로그에 엔드포인트와 키를 남기지 않는다.
- [ ] **Step 6:** `sendAlerts`: 시각이 닫혔으면 바로 끝낸다. 카탈로그·상세·분양은 `fresh`로 읽고, 카탈로그가 없거나 `verificationUnavailable`이면 던진다. `web-push`의 VAPID 설정은 실제로 보낼 때 읽어, 키가 없어도 켠 사용자가 없으면 `sent: 0`으로 끝난다. 사용자를 10명씩 처리하고, 한 사람의 실패는 기록만 하고 다음 사람으로 넘어간다.
- [ ] **Step 7:** `POST /api/alerts/send`: `HOUSING_MUSE_TOKEN`과 `ALERTS_SEND_TOKEN` 중 하나와 맞으면 통과, 둘 다 없으면 503, 틀리면 401. `maxDuration = 300`, `no-store`. 오류는 `museFailure`와 같은 문구의 503.
- [ ] **Step 8:** 확인. 토큰 없이 401. 맞는 토큰으로 켠 사용자가 없을 때 `{"sent":0,…}`.
- [ ] **Step 9:** 커밋 `feat(alerts): send due alerts over web push`

### Task 5: 서비스 워커와 기기 구독

**Files:**

- Create: `public/sw.js`, `features/push-alerts/lib/serviceWorker.test.mjs`, `features/push-alerts/lib/pushEnvironment.ts` + `.test.mjs`, `features/push-alerts/lib/deviceOwnership.ts` + `.test.mjs`, `features/push-alerts/model/alertActions.ts`(서버 액션), `features/push-alerts/model/usePushDevice.ts`, `features/push-alerts/ui/PushOwnerCheck.tsx`, `features/push-alerts/ui/SignOutButton.tsx`, `app/api/alerts/device/route.ts`, `entities/push-alerts/api/getDeviceOwner.ts`
- Modify: `next.config.ts`, `proxy.ts`, `app/layout.tsx`, `views/my-pages/ui/MyPageView.tsx`

**Interfaces:**

```ts
PushEnvironment = { READY, NEEDS_INSTALL, IN_APP_BROWSER, BLOCKED, UNSUPPORTED }   // const 객체
pushEnvironment(input: { userAgent: string; maxTouchPoints: number; standalone: boolean; hasPush: boolean; permission: NotificationPermission | null }): PushEnvironment
DeviceOwnership = { KEEP: 'keep', DROP: 'drop' } as const
deviceOwnership(input: { ownerId: string | null; userId: string | null; authError: { name: string; status?: number } | null }): DeviceOwnership
enableAlerts(subscription: unknown): Promise<string>           // '' 또는 오류 문구
changeAlertKind(kind: AlertKind, enabled: boolean): Promise<string>
usePushDevice(publicKey: string): { environment: PushEnvironment | null; subscribed: boolean | null; pending: boolean; enable(): Promise<string>; disable(): Promise<string> }
```

- [ ] **Step 1:** `pushEnvironment` 테스트. 카카오톡(`KAKAOTALK`), 네이버 앱(`NAVER(inapp`), 인스타그램·페이스북·라인 UA → `IN_APP_BROWSER`(아이폰이어도 먼저) / 아이폰 사파리와 크롬(설치 전) → `NEEDS_INSTALL` / `Macintosh` + `maxTouchPoints: 5` → `NEEDS_INSTALL` / 아이폰 설치 앱 → `READY` / 푸시 없음 → `UNSUPPORTED` / 권한 `denied` → `BLOCKED` / 안드로이드·데스크톱 크롬 → `READY`.
- [ ] **Step 2:** `deviceOwnership` 테스트. 주인 = 사용자 → `KEEP` / 다름 → `DROP` / 세션 없음(`AuthSessionMissingError`) → `DROP` / 주인 행 없음 → `DROP` / `AuthRetryableFetchError`이거나 상태가 500 이상 → `KEEP`.
- [ ] **Step 3:** `sw.js` 테스트(`node:vm`에 가짜 `self`): `push`가 `showNotification(title, { body, tag, icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', data: { url } })`을 부른다 / `notificationclick`이 알림을 닫고, 열린 창이 있으면 `focus` 뒤 `navigate`, `navigate`가 실패하거나 창이 없으면 `openWindow` / 다른 출처의 `url`은 `/`로 바꾼다 / `fetch` 리스너가 없다.
- [ ] **Step 4:** 실패 확인 → 구현 → 테스트 통과.
- [ ] **Step 5:** `next.config.ts`의 `headers()`에 `/sw.js` → `Cache-Control: no-cache, no-store, must-revalidate`. 등록은 `register('/sw.js', { scope: '/', updateViaCache: 'none' })`.
- [ ] **Step 6:** `usePushDevice`. `enable()`은 누른 직후 `Notification.requestPermission()`을 먼저 부르고(사파리는 사용자 동작 안에서만 허용한다) 등록 → 구독 → `enableAlerts` 순서로 한다. 서버 저장이 실패하면 구독을 푼다. 이미 있는 구독의 키가 다르면 풀고 다시 구독한다. `disable()`은 이 기기만 푼다.
- [ ] **Step 7:** `POST /api/alerts/device` 본문 `{ endpoint, release?: true }`. `origin`이 `getAuthSiteUrl()`과 다르면 403. `release`면 행을 지운다. 아니면 `deviceOwnership` 결과를 돌려주고 `DROP`이면 행도 지운다. `proxy.ts`의 `matcher`에 이 주소를 더해 만료된 세션이 먼저 갱신되게 한다.
- [ ] **Step 8:** `PushOwnerCheck`를 `app/layout.tsx`에 둔다. 서비스 워커 등록과 구독이 모두 있을 때만 화면을 열 때 한 번 묻고, `drop`이면 구독을 푼다. 요청이 실패하면 아무것도 하지 않는다.
- [ ] **Step 9:** 마이페이지 로그아웃 폼을 `SignOutButton`으로 바꾼다. 구독이 있으면 `release`와 구독 해제를 하고 폼을 보낸다. 2초를 넘기면 기다리지 않고 보낸다.
- [ ] **Step 10:** 커밋 `feat(alerts): subscribe devices and keep alerts with their owner`

### Task 6: 알림 화면

**Files:**

- Create: `features/push-alerts/ui/AlertSettingsPanel.tsx`, `PushEnvironmentGuide.tsx`, `AlertOffer.tsx`, `features/push-alerts/lib/noticeSavedEvent.ts`
- Modify: `views/my-pages/ui/MyPageTabs.tsx`, `MyPageView.tsx`, `MyPageLoading.tsx`, `app/my-page/(overview)/page.tsx`, `features/saved-housing-notices/ui/SaveNoticeButton.tsx`, `app/layout.tsx`, `views/service-guides/ui/UsageGuideView.tsx`, `app/guide/page.tsx`

- [ ] **Step 1:** 마이페이지 세 번째 탭 `알림`. `?tab=account|saved|alerts`로 처음 탭을 고르고, 모르는 값은 `account`. `VAPID_PUBLIC_KEY`가 없으면 탭을 빼고 `?tab=alerts`도 `account`로 본다.
- [ ] **Step 2:** `AlertSettingsPanel`.
  - 위: 이 기기에서 알림 켜기·끄기. 켜기 버튼 아래에 `켜면 관심 공고 일정과 조건에 맞는 새 공고 알림을 받는 데 동의해요. 언제든 끌 수 있어요.`와 개인정보처리방침 링크.
  - 아래: 종류별 스위치 네 개. 설정이 있을 때만 보인다. 실패하면 되돌리고 토스트로 알린다.
  - 희망 지역이 없으면 새 공고 스위치를 비활성으로 두고 `/my-page/conditions` 링크를 보여준다.
- [ ] **Step 3:** `PushEnvironmentGuide`. `NEEDS_INSTALL`은 `공유 → 홈 화면에 추가 → 설치한 앱 열기 → 한 번 더 로그인 → 마이페이지의 알림에서 켜기` 다섯 단계. `IN_APP_BROWSER`는 `Safari나 Chrome에서 열어 주세요`와 주소 복사 버튼. `BLOCKED`는 브라우저 설정에서 푸는 법, `UNSUPPORTED`는 지원하지 않는다는 안내.
- [ ] **Step 4:** `AlertOffer`. `SaveNoticeButton`은 저장에 성공하면 `noticeSavedEvent`만 보내고 알림을 모른다. `AlertOffer`가 받아 설정이 없는 계정인지 서버 액션으로 묻고 `마감 전에 알려드릴까요?`를 띄운다. `켜기`는 `READY`면 바로 `enable()`, 아니면 그 자리에서 안내를 보여준다. 닫거나 켜면 `localStorage`에 남겨 이 브라우저에서 다시 묻지 않는다.
- [ ] **Step 5:** 이용 가이드에 `guide-alerts`(알림 받기)를 `guide-saved` 다음에 넣고 목차에도 더한다. 홈 화면 설치 단계는 아이폰이면서 설치 앱이 아닐 때만 그린다.
- [ ] **Step 6:** 브라우저 확인(마이그레이션 적용 뒤, 시험용 VAPID 키로). 데스크톱 크롬에서 켜기 → `POST /api/alerts/send` → 알림 표시 → 눌러 공고로 이동 / 두 번째 호출은 `sent: 0` / 로그아웃 뒤 구독 행 없음 / 모든 기기에서 껐다가 켜면 `matches_enabled_on`이 오늘 / 저장 권유가 닫은 뒤 다시 안 뜸 / 카카오톡·아이폰 UA로 안내가 맞게 나옴 / 키보드로 탭과 스위치 조작 / 키가 없으면 탭·권유·가이드 구역이 없음.
- [ ] **Step 7:** 커밋 `feat(alerts): let people turn alerts on and choose kinds`

### Task 7: Muse 하루 작업

**Files:**

- Create: `entities/housing-notices/data/muse-daily.md`, `entities/housing-notices/api/startNoticeSync.ts`, `getNoticeSyncStatus.ts`, `entities/housing-notices/lib/noticeSyncStatus.ts` + `.test.mjs`, `app/api/housing/muse/daily/route.ts`, `app/api/housing/muse/sync/route.ts`, `supabase/migrations/20261216000100_alert_backup_schedule.sql`
- Modify: `entities/housing-notices/api/getMuseTaskInstructions.ts`(파일 이름을 받는다), `next.config.ts`(`outputFileTracingIncludes`에 `daily`), `.github/workflows/myhome-sync.yml`의 주석, `.env.example`

**Interfaces:**

```ts
NoticeSyncStatus = { RUNNING: 'running', SUCCEEDED: 'succeeded', FAILED: 'failed' } as const
noticeSyncStatus(run: { status: string; conclusion: string | null } | undefined): NoticeSyncStatus
startNoticeSync(): Promise<void>
getNoticeSyncStatus(): Promise<NoticeSyncStatus>
```

- [ ] **Step 1:** `noticeSyncStatus` 테스트. `completed` + `success` → `succeeded`, `completed` + 그 밖(`failure`, `cancelled`, `timed_out`) → `failed`, `queued`·`in_progress`·`waiting`·`pending` → `running`, 실행이 없음 → `failed`.
- [ ] **Step 2:** 실패 확인 → 구현 → 통과. GitHub API는 `ghbaekdev/zipalim`의 `myhome-sync.yml`. 시작은 `POST …/dispatches`에 `{ ref: 'main' }`, 상태는 `GET …/runs?branch=main&per_page=1`.
- [ ] **Step 3:** `sync` 주소. `POST`는 지금 상태가 `running`이면 새로 띄우지 않고, 어느 쪽이든 `{ status: 'running' }`. `GET`은 `{ status }`. 둘 다 `rejectMuseRequest`로 막는다. `daily`는 `{ instructions, syncUrl, queueUrl, alertsUrl }`.
- [ ] **Step 4:** `muse-daily.md`는 설계 문서의 "하루 작업 지시문" 초안을 그대로 쓴다. 첫 상태 확인 전에 1분을 기다리는 문장을 빼지 않는다. 방금 띄운 실행이 GitHub 목록에 뜨기까지 몇 초 걸려, 바로 읽으면 지난번 결과를 보게 된다.
- [ ] **Step 5:** 예비 발송 마이그레이션. `pg_net`을 켜고 `cron.schedule('zipalim-alert-backup', '0 10 * * *', …)`(한국 19:00)로 `net.http_post`를 부른다. 주소 `https://zipalim.app/api/alerts/send`, 토큰은 Vault의 `alerts_send_token`에서 읽고 SQL 파일에 적지 않는다. `timeout_milliseconds`는 60000.
- [ ] **Step 6:** 확인. 로컬에서 토큰으로 `GET /api/housing/muse/daily`가 네 값을 돌려주고 토큰 없이는 401, `GET …/sync`가 최근 실행 상태와 같다. `POST …/sync`는 운영 수집을 실제로 돌리므로 사용자에게 물은 뒤 한 번만 부른다. `pnpm build` 뒤 `.next`의 `daily` 추적 파일에 `muse-daily.md`가 있다.
- [ ] **Step 7:** 커밋 `feat(muse): run sync, details and alerts as one daily job`

### Task 8: 약관·방침, 문서, 전체 확인

**Files:** Modify `views/legal-documents/ui/PrivacyPolicyView.tsx`, 이용약관 view, `docs/commands.md`, `docs/architecture.md`, `docs/state-management.md`

- [ ] **Step 1:** 방침 초안.
  - 수집 항목에 `알림 (선택)`: 푸시 구독 주소와 암호화 키, 알림 종류별 설정, 동의 시각, 보낸 알림 기록 / 관심 공고 일정과 조건에 맞는 새 공고 알림.
  - 보유 기간: 구독은 알림을 끄거나 로그아웃할 때까지, 나머지는 탈퇴 때까지.
  - 국외 이전: 브라우저에 따라 Google·Apple·Mozilla·Microsoft의 푸시 서비스로 구독 주소와 암호화된 알림 내용이 전송된다.
  - 전화번호를 수집하지 않는다는 문장은 그대로 둔다.
- [ ] **Step 2:** 약관 제4조에 알림 기능, 제5조에 알림이 늦거나 오지 않을 수 있으니 마감은 공식 공고에서 확인하라는 문장을 넣는다.
- [ ] **Step 3 (사용자):** 문구와 시행일을 확정한다. 지금 방침은 바꿀 때 7일 전, 수집 항목처럼 영향이 큰 변경은 30일 전에 알린다고 적고 있다. 시행일 전에는 `VAPID_PUBLIC_KEY`를 운영에 넣지 않는다.
- [ ] **Step 4:** `docs/commands.md`에 환경변수 네 개, VAPID 키 만드는 명령(`pnpm exec web-push generate-vapid-keys`), 새 Muse 예약 문장, 새 하루 순서, 아래 배포 순서를 적는다. Muse 08:00과 "다음 날 아침에 정리한다"는 설명을 지운다. `docs/architecture.md`에 `push-alerts` 도메인과 경로를 더한다.
- [ ] **Step 5:** 전체 확인. `node --test`로 저장소의 모든 `*.test.mjs`, `npx tsc --noEmit`, `pnpm lint`, `pnpm format:check`, `pnpm build`.
- [ ] **Step 6:** 커밋 `docs: describe push alerts and the daily job`

## 배포 순서

1. (사용자) `20261216000000_push_alerts.sql` 적용.
2. (사용자) Vercel에 `VAPID_PRIVATE_KEY`, `ALERTS_SEND_TOKEN`, `GITHUB_ACTIONS_TOKEN`(이 저장소만, Actions 읽기·쓰기) 등록. `VAPID_PUBLIC_KEY`는 아직 넣지 않는다.
3. 배포. 홈 화면 설치와 바뀐 방침이 공개되고 알림 화면은 숨어 있다.
4. (사용자) `GET /api/housing/muse/daily` 응답을 확인하고 새 예약 문장을 Muse에 보낸다. 공개 키가 없어도 발송 주소는 `sent: 0`을 돌려줘야 한다.
5. (사용자) Vault에 `alerts_send_token`을 만들고 `20261216000100_alert_backup_schedule.sql` 적용.
6. (사용자) 시행일에 `VAPID_PUBLIC_KEY`를 넣고 다시 배포.
7. (사용자) 설계 문서의 "배포 뒤 실기기로 확인할 것"을 본다. 아이폰 설치 앱의 로그인은 3번 뒤에 먼저 확인할 수 있다.
