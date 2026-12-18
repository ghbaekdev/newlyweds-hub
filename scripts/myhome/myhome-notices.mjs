const MYHOME = 'https://apis.data.go.kr/1613000/HWSPR02/';

export async function fetchMyhome(kind, startMonth, endMonth, key) {
  const grouped = new Map();
  const pageSize = 100;
  for (let page = 1; ; page++) {
    const url = new URL(kind.endpoint, MYHOME);
    url.search = new URLSearchParams({
      serviceKey: key,
      yearMtBegin: startMonth,
      yearMtEnd: endMonth,
      pageNo: String(page),
      numOfRows: String(pageSize),
    }).toString();

    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
    } catch {
      throw new Error(`마이홈 ${kind.endpoint} 요청 실패 (페이지 ${page})`);
    }
    if (!response.ok) throw new Error(`마이홈 ${kind.endpoint} HTTP ${response.status}`);
    const { response: result } = await response.json();
    const code = String(result?.header?.resultCode);
    const body = result?.body;
    if (!['0', '00', '0000'].includes(code) || !body || !Number.isFinite(Number(body.totalCount))) {
      throw new Error(`마이홈 ${kind.endpoint} 응답 오류 (코드 ${code})`);
    }
    const rows = body.item ? [body.item].flat() : [];
    for (const row of rows) {
      const id = String(row.pblancId ?? '');
      if (!/^\d+$/.test(id)) throw new Error('마이홈 공고 식별자가 누락됐습니다.');
      const slug = `${kind.prefix}-${id}`;
      const region = [row.brtcNm, row.signguNm].filter(Boolean).join(' ').trim();
      const existing = grouped.get(slug);
      if (existing) {
        if (region && !existing.regions.includes(region)) existing.regions.push(region);
        continue;
      }
      grouped.set(slug, {
        slug,
        kind: kind.kind,
        title: row.pblancNm,
        supplier: row.suplyInsttNm ?? '',
        supplyType: row.suplyTyNm ?? '',
        noticeStatus: row.sttusNm ?? '',
        regions: region ? [region] : [],
        announceDate: isoDate(row.rcritPblancDe),
        startsOn: isoDate(row.beginDe),
        endsOn: isoDate(row.endDe),
        officialUrl: validPublicUrl(row.url || row.pcUrl) ?? validPublicUrl(row.pcUrl),
      });
    }
    if (page * pageSize >= Number(body.totalCount)) return [...grouped.values()];
    if (!rows.length) throw new Error(`마이홈 ${kind.endpoint} 페이지 ${page}가 비어 있습니다.`);
  }
}

function validPublicUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function isoDate(value) {
  const compact = String(value ?? '').replace(/[-.]/g, '');
  return /^\d{8}$/.test(compact)
    ? `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6)}`
    : null;
}
