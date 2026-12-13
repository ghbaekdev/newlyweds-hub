const MYHOME_ORIGIN = 'https://www.myhome.go.kr';

const sources: Record<string, Record<string, RegExp>> = {
  '/hws/portal/sch/selectRsdtRcritNtcDetailView.do': { pblancId: /^\d+$/ },
  '/hws/portal/sch/selectLttotHouseDetailView.do': { pblancId: /^\d+$/ },
  '/hws/com/fms/cvplFileDownload.do': { atchFileId: /^\w+$/, fileSn: /^\d+$/ },
};

/** 대신 받아도 되는 마이홈 공고 화면·첨부 주소만 필요한 값으로 다시 만든다. */
export function myhomeSourceUrl(value: string | null) {
  if (!value || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  const fields = Object.hasOwn(sources, url.pathname) ? sources[url.pathname] : undefined;
  if (url.origin !== MYHOME_ORIGIN || url.username || url.password || !fields) return undefined;
  const source = new URL(url.pathname, MYHOME_ORIGIN);
  for (const [name, pattern] of Object.entries(fields)) {
    const field = url.searchParams.get(name);
    if (!field || !pattern.test(field)) return undefined;
    source.searchParams.set(name, field);
  }
  return source.href;
}
