/**
 * 제목 앞의 [정정공고]·(지역) 같은 머리말과 연도.
 * 두 자리는 21~29년만 연도로 본다. 10년·20년·30년·50년은 임대 기간이라 남긴다.
 */
const TITLE_PREFIX =
  /^(?:\s*(?:\[[^\]]*\]|\([^)]*\)))*\s*(?:['’]?(?:20\d{2}|2[1-9])년도?\s+|20\d{2}\s+|20\d{6}_)?/;
/** 공고마다 붙는 끝말과 그 뒤의 공고일. 괄호 속 회차나 공급 대상은 남긴다 */
const TITLE_SUFFIX =
  /\s*(?:입주자 및 )?(?:예비\s?)?입주자\s*모집\s*(?:공고)?\s*(?:\((?:20)?\d{2}\.\s*\d{1,2}\.\s*\d{1,2}\.?\))?$/;

/** 막대에 쓸 공고 이름. 공고를 구별해 주지 않는 앞뒤 말을 뺀다. 남는 글자가 없으면 그대로 둔다 */
export function barTitle(title: string) {
  const body = title.replace(TITLE_PREFIX, '');
  return body.replace(TITLE_SUFFIX, '') || body || title;
}

/** 서울특별시 강동구 외 17곳 → 서울 강동구 외 17곳 */
export function barPlace(location: string) {
  return location
    .replace(/^(\S+?)(?:특별자치시|특별자치도|특별시|광역시)(?=\s|$)/, '$1')
    .replace(/^경기도(?=\s|$)/, '경기');
}
