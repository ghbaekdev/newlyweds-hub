import regions from '../../../data/regions.json' with { type: 'json' };
import { normalizeAddress } from './normalizeAddress.ts';

const districts: Record<string, string[]> = regions;

export type AddressQuery = {
  /** 지번·도로명(또는 그보다 넓은 행정구역)까지만 남긴 조회용 주소 */
  query: string;
  /** 조회용 주소에 지번이나 건물번호가 남았는지 */
  exact: boolean;
  /** 지구·블록·단지 이름. 넓은 것이 뒤에 온다 */
  keywords: string[];
  sido: string;
  /** `data/regions.json`의 시·군·구. 시 아래 구가 적혀 있으면 함께 (`용인시 처인구`) */
  sigungu: string | null;
};

/** 동, `1가`가 붙은 동 */
const AREA = /^[가-힣0-9·]+(동|\d+가)$/;
const TOWN = /^[가-힣0-9]+(읍|면)$/;
const VILLAGE = /^[가-힣0-9]+리$/;
const ROAD = /^[가-힣0-9·.]+(로|길)$/;
const LOT = /^산?\d+(-\d+)?(번지)?$/;
const BUILDING = /^\d+(-\d+)?$/;
/** 시 아래 일반구. `시흥거모지구`처럼 지구 이름은 아니다. */
const GENERAL_GU = /^[가-힣]+구$/;
const NOT_GU = /(지구|구역)$/;
const BLOCK = [/(블록|블럭|BL|로트)$/i, /^BL\d+$/i, /^\d+단지$/];
const LAND_COUNT = /^외\s?\d+\s?필지$/;
/** `공공주택지구내`의 `내` */
const INSIDE = /(지구|단지|구역|타운|권|도시)내$/;

const withoutComma = (token: string) => token.replace(/,$/, '');

function isFiller(token: string) {
  return (
    ['일원', '외', '및', '번지', '산'].includes(token) ||
    /^\d+필지$/.test(token) ||
    LAND_COUNT.test(token) ||
    AREA.test(token) ||
    TOWN.test(token) ||
    VILLAGE.test(token) ||
    LOT.test(token)
  );
}

/** 괄호·대괄호 밖 글자와 맨 바깥 괄호 안 글자를 나눈다. */
function splitGroups(text: string) {
  let main = '';
  let current = '';
  let depth = 0;
  const groups: string[] = [];
  for (const char of text) {
    if (char === '(' || char === '[') {
      if (depth > 0) current += char;
      depth += 1;
    } else if ((char === ')' || char === ']') && depth > 0) {
      depth -= 1;
      if (depth > 0) current += char;
      else {
        groups.push(normalizeAddress(current));
        current = '';
        main += ' ';
      }
    } else if (depth > 0) current += char;
    else main += char;
  }
  if (current.trim()) groups.push(normalizeAddress(current));
  return { main: normalizeAddress(main), groups: groups.filter(Boolean) };
}

function splitRegion(tokens: string[]) {
  const sido = tokens[0] ?? '';
  const names = districts[sido];
  const written = withoutComma(tokens[1] ?? '');
  // 제주의 제주시·서귀포시 같은 행정시는 시·군·구 목록에 없다. 조회용 주소에는 남긴다.
  if (names?.length === 0 && /^[가-힣]+시$/.test(written))
    return { sido, sigungu: null, area: [sido, written], rest: tokens.slice(2) };
  const city = names?.find((name) => name === written || name === written.replace(/특례시$/, '시'));
  if (!city) return { sido, sigungu: null, area: [sido], rest: tokens.slice(1) };
  const next = withoutComma(tokens[2] ?? '');
  const sigungu =
    city.endsWith('시') && GENERAL_GU.test(next) && !NOT_GU.test(next) ? `${city} ${next}` : city;
  return { sido, sigungu, area: [sido, sigungu], rest: tokens.slice(sigungu === city ? 2 : 3) };
}

/** 앞에서부터 동·읍·면·리·도로명과 지번·건물번호를 읽는다. */
function readLocation(tokens: string[]) {
  const parts: string[] = [];
  let level: 'start' | 'area' | 'town' | 'village' | 'road' = 'start';
  let i = 0;
  for (; i < tokens.length; i += 1) {
    const token = withoutComma(tokens[i]);
    if (level === 'start' && AREA.test(token)) level = 'area';
    else if (level === 'start' && TOWN.test(token)) level = 'town';
    else if (level === 'town' && VILLAGE.test(token)) level = 'village';
    else if ((level === 'start' || level === 'town') && ROAD.test(token)) level = 'road';
    else break;
    parts.push(token);
    // `거모동, 군자동`처럼 여러 곳을 늘어놓으면 첫 곳에서 멈춘다.
    if (tokens[i] !== token) return { parts, exact: false, rest: tokens.slice(i + 1) };
  }
  if (level === 'start') return { parts, exact: false, rest: tokens.slice(i) };

  const token = withoutComma(tokens[i] ?? '');
  if (level === 'road') {
    if (!BUILDING.test(token)) return { parts, exact: false, rest: tokens.slice(i) };
    return { parts: [...parts, token], exact: true, rest: tokens.slice(i + 1) };
  }
  if (token === '산' && LOT.test(withoutComma(tokens[i + 1] ?? ''))) {
    const lot = withoutComma(tokens[i + 1]).replace(/번지$/, '');
    parts.push(`산 ${lot}`);
    i += 2;
  } else if (LOT.test(token)) {
    parts.push(token.replace(/번지$/, ''));
    i += 1;
  } else return { parts, exact: false, rest: tokens.slice(i) };
  if (tokens[i] === '번지') i += 1;
  return { parts, exact: true, rest: tokens.slice(i) };
}

/** 지구·단지 이름. 블록이 붙어 있으면 "이름 + 블록"과 "이름" 두 개. */
function toKeywords(text: string) {
  const tokens = text
    .split(' ')
    .filter((token) => token && token !== '내')
    .map((token) => token.replace(INSIDE, '$1'));
  if (tokens.length === 0) return [];
  let blockStart = tokens.length;
  while (blockStart > 0 && BLOCK.some((pattern) => pattern.test(tokens[blockStart - 1])))
    blockStart -= 1;
  const full = tokens.join(' ');
  if (blockStart === 0 || blockStart === tokens.length) return [full];
  return [full, tokens.slice(0, blockStart).join(' ')];
}

/** 주소 본문에서 위치 뒤에 남은 지구·블록 꼬리. 마지막 `일원` 뒤만 본다. */
function tailText(rest: string[]) {
  const cleaned = rest.map(withoutComma);
  const lastAround = cleaned.lastIndexOf('일원');
  const tail = cleaned.slice(lastAround + 1);
  while (tail.length > 0 && isFiller(tail[0])) tail.shift();
  return tail.join(' ');
}

/**
 * 공고 주소를 지도 조회용으로 나눈다.
 * "번지 일원", "일원", 괄호 안 설명, 지구·블록 꼬리를 떼어 지번 또는 도로명까지만 남기고,
 * 뗀 지구·블록·단지 이름은 키워드 검색용으로 돌려준다.
 */
export function addressQuery(address: string): AddressQuery {
  const { main, groups } = splitGroups(normalizeAddress(address));
  const { sido, sigungu, area, rest } = splitRegion(main.split(' ').filter(Boolean));
  const mainLocation = readLocation(rest);
  let location = mainLocation;

  const groupKeywords: string[] = [];
  for (const group of groups) {
    if (LAND_COUNT.test(group)) continue;
    const groupTokens = group.split(' ');
    const groupRest = groupTokens[0] === sido ? splitRegion(groupTokens).rest : groupTokens;
    const groupLocation = readLocation(groupRest);
    if (groupLocation.exact) {
      // `(경기도 파주시 동패동 1673번지 일원)`처럼 괄호 안이 지번 주소면 본문보다 낫다.
      if (!location.exact) location = groupLocation;
      continue;
    }
    groupKeywords.push(...toKeywords(group));
  }

  const keywords = [...new Set([...toKeywords(tailText(mainLocation.rest)), ...groupKeywords])];
  const query = [...area, ...location.parts].join(' ');
  return { query, exact: location.exact, keywords, sido, sigungu };
}
