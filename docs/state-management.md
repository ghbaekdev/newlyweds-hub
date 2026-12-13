# State Management

## 서버 데이터

| 경우                                    | 방법                                                                                               |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 페이지 진입 시 한 번 받으면 되는 데이터 | `page.tsx`(Server Component)에서 entity API 호출 → view에 props                                    |
| 자주 안 바뀌는 데이터                   | entity API에 `'use cache'` + `cacheLife` + `cacheTag` (`next.config.ts`의 `cacheComponents: true`) |
| 사용자가 새로 받기를 누르는 데이터      | `app/api/*/route.ts` + `features/{domain}/model/use*.ts`의 `fetch`                                 |

### 캐시 규칙

| 데이터                                    | 캐시                                                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 누구에게나 같은 데이터 (공고, 혜택 등)    | entity API에 `'use cache'` + `cacheLife` + `cacheTag`. 태그는 `entities/{domain}/model/cacheTags.ts` |
| 로그인 사용자별 데이터 (계정, 저장, 조건) | 캐시하지 않는다. 바뀌면 서버 액션에서 `revalidatePath`                                               |
| 쓰기 직전 최신 값이 필요한 경로 (Muse)    | 같은 entity API의 `fresh` 인자로 캐시를 건너뛴다                                                     |

- 데이터를 게시한 곳에서 태그를 비운다. 앱 안(route handler)에서는 `revalidateTag(tag, 'max')`, 적재 스크립트에서는 `scripts/revalidate-cache.mjs`가 `POST /api/revalidate`를 호출한다.
- 게시할 때마다 태그를 비우므로 공개 데이터는 `cacheLife('days')`로 둔다. 짧게 두면 바뀌지 않은 데이터를 Supabase에서 다시 받아 전송량만 늘어난다.
- 비우지 못해도 `cacheLife`가 끝나면 다시 받는다. 게시본을 못 읽고 로컬 사본을 돌려줄 때처럼 불완전한 결과는 짧게 둔다.
- 브라우저는 `next.config.ts`의 `experimental.staleTimes.dynamic`(60초) 동안 동적 페이지도 다시 쓴다. 탭을 오갈 때 서버에 다시 요청하지 않는다.

클라이언트 fetch 훅은 `{ data, error, isLoading, reload }`를 돌려준다. 언마운트·재요청 시 이전 응답을 버리도록 `cancelled` 플래그를 둔다.

## 클라이언트 상태

- 필터·탭 같은 화면 상태는 `useState`로 `features/{domain}/model/use*Filters.ts`에 모은다.
- 파생 값(필터 결과, 집계)은 상태로 두지 않고 렌더 중에 `features/{domain}/lib`의 순수 함수로 계산한다. `useMemo`는 쓰지 않는다 (React Compiler).

## 나중에 도입할 때

agent-builder-web과 같은 방식으로 들인다.

- 클라이언트 서버 상태가 여러 화면에서 공유되면 → React Query + `@lukemorales/query-key-factory` (`features/{domain}/config/queries.ts`, `features/{domain}/api/use*.ts`)
- 필터를 URL로 공유해야 하면 → nuqs `useQueryStates`
- 도메인 간 전역 상태가 필요하면 → Zustand (`shared/store/` 또는 `features/{domain}/model/`)
