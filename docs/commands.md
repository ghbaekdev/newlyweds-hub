# Commands

## 환경 설정

`.env.example`을 `.env.local`로 복사해 채운다.

| 변수                                                               | 용도                                           |
| ------------------------------------------------------------------ | ---------------------------------------------- |
| `DATA_GO_KR_SERVICE_KEY`                                           | 공공데이터포털 인증키 (보조금24·청약홈·마이홈) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 혜택 조회                                      |
| `SUPABASE_SECRET_KEY`                                              | 적재 스크립트와 Muse 결과 게시 (서버 전용)     |
| `HOUSING_MUSE_TOKEN`                                               | Muse 예약이 쓰는 토큰                          |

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
- 기본 실행은 SH·GH·LH의 신규·재확인 대상 PDF를 합쳐 최대 10건 처리한다. `MYHOME_PARSE_LIMIT=0`은 PDF 처리 없이 목록과 게시판 접수 일정을 갱신한다. `--notice=rent-21590`처럼 ID를 지정하면 해당 공고의 PDF를 즉시 재확인한다.
- 세 기관의 공식 공고에서 본문 PDF와 공급주택목록·임대조건 PDF/XLSX 별첨을 찾아 같은 파서로 처리한다. 마이홈 공고도 이들 기관의 공식 원문을 가리키면 포함한다. PDF를 확보하지 못하거나 텍스트가 없어도 목록과 공식 공고 링크는 표시한다.
- 같은 SHA-256의 원본 PDF와 추출 결과는 한 번만 저장하고 이후 재사용한다. 정정공고 링크를 따라가고 실패한 원문 확인은 재시도 대상에 남긴다.
- 운영 DB에 `20261122000100_myhome_catalog.sql`과 `20261206000000_housing_detail_publication.sql`을 적용한다. `--publish`는 기존 카탈로그와 로컬 목록을 이어받아 화면용 목록을 Supabase에 게시한다. 검증 대상 추출물은 운영 저장 경로에서 관리한다.
- SH·GH·LH 신규 상세 주소의 관심 공고 저장을 위해 운영 DB에 `20261129000000_saved_housing_notice_sources.sql`을 적용한다.
- GitHub 저장소의 **Settings → Secrets and variables → Actions**에 `DATA_GO_KR_SERVICE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`를 저장소 시크릿으로 등록한다. Supabase 설정은 Vercel 운영 배포가 조회하는 프로젝트와 일치해야 한다.
- 기본 브랜치의 **Sync Myhome notices** 작업은 매일 오후 4시 7분(한국 시간)에 예약된다. 첫 목록 게시와 전체 갱신은 **Actions → Sync Myhome notices → Run workflow**에서 실행한다. 당일 특정 공고의 정정을 재확인할 때는 운영 환경에서 `node --env-file=.env.local scripts/myhome/sync.mjs --publish --notice=공고ID`를 사용한다.
- GitHub 러너에서 PDF 원본과 전체 텍스트는 실행 중에만 보관한다. 별도 작업자에서 파일을 보관하려면 영속 디스크를 `MYHOME_DATA_DIR`로 지정한다.
- 강제 종료로 `sync.lock`이 남으면 실행 중인 동기화 작업이 없는 것을 확인한 다음 해당 빈 디렉터리를 제거한다.

## Muse 예약으로 공고 상세 정리

GitHub Actions가 원문 주소와 해시를 카탈로그에 올리면, Muse 예약이 사이트의 대기 목록을 읽고 공고를 정리해 다시 보낸다. 사이트는 형식과 상식만 검사해 바로 게시한다.

| 주소                             | 하는 일                                                                             |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| `GET /api/housing/muse/queue`    | 작업 지시문과 정리할 공고(하루 10건까지)를 돌려준다                                 |
| `POST /api/housing/muse/results` | 결과 한 건을 검사해 게시한다. 떨어지면 오류를 돌려주고 같은 원문에 세 번까지 받는다 |

처음 한 번 준비한다.

1. 운영 DB에 `20261212000000_housing_notice_details.sql`을 적용한다.
2. `openssl rand -hex 32`로 토큰을 만들어 사이트 환경변수 `HOUSING_MUSE_TOKEN`에 넣는다. 게시에 쓰는 `SUPABASE_SECRET_KEY`도 사이트 환경변수에 등록한다. 두 값은 서버에서만 읽는다.
3. 배포한 뒤 주소를 확인한다.

```bash
curl -H "Authorization: Bearer <토큰>" https://<사이트 주소>/api/housing/muse/queue
```

4. Muse 채팅에 아래 문장을 보내 예약을 건다. Muse가 보안 입력 창(맞춤 커넥터의 API 키)을 띄우면 토큰을 넣는다. 토큰은 채팅에 적지 않는다.

```
매일 08:00(한국 시각)에 https://<사이트 주소>/api/housing/muse/queue 를 GET으로 읽고, 응답의 instructions에 적힌 지시를 notices의 모든 공고에 그대로 수행해 줘. 결과는 https://<사이트 주소>/api/housing/muse/results 로 POST 해 줘. Authorization 헤더에 Bearer 토큰이 필요하니 보안 입력으로 받아 줘. 토큰은 이 사이트에만 보내고 채팅이나 결과에는 적지 마.
```

GitHub Actions의 예약 실행은 몇 시간씩 늦게 시작한다(2026년 12월 초 기록에서 5~13시간). 16:07에 건 수집이 새벽에 끝날 수 있어 정리는 다음 날 아침에 한다. 급하면 Actions에서 **Sync Myhome notices**를 직접 실행한다.

공고가 한꺼번에 밀렸으면 같은 문장에서 주소를 `/api/housing/muse/queue?all=1`로 바꿔 지금 한 번만 실행해 달라고 보낸다. 하루 상한 없이 대기 중인 공고를 모두 돌려준다. 이미 게시된 공고는 빠지므로 중간에 끊겨도 다시 보내면 이어서 처리한다.

규격이나 문구는 `entities/housing-notices/data/muse-task.md`를 고쳐 배포하면 다음 실행부터 적용된다. 예약은 그대로 둔다.

- 예약이 끝났는지는 Supabase의 `housing_detail_submissions`에서 본다. 게시·거절, 오류, 제출 시각이 남는다.
- 새 상세의 숫자를 원문과 대조한 결과와 세 번 거절된 공고는 다음 날 **Sync Myhome notices** 실행 요약에 나온다. 바로 보려면 `node --env-file=.env.local scripts/myhome/quality-report.mjs`를 실행한다(결과를 운영 DB에 기록한다).
- 토큰이 새면 `HOUSING_MUSE_TOKEN`을 바꿔 배포하고 Muse 커넥터의 토큰도 바꾼다. 잘못 올라간 상세는 `housing_notice_details`에서 해당 행을 지운다. 공고가 아직 접수 중이면 다음 대기 목록에 다시 들어간다.

## 공고문 추출 후보 검토

Orca 자동화는 기존 프로젝트 워크스페이스에서 로컬 공고를 동기화한 뒤 Luna 배치를 실행한다. Python은 3.10 이상을 사용한다. 아래 예시는 Python 3.13이 설치된 호스트 기준이다.

```bash
python3.13 -m venv .cache/myhome-py313
.cache/myhome-py313/bin/pip install -r scripts/myhome/requirements.txt
export MYHOME_PYTHON="$PWD/.cache/myhome-py313/bin/python"
node --env-file=.env.local scripts/myhome/sync.mjs
node scripts/myhome/extract-matching.mjs batch --structured --with-legacy --limit=10 --ocr
```

- 배치는 공급기관과 관계없이 행복주택과 제목에 신혼·신생아·예비부부·미리내집이 포함된 임대 공고를 대상으로 삼고, 마감이 가까운 활성 공고를 먼저 고른다. 실행 대기 중인 종료 공고도 포함할 때는 `batch --structured --with-legacy --limit=10 --ocr --include-closed`를 사용한다. 한 건만 처리하려면 `--notice=rent-21589`처럼 공고 ID를 지정한다. 모델을 호출하지 않고 전체 문서 작업만 준비하려면 `discover --full --limit=3 --ocr`를 사용한다.
- 기존 파서와 검토본에서 빠진 필드에 대해 본문 전체와 확보한 공식 별첨을 읽는다. 구조화 추출에서는 분량이 기준 안인 PDF를 한 번에 읽고, 큰 PDF는 경계 한 쪽을 겹쳐 최대 8쪽씩 처리한다. macOS에서 텍스트가 부족한 쪽은 OCR과 페이지 이미지로 확인한다. XLSX 별첨은 시트를 24행씩 나눠 실행하며, 중단 후 같은 입력의 완료된 묶음은 재사용한다. 공식 파일을 확보하지 못한 공고와 필요한 별첨이 누락된 필드는 보류한다.
- `luna-candidate.json`의 `sourceLocations`는 근거 번호를 원본 PDF 쪽이나 XLSX 시트·행 범위에 연결한다. 본문이나 별첨이 바뀌면 새 버전 작업을 만든다. 검증을 통과한 행은 후보에 남기고 나머지는 검토 대상으로 표시한다. 검토 전인 후보를 저장된 응답으로 다시 검증할 때는 `node scripts/myhome/extract-matching.mjs recheck "$job" luna`를 실행한다.
- 자동화의 첫 실행은 Orca의 **Run now**에서 확인한다. 월세·보증금·자격·일정의 최종 반영은 원문 검토 후 아래 승인 절차를 사용한다. 강제 종료 후 배치 잠금이 남았으면 실행 중인 배치가 없는지 확인하고 빈 `matching-batch.lock`을 제거한다.

가구별 자격, 소득표, 자산표, 단계별 일정을 별도 추출할 때는 구조화 옵션을 사용한다.

```bash
node scripts/myhome/extract-matching.mjs batch --structured --notice=rent-21614 --limit=1 --ocr
```

결과 필드는 `qualification`, `incomeLimits`, `assetLimits`, `stages`다. 텍스트와 이미지가 한 호출에 들어가는 공고는 본문 전체를 한 번에 전달해 요약 일정과 상세 일정이 같은 결과에 들어가도록 한다. 큰 문서는 쪽 단위 묶음으로 처리한다. 일정의 날짜와 시각은 개별 근거로 검증한다. 인식 가능한 공식 XLSX의 주택과 금액은 `annexInventory`에 시트·행·열과 함께 기록한다. 구형 XLSX 캐시는 동기화할 때 다시 파싱한다. 이 후보의 서비스 연동에는 원문 대조와 승인 절차가 따른다.

`--with-legacy`는 기존 자격·최초 접수 기간·임대조건의 미해결 항목을 같은 공고 작업에 추가한다. Orca 예약은 이 옵션으로 두 추출 규격을 실행하고 한 번에 공고 최대 10건을 처리한다.

## 저장한 주택 매칭 조건

- 새로운 저장 화면을 배포하기 전에 `20261201000000_household_housing_conditions.sql`을 적용한다.
- 기존 가구 조건 저장 액션의 `housing_conditions`는 선택 입력이다. 입력한 경우 [HousingConditions](../entities/household-profiles/model/types.ts)의 JSON 객체를 폼에 넣는다. 필드를 생략하면 기존 값을 유지하고, JSON `null`은 주택 매칭 조건을 지운다.
- `assessedHouseholdIncomeKrw`는 공고가 요구하는 세대 범위로 사용자가 확인한 월평균소득이다. 예산·소득·자산은 원 단위이며 0원을 지원한다. 저장한 예산은 서버에서 적용하고, 목록과 상세 간 링크에는 사용자가 이번 탐색에 직접 입력한 예산만 전달한다.

## 기존 추출 범위와 승인 절차

기존 근거 페이지 선별만 사용할 때는 다음 명령을 실행한다.

```bash
node scripts/myhome/extract-matching.mjs discover --limit=3 --ocr
```

- 결과 JSON의 `jobs[].jobDir`만 각각 `node scripts/myhome/extract-matching.mjs run "$job" luna`에 전달한다. `discover`는 카탈로그와 기존 PDF 파서 캐시를 읽어 쪽수를 고르고 작업을 만든다. 모델 호출은 `run`에서 실행된다.
- 이미 구조화·승인됐거나 후보를 만든 항목은 최신 PDF 해시 단위로 제외한다. 일반적으로 마감이 가까운 활성 공고부터 선택하며, 종료 공고까지 조사할 때는 `--include-closed`를 사용한다.
- `held`에는 원문 PDF 미확보, 별첨 확인, 근거 페이지 미확인, 후보 검토 필요 등의 사유가 담긴다. macOS의 `--ocr` 옵션은 텍스트가 부족한 문서의 앞쪽 이미지 페이지를 로컬에서 읽어 근거 페이지를 좁힌다. 한 번에 최대 문서 2건·문서당 12쪽을 인식하며, 인식한 텍스트를 PDF 해시별로 재사용한다. 모델에는 그중 근거 후보 쪽만 보낸다.

운영자가 직접 범위를 지정할 때는 아래 절차를 사용한다.

공고문을 로컬로 동기화한 뒤 작업 범위 JSON에 신청 경로 ID와 추출이 필요한 필드별 PDF 페이지를 지정한다. 기존 파서는 검색 가능한 페이지 텍스트와 일부 순위·배점 표를 저장한다. 텍스트에 값이 있더라도 자격·임대조건·접수 일정으로 구조화되지 않았으면 해당 페이지만 보완 범위로 지정한다. 텍스트가 없는 쪽은 `MYHOME_PYTHON`으로 지정한 파서 환경에서 페이지 이미지를 렌더링한다.

아래 명령은 프로젝트의 Orca 터미널에서 실행한다. `prepare`가 출력한 작업 경로를 사용한다.

```bash
job=$(node scripts/myhome/extract-matching.mjs prepare rent-21614 scripts/myhome/matching-scopes/rent-21614.json)
node scripts/myhome/extract-matching.mjs run "$job" luna
```

Codex CLI의 ChatGPT 로그인이 필요하다. `MYHOME_CODEX`로 Codex 실행 파일을 지정할 수 있다. 작업 디렉터리에서 `job.json`과 `luna-candidate.json`을 열면 전달한 페이지 범위, 필드별 검증 결과, 실행 정보가 나온다. 원문과 대조한 각 필드에 대해 검토자를 기입하고 `review.json`을 작성한다.

```json
{
  "reviewer": "운영자 이름",
  "fields": {
    "eligibility": {
      "status": "retry",
      "reason": "소득 예외 적용 경로 확인 필요",
      "pages": [6, 7]
    },
    "rent": { "status": "accepted", "reason": "공식 PDF 2~3쪽의 주택형 및 금액 쌍 대조 완료" },
    "schedule": { "status": "rejected", "reason": "현장 접수 시간 확인 필요" }
  }
}
```

```bash
node scripts/myhome/extract-matching.mjs review "$job" luna review.json
node scripts/myhome/extract-matching.mjs run "$job" sol
node scripts/myhome/extract-matching.mjs review "$job" sol sol-review.json
node scripts/myhome/extract-matching.mjs approve "$job"
node scripts/myhome/extract-matching.mjs approved "$job"
```

관심 공고의 정정 전후를 비교하려면 `schedule`, `stages`, `rentTerms`의 승인 결정에 `comparisonScopes`를 입력할 수 있다. 승인 행과 같은 순서로 `null` 또는 `{"appliesTo":"recruitment","key":"전체-인터넷접수"}`를 입력한다. 공고 전체에 적용된다고 원문에서 확인한 일정에는 `recruitment`를 쓰고, 특정 경로에 적용되는 행에는 검토 작업의 경로 ID를 쓴다. `key`는 단지·주택형·공급 구분·신청 경로·접수 방식의 적용 범위가 같은 행에만 재사용한다.

정정 문서에서 이전 신청 경로를 이어갈 수 있으면 `schedule`이나 `stages`의 승인 결정에 행 순서대로 `routeCorrections`를 기록한다. 공식 원공고와 정정문으로 대응 관계를 확인한 접수 행에는 `from`에 이전 PDF의 `version`(PDF SHA-256)과 `route`를 넣고, `to`에 현재 `route`를 넣는다. 특정 임대 옵션까지 대응이 확인된 경우 양쪽의 `option`을 함께 지정한다. 공급이 취소된 옵션과 대응을 확인할 수 없는 행에는 `null`을 넣는다.

Sol은 재검토로 표시된 필드만 처리한다. 그 결과의 검토 파일에는 Sol에 보낸 필드만 포함한다. Sol 재시도가 필요 없는 공고는 Luna 검토 뒤 바로 승인할 수 있다. 승인 파일은 현재 PDF 버전을 확인한 검토본을 제공하며 서비스 반영은 기존 공고별 검토 데이터 경로를 따른다. 정정·취소된 작업의 승인 파일은 현재 버전으로 열리지 않는다.

강제 종료로 작업의 `luna.lock` 또는 `sol.lock`이 남으면 해당 단계가 실행 중인지 Orca 터미널에서 먼저 확인한다. 실행이 끝난 뒤 남은 빈 잠금 디렉터리를 제거하면 같은 작업을 다시 시작할 수 있다.

검토자가 원문을 직접 대조해 후보를 교정할 경우 `accepted` 결정에 승인할 행 전체를 `rows`로 입력한다. 원래 후보는 검토 이력으로 보존되고, 교정된 행도 같은 페이지 범위와 근거 검사를 통과해야 한다. 한 페이지의 표에서 근거가 떨어져 있으면 원문 순서대로 짧은 구절을 `…`로 구분할 수 있다.

의왕월암의 승인 임대조건은 `entities/housing-notices/data/rent-21614-reviewed.json`에서 사용한다. 서비스에 반영할 때는 `approved`로 최신 버전을 확인한 뒤 검토가 끝난 필드만 공고별 데이터에 반영한다.

## 원문 검토 결과를 공고 상세에 연결

구조화 배치는 단지 개요, 공급 물량, 대상별 임대조건·계약금·잔금, 자격·소득·자산·선정 기준, 단계별 일정, 신청 서류·방법을 후보로 만든다. 신혼 관련 분양 자료의 분양가와 납부 일정을 검토할 때는 `--structured --include-sales`를 사용한다. 일부 행만 승인할 때는 승인한 `rows`와 `partial: true`를 지정한다. 정정본은 원공고와 정정문을 대조한 뒤 검토 JSON에 `"correctionReviewed": true`를 적는다. 확보하지 못한 별첨의 영향을 받지 않는 항목은 검토 결정에 `"independentOfMissingAnnex": true`를 지정해 먼저 승인할 수 있다. 공급 물량과 비용은 별첨이 확보될 때까지 대기한다.

```bash
node --env-file=.env.local scripts/myhome/extract-matching.mjs review "$job" luna review.json --publish
node --env-file=.env.local scripts/myhome/extract-matching.mjs publish-detail "$job" --publish
node --env-file=.env.local scripts/myhome/extract-matching.mjs publication-status --publish
```

위 명령은 현재 카탈로그 버전과 승인 내역을 확인한 뒤 승인된 값과 근거를 Supabase에 기록한다. 앱은 다음 상세 요청부터 승인된 항목을 읽는다. `batch`에 `--publish`를 붙이면 후보와 보류·실패를 운영 저장소에도 기록한다. 비용은 원 단위와 신혼 공급 범위가 명시된 동일 XLSX 행을 기계적으로 검증할 수 있을 때 부분 공개할 수 있다.

첫 배포에서 마이그레이션을 적용하고 목록을 동기화한 뒤 기존 승인 자료를 이관한다.

```bash
node --env-file=.env.local scripts/myhome/extract-matching.mjs seed-published-details --publish
```

이관은 카탈로그의 공식 PDF와 별첨 버전이 일치하는 게시본을 대상으로 한다. 일치하지 않는 건은 `stale`, 이미 게시한 건은 `existing`으로 기록된다.

## 전체 주택 공고 상세 처리

GitHub Actions는 운영 목록을 갱신합니다. 상세 처리와 자동 게시는 Herdr가 실행하는 로컬 작업이 담당합니다. Supabase에 `20261206000200_myhome_detail_queue.sql`까지 적용한 뒤 같은 체크아웃에서 실행합니다.

```bash
node --env-file=.env.local scripts/myhome/process-details.mjs report
node --env-file=.env.local scripts/myhome/process-details.mjs run
node --env-file=.env.local scripts/myhome/process-details.mjs run --notice=lh-0000061221
```

`newlyweds-housing-details`는 한국 시간 02:30, 08:30, 14:30, 20:30에 저장소 루트에서 아래 명령을 실행합니다. `.cache/myhome/herdr.env`에는 로컬 Python과 Codex 실행 경로를 둡니다. 공식 공고와 Supabase에 연결하려면 예약의 Codex가 이 명령을 네트워크 접근 권한으로 실행할 수 있어야 합니다. 운영 DB에서 `report`와 첫 실행 결과를 확인한 뒤 기존 `newlyweds-housing-pdf`를 일시정지합니다.

```bash
node --env-file=.env.local --env-file=.cache/myhome/herdr.env scripts/myhome/process-details.mjs run
```

로컬에 Python 의존성, PDF 이미지가 필요한 경우 기존 OCR 환경, Codex CLI의 ChatGPT 로그인, Supabase 적재용 키가 필요합니다. 로컬 작업이 멈추면 실행권 만료 후 저장된 추출 묶음부터 이어집니다.

| 환경 변수                     | 기본값 | 동작                                                            |
| ----------------------------- | ------ | --------------------------------------------------------------- |
| `MYHOME_DETAIL_NOTICE_LIMIT`  | 6      | 실행당 방문할 공고 수                                           |
| `MYHOME_DETAIL_CODEX_CALLS`   | 6      | 실행당 새 Codex 호출 수. 0이면 파서가 검증한 항목을 처리합니다. |
| `MYHOME_DETAIL_MINUTES`       | 30     | 새 작업을 시작할 수 있는 시간                                   |
| `MYHOME_DETAIL_RETRIES`       | 3      | 운영 검토로 표시하기 전 실패 횟수                               |
| `MYHOME_DETAIL_RETRY_MINUTES` | 60     | 첫 재시도 대기 시간. 이후 최대 하루까지 지수적으로 늘어납니다.  |

접수 중·예정 그룹 두 건 뒤 종료 그룹 한 건을 배치하며, 공고당 새 Codex 호출을 두 건으로 제한합니다. `--notice`로 재시도 예정 시간을 기다리지 않고 특정 공고를 확인할 수 있습니다. `report`는 공급기관·유형별 현황과 운영 검토 공고의 공식 주소, 최근 시도, 항목별 사유를 출력합니다.

### Muse JSON으로 상세 추출

`muse-jobs`는 기존 대기열에서 원문 버전이 확인된 임대·분양 공고를 내보냅니다. Muse에 각 작업의 공개 원문과 `resultSchema`를 전달합니다. Muse는 공고 `slug`와 `version`을 그대로 반환하고, 각 행에 원문의 `documentHash`, PDF 파일의 물리 페이지 번호 `page`, 원문 근거 `evidence`를 넣습니다. 아직 확인하지 못한 내용은 `unresolved`에 담습니다. 예약의 파일 전달을 검증할 때까지 다운로드한 결과를 `<slug>.json` 이름으로 검사 대상 폴더에 둡니다.

```bash
node --env-file=.env.local scripts/myhome/process-details.mjs muse-jobs
node --env-file=.env.local scripts/myhome/process-details.mjs run --muse-dir=.cache/myhome/muse
```

`--muse-dir` 모드는 Codex 추출 없이 기존 PDF·XLSX 파서, 원문 검증, 게시와 재조회를 실행합니다. 원문이 없거나 별첨이 미확보된 공고도 다시 확인합니다. `--notice=공고ID`로 특정 공고를 확인할 수 있습니다. 공고 상세 화면에는 검증된 부분만 표시됩니다.

GH 장기전세는 지원하는 표 양식에서 신규 예비입주자 수, 보증금과 납부 구성, 인터넷 접수 시간과 소득·순위 조건을 직접 확인합니다. 공급·접수 표는 부분 게시하며, 현장 예약과 자격 등 표 밖의 항목은 별도 근거를 확인해야 합니다.
