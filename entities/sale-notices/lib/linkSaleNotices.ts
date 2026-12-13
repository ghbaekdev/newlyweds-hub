import { indexHousingRecruitments } from '../../housing-notices/lib/indexHousingRecruitments.ts';
import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';
import { MyhomeKind } from '../../housing-notices/model/types.ts';
import type { SaleNotice } from '../model/types';
import { SaleKind } from '../model/types.ts';

const BLOCK = /((?:[A-Z]{1,2}|주복)?[\s-]?\d+)\s*(?:블록|블럭|BL)|(\d+단지)/i;
const CORRECTION = /\[[^\]]*정정[^\]]*\]/;

const squash = (value: string) =>
  value
    .replaceAll('지구', '')
    .replace(/[\s\-·]/g, '')
    .toUpperCase();

/** 제목에서 뽑은 '지구|블록'. 둘 중 하나라도 없으면 null */
export function saleBlockKey(title: string) {
  const text = title.replace(/\[[^\]]*\]/g, ' ').trim();
  const match = text.match(BLOCK);
  if (!match) return null;
  const before = text.slice(0, match.index);
  // '아테라(시흥거모 A-6BL)'처럼 괄호 안에 지구 이름이 있으면 브랜드 이름 대신 그 이름을 쓴다.
  const open = before.lastIndexOf('(');
  const nearby = open > before.lastIndexOf(')') ? before.slice(open + 1) : before;
  const district = squash(nearby) || squash(before.split(/[\s(]/)[0]);
  return district ? `${district}|${squash(match[1] ?? match[2])}` : null;
}

const plainTitle = ({ title, supplier }: MyhomeCatalogItem) =>
  `${supplier}|${title.replace(CORRECTION, '').replace(/\s/g, '')}`;

/** 공고일과 지구·블록이 같은 카탈로그 분양 공고를 잇는다. 어느 공고인지 확실하지 않으면 잇지 않는다. */
export function linkSaleNotices(sales: SaleNotice[], catalog: MyhomeCatalogItem[]): SaleNotice[] {
  const candidates = [...new Set(indexHousingRecruitments(catalog).values())].filter(
    ({ kind }) => kind === MyhomeKind.SALE,
  );
  return sales.map((sale) => {
    const key = sale.kind === SaleKind.PRIVATE ? null : saleBlockKey(sale.title);
    const matches = key
      ? candidates.filter(
          (item) => item.announceDate === sale.announceDate && saleBlockKey(item.title) === key,
        )
      : [];
    // 공급기관이 연결하지 않은 정정공고는 제목으로 알아본다.
    const same = new Set(matches.map(plainTitle)).size === 1;
    const corrected = (item: MyhomeCatalogItem) => Number(CORRECTION.test(item.title));
    return {
      ...sale,
      catalogSlugs: same
        ? matches
            .toSorted((a, b) => corrected(b) - corrected(a) || b.slug.localeCompare(a.slug))
            .map(({ slug }) => slug)
        : [],
    };
  });
}
