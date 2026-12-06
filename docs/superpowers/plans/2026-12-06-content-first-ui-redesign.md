# 신혼부부 지원 허브 UI·UX 개편 계획

> 구현을 요청받은 뒤 superpowers:executing-plans를 사용해 작업 단위별로 진행한다. 각 체크박스는 구현 시 확인할 항목이다.

**목표** — 신혼부부가 주택 공고와 지원 혜택을 빠르게 찾고, 상세에서 비용·일정·자격과 공식 근거를 쉽게 확인할 수 있게 한다.

**구조** — 공통 토큰과 상단 GNB부터 적용하고, 주택·혜택의 검색창 아래에 기본 필터와 `상세 필터`를 배치한다. 기존 FSD 경계, URL·서버 계약과 데이터 판정 로직을 활용하고, 화면의 읽는 순서와 표현을 개편한다.

**기술** — Next.js 16.4.6 App Router, React 19, TypeScript, Tailwind CSS 4, 기존 Radix 컴포넌트.

**디자인 기준** — 아래 화면 명세와 [토스 채용 실제 페이지](https://toss.im/career/jobs?job_category=data). 기존 프로젝트의 검색 동작은 [검색 중심 개편 계획](2026-12-01-search-first-site-redesign.md)을 참고한다.

## 공통 디자인

| 항목        | 적용 기준                                                                                                                                                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 색상        | 캔버스와 기본 표면 `#FFFFFF`, 본문 `#191F28`, 보조 텍스트 `#4E5968`, 구분선 `#E5E8EB`, 행 호버 `#F5F6F8`. 기존 브랜드 파랑 `#204BC5`는 주요 버튼, 활성 상태와 포커스에 사용한다. 일반 공식 근거 링크는 밑줄로 구분한다.                                                               |
| 글꼴        | Pretendard Variable WOFF2를 기존 자산에서 찾고, 없으면 공식 배포본과 라이선스를 확보해 `next/font/local`로 적용한다. 페이지 제목은 모바일 28px·데스크톱 36px, 섹션은 20–24px, 행 제목은 16–18px, 본문은 16px, 보조 정보는 14px을 기본으로 한다. 날짜·금액에는 고정폭 숫자를 적용한다. |
| 폭과 간격   | 탐색 화면의 콘텐츠 최대 폭 1120px, 상세 본문 약 800px, 단일 폼 약 560px. 모바일 좌우 20px, 데스크톱 최소 32px 여백. 4·8·12·16·24·32·48px 간격을 중심으로 맞춘다.                                                                                                                      |
| 탐색과 목록 | 상단 GNB를 유지한다. 목록은 제목, 보조 정보, 결과별 동작을 반복한다. 390×844에서 기본 검색 상태의 첫 결과 한 행이 스크롤 없이 보이도록 한다. 제목, 마감, 금액, 확인 필요 사유는 좁은 화면에서 줄바꿈해 읽을 수 있어야 한다.                                                           |
| 표면과 동작 | 그라데이션, 그림자, 과한 모서리, 반투명 장식, 벤토 그리드, 장식 아이콘과 반복 배지를 걷어낸다. 테두리는 입력·드롭다운·필요한 행 경계에 사용한다. 입력·버튼의 터치 영역은 44px 이상으로 하고 일반 텍스트 대비 4.5:1, 필수 UI 경계와 포커스 대비 3:1을 목표로 확인한다.                 |

토스의 1440×1000 및 390×844 실화면에서는 제목·필터·결과의 세로 간격이 짧고, 행 제목과 회색 보조 정보가 반복된다. 허브에 적용할 부분은 이 읽기 순서, 여백, 검색과 첫 결과 사이의 거리다. 토스의 브랜드 자산과 콘텐츠는 사용 범위에서 제외한다.

## 공고 스펙별 보존 기준

| 기준 문서                                                                                           | 화면에서 검증할 계약                                                                                                  |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [항목별 검증과 공개](../specs/2026-12-04-housing-announcement-publication-design.md)                | 승인된 행과 공식 근거, 부분 공개와 확인 중 상태, 대표 공고 및 출처별 주소, 정정·취소에서 이전 게시 정보 차단          |
| [내 조건 등록과 맞춤 검색](../specs/2026-12-04-housing-conditions-and-search-design.md)             | 초안 이어쓰기, 명시적 적용, 기존 적용값 유지, 일회성 예산·지역, 상세 왕복 시 검색 상태 복원, 0원과 미입력 구분        |
| [맞춤 공고와 관심 공고 변경사항](../specs/2026-12-05-housing-match-detail-and-saved-updates-prd.md) | 목록에서 본 신청 경로·주택형·임대 옵션, 자격·예산·접수 각각의 결과, 공식 근거, 대표 모집 단위 저장과 검증된 정정 비교 |
| [전체 공고 상세 추출과 자동 게시](../specs/2026-12-06-all-housing-notice-details-design.md)         | 일반 임대와 분양을 포함한 상세, PDF 쪽 및 엑셀 시트·행 근거, 일부 공개와 파일 확보 대기, 정정 확인 중 및 취소 상태    |

구현 시작 시 `git status --short`와 관련 변경을 다시 확인한다. 특히 작업 중인 `app/housing/[slug]/page.tsx`와 `PublishedHousingDetails.tsx`를 기준으로 화면을 바꾼다. 현재 진행 중인 게시·추출 작업을 구현 브랜치에 어떻게 포함할지는 그 시점의 작업 상태에 따라 정한다. UI 작업은 기존 게시·수집·검증 흐름과 상호 독립적으로 확인할 수 있게 한다.

## 1. 공통 토큰과 상단 GNB

**대상** — `app/globals.css`, `app/layout.tsx`, `widgets/site-navigation/ui/{SiteNavigation,NavigationLink}.tsx`, `shared/ui/{PageHeading,SearchForm,Button,Input,Select,Badge,FilterPanel}.tsx`.

- [ ] 코드 작성 전에 `node_modules/next/dist/docs/`의 App Router CSS, 폰트, 레이아웃 문서를 읽는다. `DESIGN.md`가 새로 생겼다면 흰색·Pretendard·상단 GNB 기준과 대조한다.
- [ ] 현재 서비스의 홈·두 목록·공고 상세를 1440×1000과 390×844에서 나중에 재현할 수 있도록 URL, 로그인 상태, 필터, 공고 ID와 함께 기록한다. 기존 캡처는 토스 레퍼런스와 현재 상태를 비교하는 데 사용한다.
- [ ] `app/globals.css`의 기존 `hub` 색 변수와 유틸리티를 활용해 배경, 타이포그래피, 간격, 폭과 포커스를 정의한다. `hub-panel` 사용처별로 실제 경계가 필요한 입력·표·팝오버의 테두리를 유지한다.
- [ ] 상단 GNB는 기존 주소, 활성 상태, 로그인 복귀 동작과 본문 바로가기를 유지한다. `PageHeading`을 흰 바탕의 제목과 보조 동작으로 바꾸고, 홈에 남는 배너 스타일은 4단계에서 걷어낸다.
- [ ] 375·390·768·1440px에서 GNB와 공통 검색창이 넘치지 않는지, Tab으로 본문 바로가기·메뉴·검색에 도달하는지 확인한다.

## 2. 주택 공고·지원 혜택 목록

**대상** — `views/housing-notices/ui/HousingNoticesView.tsx`, `features/housing-filters/ui/{HousingNoticeList,HousingBudgetForm}.tsx`, `views/benefits/ui/BenefitsView.tsx`, `features/benefit-filters/ui/BenefitsBrowser.tsx`, `shared/ui/FilterPanel.tsx`.

- [ ] 기존 `FilterPanel`을 상단의 기본 필터와 접힌 상세 영역으로 구성한다. `children`에는 상세 필드, `primaryFilters`에는 기본 필드를 전달하고 `hasConditions`는 상세 영역에 기본값과 다른 값이 있는지 표시하는 데 사용한다. 한 필드의 동일한 인스턴스에서 상태와 접근 가능한 이름을 유지한다. 검색창 → 기본 필터 → `상세 필터` → 결과 순으로 읽히게 한다.
- [ ] 주택의 기본 필터는 공급 지역·공급 구분·접수 상태, 상세 필터는 세부 공급 유형·공급기관으로 둔다. `내 조건 적용`과 일반 검색 전환은 검색 근처에서 찾을 수 있게 한다. 적용 중인 지역·예산과 맞춤 조건순·마감순은 결과 앞에 짧게 표시하고, 일회성 예산 편집 폼은 필요한 때 펼쳐 쓸 수 있게 한다.
- [ ] 혜택의 기본 필터는 거주 지역과 혼인 상태로 둔다. 시군구는 시도에 연결하고 시도 선택 후 기본 영역에서 조작할 수 있게 한다. 혼인 경과 연수, 나이, 주택 보유, 지원 분야와 추가 표시 옵션은 상세 필터에 둔다. 모바일에서 기본 필터는 줄바꿈하며 라벨이 잘리지 않게 한다.
- [ ] 공고 행은 공고명 → 기관·지역·공급 유형 → 접수 상태·기간 순으로 구성한다. 데스크톱에서는 일정과 저장을 일정한 열에 놓고, 모바일에서는 일정을 제목 아래로 이동한다. 저장은 독립 버튼으로 둔다. 혜택 행은 혜택명, 지역·유형, 확인된 금액·신청 기간과 기존 펼치기 동작을 보여준다.
- [ ] 일반 검색과 맞춤 검색 전환, 적용된 상세 필터 표시, 지역 종속 필드, 초기화, 무결과에서 가능한 조건 완화를 브라우저로 확인한다. 상세 왕복, 새로고침과 브라우저 뒤로 가기에서 공개 검색어·필터·정렬과 일회성 예산이 기존 계약대로 복원되는지 확인한다.
- [ ] `node --test features/housing-filters/lib/{filterHousingNotices,housingSearchParams,sortHousingMatches}.test.mjs shared/lib/parseSearchQuery.test.mjs`로 기존 계약을 확인한다. 혜택의 전국·광역·기초 포함과 `#benefit-…` 이동은 브라우저에서 확인한다.

## 3. 주택 공고 상세와 공식 근거

**대상** — `app/housing/[slug]/page.tsx`, `views/housing-notices/ui/{HousingNoticeCatalogView,HousingNoticeDetailView}.tsx`, `widgets/housing-notice-details/ui/{PublishedHousingDetails,HousingPublicGuide,HousingNoticeSelection}.tsx`, `features/housing-filters/ui/HousingMatchDetails.tsx`, `features/saved-housing-notices/ui/SaveNoticeButton.tsx`.

- [ ] 일반 상세와 검토형 상세에 같은 읽기 순서를 적용한다. 목록으로 돌아가기 → 공고명·기관·지역·공급 유형 → 현재 접수 상태와 날짜 및 공식 원문·저장 → 본문 순서로 놓는다. 요약에서 이미 보여주는 지역·기간은 같은 의미로 반복하지 않고, 대상별 실제 일정과 공고일은 해당 섹션에 표시한다.
- [ ] 맞춤 경로가 확인되면 선택된 경로와 옵션을 공급 상세보다 먼저 배치한다. 자격·예산·접수 상태를 세 줄로 읽을 수 있게 하고, 다른 신청 경로, 조건 편집 후 같은 상세 복귀, 연결 주거비 혜택을 유지한다.
- [ ] 게시 상세는 기존 검증 항목만 목차에 노출한다. 공급·비용·일정·신청 자격·선정·서류·신청 방법을 읽을 수 있게 배치하고, 표 헤더, 단위, 적용 대상과 각 행의 공식 근거 링크를 유지한다. 좁은 화면의 넓은 표는 이름 있는 표 영역에서만 가로 스크롤을 제공한다.
- [ ] 의왕월암 `/housing/rent-21614`에서 다단지와 근거 링크를 확인한다. 서울 LH 신혼·신생아 매입임대Ⅰ `/housing/lh-2015122300021156`에서 검증된 엑셀 임대조건의 대상과 근거를 확인한다. GH `/housing/gh-65425`에서는 상세가 대기 상태일 때의 안내와 공식 링크를 확인한다. 실데이터 상태가 달라지면 같은 계약을 재현하는 테스트 데이터를 사용한다.
- [ ] 최신 PDF 또는 별첨 버전과 현재 게시본이 불일치하는 경우, 부분 공개, 정정 대기, 취소, 정정 후 경로 연결·연결 불가, 일반 분양, 직접 진입과 오래된 별칭 주소를 확인한다. 취소된 모집과 정정 대기 상태에서 이전 비용·일정·신청 안내가 현재 값처럼 보이지 않아야 한다.
- [ ] `node --test entities/housing-notices/lib/{getApplicationStatus,getPublishedHousingDetail,getReviewedHousingRoutes,indexHousingRecruitments,matchHousingRoutes,resolveCorrectedHousingSelection}.test.mjs`를 실행한다.

## 4. 홈·보조금24 원본 탐색·맞춤 혜택

**대상** — `views/support-hubs/ui/{SupportHubView,HousingPreview,BenefitsPreview}.tsx`, `features/gov24-explorations/ui/BenefitsExplorer.tsx`, `views/personalized-benefits/ui/PersonalizedBenefitsView.tsx`, `features/personalized-benefits/ui/{BenefitAssessmentDetails,BenefitQuestionsForm}.tsx`, `widgets/benefit-results/ui/BenefitResults.tsx`.

- [ ] 홈에서 흰 배경의 제목 아래에 기존 검색 대상과 검색창을 놓는다. 주택 공고·지원 혜택 미리보기는 데스크톱에 두 목록, 모바일에 이어지는 한 열로 구성한다. 결과와 각 목록으로 가는 링크를 유지한다.
- [ ] `/benefits/raw`에서 검색어·키워드·소관기관과 갱신 동작을 제목 아래에 놓는다. 결과 수와 캐시 시각은 목록 머리에, 원본 수집·매칭 통계는 기존 펼침 영역에 둔다. 기존 원본 조회, 제한 안내, 매칭 하이라이트와 상세 펼치기를 유지한다.
- [ ] `/benefits/personalized`에서 지역과 적용 조건, 결과, 추가 질문·공식 신청 안내 순으로 배치한다. 이사 후 검토 조건과 현재 혜택의 차이를 문구로 구분한다.
- [ ] 홈 두 검색 대상과 Enter 제출, 원본 탐색의 최초 조회 실패·재시도와 갱신 실패 후 이전 결과·필터 유지, 맞춤 혜택의 비로그인·미설정·추가 질문·결과 없음 상태를 브라우저에서 확인한다. `node --test entities/benefits/lib/{benefitResidency,evaluateBenefit,personalizedBenefits}.test.mjs`를 실행한다.

## 5. 계정·내 조건·관심 공고

**대상** — `views/logins/ui/LoginView.tsx`, `views/my-pages/ui/{MyPageView,MyPageTabs}.tsx`, `app/my-page/conditions/page.tsx`, `features/household-profiles/ui/`, `widgets/household-conditions/ui/AppliedConditionGroups.tsx`, `views/account-withdrawals/ui/{WithdrawalView,WithdrawalStatusView}.tsx`.

- [ ] 로그인과 탈퇴 흐름은 좁은 읽기 폭에 제목·설명·주요 동작 순으로 구성한다. 카카오 로그인 브랜드 규격과 기존 인증·복귀·탈퇴 확인 동작을 적용한다.
- [ ] 마이페이지의 내 정보·관심 공고 탭을 평면 목록으로 정리한다. 적용된 조건 그룹, 초안 이어쓰기·버리기, 항목별 수정과 관심 공고의 최신 접수 상태·정정 전후 값·공식 링크·저장 해제를 유지한다.
- [ ] 조건 편집에서 한 단계의 주요 질문과 이전·다음·나중에·적용 동작을 읽기 쉽게 배치한다. 돌아왔을 때 저장된 다음 단계부터 시작하고, 부분 입력과 `0원`·`미입력`이 적용 상태에 맞게 표시되는지 확인한다.
- [ ] 테스트 계정에서 초안 저장 후 이탈·재진입, 기존 적용값과 초안의 공존, 저장 실패 후 입력 유지, 관심 공고 저장·해제와 대표 공고 중복 제거를 확인한다. 정정 확인 전에는 상태를, 확인 후에는 검증된 `17:00 → 16:00` 변경과 최신 상세를 보여주는 사례를 확인한다. 탈퇴는 테스트 환경의 재인증 전·후와 실패 상태로 검증한다.
- [ ] `node --test features/household-profiles/lib/{conditionDraft,parseHouseholdProfile}.test.mjs features/account-sessions/lib/returnPath.test.mjs features/account-withdrawals/lib/withdrawalToken.test.mjs entities/saved-housing-notices/lib/compareSavedHousing.test.mjs`를 실행한다.

## 6. 공통 상태·브라우저 비교·완료 기준

**대상** — `shared/ui/{LoadingSkeleton,PageLoading,LoadError,ErrorAlert,ToastProvider}.tsx`, 기존 `app/**/loading.tsx`·`error.tsx`, `app/not-found.tsx`.

- [ ] 로딩은 실제 화면과 비슷한 간격과 행을 사용한다. 오류·빈 결과·404에서는 기존 복귀 또는 재시도 동작을 확인한다.
- [ ] 11개 화면을 대표 상태로 연다. `/`, `/housing`, `/housing/[slug]`, `/benefits`, `/benefits/raw`, `/benefits/personalized`, `/login`, `/my-page`, `/my-page/conditions`, `/my-page/withdrawal`, `/my-page/withdrawal/status`를 포함한다. 로그인 상태는 검증용 계정이나 고정 데이터로 확인한다.
- [ ] 각 단계의 관련 검사 후 `pnpm lint`, `pnpm format:check`, `pnpm build`를 실행한다.
- [ ] 홈, `/housing`, 대표 공고 상세, `/benefits`, `/benefits/raw`를 1440×1000 및 390×844에서 촬영한다. 토스와 변경 전 화면을 나란히 두고 첫 결과의 위치, 제목과 보조 정보의 대비, 반복되는 행 간격, 상단 필터와 상세 필터의 가독성을 비교한다. 상세는 이전 의왕월암·GH 화면과 대조해 섹션과 공식 링크를 확인한다.
- [ ] 키보드로 필터 열기·닫기, 검색, 결과와 독립 저장 버튼 이동, 표 근거 링크, 조건 폼·탭을 확인한다. 375px에서 본문 가로 넘침이 없고 표 영역만 독립적으로 스크롤되는지 확인한다.
- [ ] Oil UI 기준으로 최종 화면과 대표 작업 흐름을 검토한다. 확인한 스크린샷, 기능 시나리오, 명령 결과와 환경상 검증하지 못한 상태를 함께 기록한다.
