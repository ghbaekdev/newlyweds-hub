# 청년 혜택 정규화 작업 지시

보조금24 원문(`data/benefits.sources.json`)을 사이트가 쓰는 정규화 행으로 바꾼다. 당신에게는 이 문서와 **서비스 ID 목록(배치)** 만 주어진다. 나머지는 파일에서 찾는다.

## 입력과 출력

- 입력 원문: `data/benefits.sources.json`(배열)에서 `service_id`가 배치 ID 목록에 있는 항목. 필드는 `서비스명`, `소관기관명`, `소관기관유형`, `지원유형`, `서비스분야`, `서비스목적`, `지원대상`, `선정기준`, `지원내용`, `신청기한유형`, `신청기한`, `신청방법`, `구비서류`, `접수기관`, `문의처`, `온라인신청사이트URL`, `상세조회URL`, `조건_연령`(`[최소, 최대]`, 없으면 null).
- 기존 정규화 행: `data/benefits.normalized.json`(배열, 읽기 전용). 배치 ID가 여기에 이미 있으면 **기존 신혼 혜택**이다.
- 출력: 배치마다 JSON 배열 하나를 `.cache/benefits/normalized/batch-N.json`에 쓴다(N은 배치 번호). 배열 외의 설명은 쓰지 않는다. `data/` 아래 파일은 고치지 않는다.
- 원문에 없는 내용은 추측하지 않는다. 모르면 `null`(배열은 `[]`)로 둔다.

## 두 종류의 출력

### A. 새 ID (기존 정규화 파일에 없음) — 전체 행

아래 예시와 같은 구조로 모든 키를 낸다.

```json
{
  "service_id": "999000000001",
  "source_hash": "<원문 항목의 source_hash를 그대로>",
  "name": "청년 월세 한시 특별지원",
  "org_name": "국토교통부",
  "level": "national",
  "sido": null,
  "sigungu": null,
  "relevance": null,
  "youth_relevance": "core",
  "category": "housing_rent",
  "benefit_type": "cash",
  "summary": "부모와 따로 사는 무주택 청년에게 월 최대 20만원 월세를 최대 12개월 지원",
  "amount_max_krw": 2400000,
  "amount_text": "월 최대 20만원, 최대 12개월",
  "eligibility": {
    "residency": { "required": false, "scope": null, "min_months": null, "text": null },
    "marriage": {
      "max_years": null,
      "basis": null,
      "prospective_allowed": false,
      "prospective_text": null
    },
    "age": { "min": 19, "max": 34, "scope": null },
    "income": {
      "kind": "median_pct",
      "max_median_pct": 60,
      "max_annual_krw": null,
      "basis": "청년가구 소득",
      "text": "청년가구 중위소득 60% 이하"
    },
    "homeless_required": true,
    "housing_limits": "보증금 5천만원 이하, 월세 70만원 이하 주택",
    "tags": [],
    "other": ["부모와 별도 거주", "원가구 중위소득 100% 이하"],
    "youth": {
      "independent_required": true,
      "parent_income_max_median_pct": 100,
      "employment": null,
      "sme_required": null
    }
  },
  "application": {
    "deadline_type": "period",
    "start": "2026-02-01",
    "end": "2026-12-31",
    "text": "2026.2.1.~12.31. 접수",
    "method": "온라인·방문",
    "online_url": "https://www.example.go.kr/apply",
    "detail_url": "<원문의 상세조회URL>"
  },
  "review": {
    "stale_suspect": false,
    "confidence": "high",
    "notes": "월 지원액 20만원은 원문 기준, 총액은 12개월로 계산"
  },
  "normalized_at": "2026-12-13T00:00:00+00:00"
}
```

### B. 기존 ID (기존 신혼 행이 이미 있음) — 패치 행

`service_id`, `youth_relevance`, `eligibility.youth` **세 가지만** 낸다. 다른 필드(`relevance`, `category`, `source_hash` 등)는 쓰지 않는다. 병합 단계가 이 세 가지만 반영한다.

```json
{
  "service_id": "631000000125",
  "youth_relevance": "includes",
  "eligibility": {
    "youth": {
      "independent_required": null,
      "parent_income_max_median_pct": null,
      "employment": null,
      "sme_required": null
    }
  }
}
```

청년 대상으로 볼 근거가 없으면 `youth_relevance`를 `null`로 두고 `eligibility.youth`는 생략하거나 모두 null로 둔다.

## 필드 규칙

- `level`: `national`(중앙), `sido`(광역), `sigungu`(기초), `other`. `sido`/`sigungu`는 지자체 사업일 때 이름, 아니면 null.
- `relevance`: **신혼부부 관련도**. 원문에 신혼·혼인 언급이 없으면 `null`. 언급이 있으면 `core`(신혼 전용), `includes`(신혼을 포함하는 일반 사업), `incidental`(부수적 언급).
- `youth_relevance`: **청년 관련도**.
  - `core`: 청년만 대상
  - `includes`: 청년을 포함하는 일반 사업(대상에 청년이 들어 있음)
  - `incidental`: 청년이 부수적으로 언급됨(예: 가산점, 우대)
  - 새 ID 행은 `relevance`와 `youth_relevance`가 **둘 다 null이면 안 된다**. 둘 다 null이 될 사업은 출력에서 뺀다.
- 청년부부 / 청년 신혼부부 / 결혼장려금 = 신혼 대상(연령 상한), 청년 대상 아님: 결혼·혼인이 신청 요건이면 `youth_relevance`는 null로 둔다("신혼부부 및 청년"처럼 청년이 따로 대상인 사업만 청년으로 본다).
- `category` (하나만): 주거는 기존 `housing_loan`(대출이자), `housing_rent`(월세·보증료), `housing_purchase`(구입), `housing_supply`(임대·분양 공급). 수당·생활비는 `living_cost`, 적금·계좌 매칭은 `asset_building`, 구직·취업 수당·장려금은 `employment`. 신혼 전용 분류(`marriage_grant`, `wedding`, `health_checkup`, `fertility`, `childbirth_parenting`, `tax`)는 청년 사업에 쓰지 않는다. 맞는 것이 없으면 `other`.
- `benefit_type`: `cash`, `loan`, `in_kind`, `service`, `voucher`(이용권·바우처), `discount`, `housing`, `other`.
- `amount_max_krw`: 원 단위 정수. 총액을 알 수 있을 때만(월액×개월 등). 모르면 null. `amount_text`에 원문 표현을 짧게 남긴다.
- `eligibility.residency.scope`: `both`/`either`/`applicant` 또는 null만 허용한다(DB check 제약). 시군구·시도 이름이나 `sido`/`sigungu` 같은 값은 쓰지 않고 null로 둔다. 지역명은 `residency.text`에 적는다.
- `eligibility.age`: 나이는 `min`/`max`에 넣는다. 조건_연령과 원문 문장이 다르면 **원문 우선**. `scope`는 `both`/`either`/`applicant` 또는 null만 허용한다(청년 사업에서는 보통 null). 대표자 기준, 유형별 요건 같은 설명은 `eligibility.other`에 적는다.
- `eligibility.income.kind`: `median_pct`, `annual_krw`, `none`, `other`. 퍼센트면 `max_median_pct`, 연소득이면 `max_annual_krw`.
- `eligibility.tags`는 빈 배열로 둔다(청년 사업에는 쓰지 않는다).
- `application.deadline_type`: `always`(상시), `period`(기간), `annual`(매년), `budget`(예산 소진 시), `varies`(기관별 상이), `unknown`. 날짜는 `YYYY-MM-DD`.
- `application.detail_url`은 원문의 `상세조회URL`, `online_url`은 `온라인신청사이트URL`.
- `review.confidence`(`high`/`medium`/`low`), `review.stale_suspect`, `review.notes`는 기존 신혼 행과 같은 규칙으로 쓴다. 원문이 불명확하거나 신청기한이 지난 것 같으면 `confidence`를 낮추고 `notes`에 이유를 한 줄로 적는다.
- `normalized_at`: 작업 시각(ISO 8601, `+00:00`).

## eligibility.youth

원문에 **있는 것만** 채우고, 근거가 없으면 `null`이다.

- `independent_required`: 부모와 따로 사는(독립 거주·세대 분리) 조건이 있으면 true, 없으면 null.
- `parent_income_max_median_pct`: 원가구(부모) 소득 기준을 기준 중위소득 %의 숫자로. 금액으로만 적혀 있으면 null로 두고 `eligibility.other`에 원문 표현을 남긴다. 부모 소득 금액 자체는 저장하지 않는다.
- `employment`: 대상 취업 상태 배열. 값은 `employed`(재직), `job_seeking`(구직), `student`(재학), `founder`(창업), `other`. 제한이 없으면 null.
- `sme_required`: 중소기업 재직 등 요건이면 true, 없으면 null.

## 출력에서 빼는 사업

다음은 정규화 행을 만들지 않는다(출력 배열에 넣지 않는다. `review.notes`로 남기지도 않는다).

- 교육·상담·행사·창업 공간 제공 등 **돈이나 이용권이 들어오지 않는** 사업
- 농림어업 종사자 전용 사업
- 청년이 대상으로 읽히지 않는 사업(새 ID이고 `relevance`·`youth_relevance`가 모두 null인 경우)

기존 ID는 빼지 않는다. 청년과 무관하면 `youth_relevance: null`인 패치 행을 낸다.

## 마무리 점검

- 배치의 모든 ID가 출력 행으로 나왔거나 위 기준으로 의도적으로 뺐는지 센다.
- 새 ID 행은 모든 키가 있다. 열거값은 위에 적힌 것만 쓴다.
- 파일은 유효한 JSON 배열이다. 확인: `node -e "JSON.parse(require('fs').readFileSync('.cache/benefits/normalized/batch-N.json','utf8'))"`
- 병합 전 검증은 `node scripts/benefits/merge.mjs`가 한다.
