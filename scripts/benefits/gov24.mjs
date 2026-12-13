// 보조금24 OpenAPI 호출 (shared/lib/api/gov24Client.ts의 스크립트용 사본 — server-only라 import할 수 없다)
const BASE_URL = 'https://api.odcloud.kr/api/gov24/v3';
const PER_PAGE = 1000;
const CONCURRENCY = 4;

function serviceKey() {
  const raw = process.env.DATA_GO_KR_SERVICE_KEY?.trim();
  if (!raw) {
    throw new Error(
      'DATA_GO_KR_SERVICE_KEY가 없습니다. .env.local에 공공데이터포털 인증키(Decoding)를 넣어 주세요.',
    );
  }
  return raw.includes('%') ? decodeURIComponent(raw) : raw;
}

async function gov24Get(endpoint, params) {
  const qs = new URLSearchParams({ serviceKey: serviceKey(), returnType: 'JSON' });
  for (const [k, v] of Object.entries(params)) qs.set(k, String(v));
  const res = await fetch(`${BASE_URL}/${endpoint}?${qs}`, { cache: 'no-store' });
  const body = await res.text();
  let json;
  try {
    json = JSON.parse(body);
  } catch {
    throw new Error(`gov24 ${endpoint}: JSON이 아닌 응답 (${res.status}) ${body.slice(0, 200)}`);
  }
  if (!res.ok || (typeof json.code === 'number' && json.code < 0)) {
    throw new Error(
      `gov24 ${endpoint}: ${json.msg ?? res.statusText} (code ${json.code ?? res.status})`,
    );
  }
  return json;
}

/** 전체 서비스 목록(약 1만 건) */
export async function fetchServiceList() {
  const first = await gov24Get('serviceList', { page: 1, perPage: PER_PAGE });
  const services = [...first.data];
  const pages = Math.ceil(first.totalCount / PER_PAGE);
  const rest = Array.from({ length: Math.max(0, pages - 1) }, (_, i) => i + 2);
  for (let i = 0; i < rest.length; i += CONCURRENCY) {
    const batch = await Promise.all(
      rest
        .slice(i, i + CONCURRENCY)
        .map((page) => gov24Get('serviceList', { page, perPage: PER_PAGE })),
    );
    for (const p of batch) services.push(...p.data);
  }
  return services;
}

const byId = (id) => ({ page: 1, perPage: 1, 'cond[서비스ID::EQ]': id });

/** serviceDetail 한 건 (없으면 null) */
export async function fetchDetail(id) {
  return (await gov24Get('serviceDetail', byId(id))).data[0] ?? null;
}

/** supportConditions 한 건 (없으면 빈 객체) */
export async function fetchConditions(id) {
  return (await gov24Get('supportConditions', byId(id))).data[0] ?? {};
}
