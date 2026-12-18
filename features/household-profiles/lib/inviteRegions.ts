import regions from '../../../data/regions.json' with { type: 'json' };

const maxRegions = 6;

/** 공고가 있는 시·도를 공고가 많은 순으로 고른다. `noticeRegions`는 공고마다의 "시·도|시·군·구" 목록 */
export function inviteRegions(noticeRegions: string[][]) {
  const counts = new Map<string, number>();
  for (const values of noticeRegions) {
    for (const province of new Set(values.map((value) => value.split('|')[0]))) {
      if (Object.hasOwn(regions, province)) counts.set(province, (counts.get(province) ?? 0) + 1);
    }
  }
  const sorted = [...counts]
    .map(([value, count]) => ({ value, label: shortProvince(value), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ko'));
  return { regions: sorted.slice(0, maxRegions), more: sorted.length > maxRegions };
}

/** '서울특별시' → '서울', '경기도' → '경기', '충청북도' → '충북' */
function shortProvince(province: string) {
  return province
    .replace(/(특별자치시|특별자치도|통합특별시|특별시|광역시)$/, '')
    .replace(/^(.)(?:.)(.)도$/, '$1$2')
    .replace(/^(.{2})도$/, '$1');
}
