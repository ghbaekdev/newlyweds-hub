# Commands

## 환경 설정

`.env.example`을 `.env.local`로 복사해 채운다.

| 변수                                                               | 용도                                           |
| ------------------------------------------------------------------ | ---------------------------------------------- |
| `DATA_GO_KR_SERVICE_KEY`                                           | 공공데이터포털 인증키 (보조금24·청약홈·마이홈) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 혜택 조회                                      |
| `SUPABASE_SECRET_KEY`                                              | 적재 스크립트 전용                             |

## 개발 / 빌드

```bash
pnpm dev
pnpm build
pnpm start
```

## 코드 품질

```bash
pnpm lint          # ESLint
pnpm lint:fix      # 린트 자동 수정
pnpm format        # Prettier 포맷팅 + import 정렬
pnpm format:check  # 포맷팅 검사
```

## 데이터 적재

```bash
node --env-file=.env.local scripts/load-benefits.mjs
```

외부 API 응답 캐시는 `.cache/`에 쌓인다. 화면의 "API에서 새로 받기" 버튼이나 `?refresh=1`로 갱신한다.

## 마이홈 주택 공고 동기화

`/housing`은 마이홈과 SH·GH·LH의 공공임대·공공분양 목록을 보여준다. 수집은 화면 요청과 독립적으로 실행한다.

```bash
python3 -m venv .cache/myhome-venv
.cache/myhome-venv/bin/pip install -r scripts/myhome/requirements.txt
MYHOME_PYTHON=.cache/myhome-venv/bin/python node --env-file=.env.local scripts/myhome/sync.mjs
```

- 최근 6개월 조회의 모든 페이지를 수집하고, 이전에 저장한 공고를 유지한다.
- SH는 서울주거포털의 SH 임대·분양 목록, GH는 공식 분양·임대 게시판과 GH 청약센터, LH는 공공데이터포털의 분양임대공고문 조회 서비스(15058530)를 사용한다. 마이홈과 LH 서비스는 같은 인증키에 각각 활용 승인이 필요하다.
- 마이홈과 같은 공고는 목록에 기관 공식 데이터 한 건을 표시한다. 같은 원문을 여러 단지나 모집 범위가 공유하면 개별 공고를 유지한다. 중복으로 숨긴 공고도 기존 상세 주소에서 열 수 있다. SH·GH·LH 출처가 일시적으로 실패하면 해당 출처의 이전 공고를 유지한다.
- LH 정정공고는 공식 상세 페이지에 게시된 연결로 확인한다. 원공고와 정정본이 같은 모집 건이면 목록에 최신본만 표시한다. 이 확인은 PDF 처리 한도와 별도로 실행한다.
- 기본 실행은 신규·재확인 대상 PDF를 최대 10건 처리한다. `MYHOME_PARSE_LIMIT=0`은 PDF 처리 없이 목록과 게시판 접수 일정을 갱신한다. `--notice=rent-21590`처럼 ID를 지정하면 해당 공고의 PDF를 즉시 재확인한다.
- LH 공고문 PDF를 자동으로 찾는다. 다른 공급기관, PDF 미제공, 추출할 텍스트가 없는 경우에도 목록과 공식 공고 링크를 표시한다.
- 같은 SHA-256의 원본 PDF와 추출 결과는 한 번만 저장하고 이후 재사용한다. 정정공고 링크를 따라가고 실패한 원문 확인은 재시도 대상에 남긴다.
- 운영 DB에 `20261122000100_myhome_catalog.sql`을 적용한다. `--publish`는 이전에 게시된 목록과 로컬 목록을 이어받아 화면 표시용 목록 및 추출 표 일부를 Supabase에 게시한다.
- SH·GH·LH 신규 상세 주소의 관심 공고 저장을 위해 운영 DB에 `20261129000000_saved_housing_notice_sources.sql`을 적용한다.
- GitHub 저장소의 **Settings → Secrets and variables → Actions**에 `DATA_GO_KR_SERVICE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`를 저장소 시크릿으로 등록한다. Supabase 설정은 Vercel 운영 배포가 조회하는 프로젝트와 일치해야 한다.
- 기본 브랜치의 **Sync Myhome notices** 작업은 매일 오전 7시 23분(한국 시간)에 예약된다. 첫 게시나 수동 갱신은 **Actions → Sync Myhome notices → Run workflow**에서 실행한다. 운영 게시 작업은 이 워크플로에서만 실행한다.
- GitHub 러너에서 PDF 원본과 전체 텍스트는 실행 중에만 보관한다. 별도 작업자에서 파일을 보관하려면 영속 디스크를 `MYHOME_DATA_DIR`로 지정한다.
- 강제 종료로 `sync.lock`이 남으면 실행 중인 동기화 작업이 없는 것을 확인한 다음 해당 빈 디렉터리를 제거한다.
