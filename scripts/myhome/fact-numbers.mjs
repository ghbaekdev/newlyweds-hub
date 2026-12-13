/** 숫자가 원문 글자에 있는지 찾는다. 게시를 막지 않고 품질 보고에만 쓴다. */

const costLabels = {
  depositMinKrw: '최소 보증금',
  depositMaxKrw: '최대 보증금',
  monthlyRentMinKrw: '최소 월세',
  monthlyRentMaxKrw: '최대 월세',
  salePriceMinKrw: '최소 분양가',
  salePriceMaxKrw: '최대 분양가',
};

const exactly = (digits) => new RegExp(`(?<!\\d|\\d\\.)${digits}(?!\\d|\\.\\d)`);

function amountPatterns(value) {
  const patterns = [exactly(value)];
  if (value % 1_000 === 0) patterns.push(exactly(value / 1_000));
  if (value % 10_000 === 0) patterns.push(exactly(value / 10_000));
  const hundredMillions = Math.floor(value / 100_000_000);
  const rest = value % 100_000_000;
  if (hundredMillions && rest === 0) patterns.push(new RegExp(`(?<!\\d)${hundredMillions}억`));
  if (hundredMillions && rest && rest % 10_000 === 0)
    patterns.push(new RegExp(`(?<!\\d)${hundredMillions}억\\s*${rest / 10_000}(?!\\d)`));
  return patterns;
}

function areaPatterns(value) {
  const [whole, decimals = ''] = String(value).split('.');
  return [
    new RegExp(`(?<![\\d.])${whole}${decimals ? `\\.${decimals}` : '(?:\\.0+)?'}0*(?!\\d|\\.\\d)`),
  ];
}

function find(documents, patterns) {
  return documents.flatMap(({ documentHash, pages }) =>
    pages
      .filter(({ text }) => {
        const plain = text.replace(/(?<=\d),(?=\d)/g, '');
        return patterns.some((pattern) => pattern.test(plain));
      })
      .map(({ number, sheet }) => ({ documentHash, page: number ?? sheet })),
  );
}

export function checkFactNumbers(facts, documents) {
  const results = [];
  function check(where, value, patterns, source) {
    const places = find(documents, patterns);
    const cited =
      !source ||
      places.some(
        ({ documentHash, page }) =>
          documentHash === source.documentHash && page === (source.page ?? source.sheet),
      );
    results.push({
      where,
      value,
      status: !places.length ? 'missing' : cited ? 'found' : 'other_page',
      pages: places.map(({ page }) => page),
    });
  }

  for (const { label, monthlyLimitKrwByHouseholdSize: limits, source } of facts.income)
    for (const [size, value] of Object.entries(limits ?? {}))
      check(`소득 ${label} ${size}인`, value, amountPatterns(value), source);
  for (const { label, totalAssetsKrw, carKrw, source } of facts.assets) {
    if (totalAssetsKrw)
      check(`자산 ${label} 총자산`, totalAssetsKrw, amountPatterns(totalAssetsKrw), source);
    if (carKrw) check(`자산 ${label} 자동차`, carKrw, amountPatterns(carKrw), source);
  }
  for (const [key, label] of Object.entries(costLabels))
    if (facts.costs[key]) check(label, facts.costs[key], amountPatterns(facts.costs[key]));
  for (const [key, label] of [
    ['min', '최소 면적'],
    ['max', '최대 면적'],
  ]) {
    const value = facts.exclusiveAreaM2[key];
    if (value) check(label, value, areaPatterns(value));
  }
  return results;
}

const units = { 천원: 1_000, 만원: 10_000 };

/** 표에 옮긴 금액이 원문에 그대로 있는지 본다. 근거 쪽은 따지지 않는다. */
export function checkTableNumbers(sections, documents) {
  return sections.flatMap(({ title, blocks }) => {
    const cells = blocks.flatMap((block) => (block.type === 'table' ? block.rows.flat() : []));
    const amounts = new Map();
    for (const cell of cells)
      for (const [, digits, unit] of cell.matchAll(
        /(?<![\d,.])(\d{1,3}(?:,\d{3})+)(?![\d,])\s*(천원|만원)?/g,
      )) {
        const value = Number(digits.replaceAll(',', ''));
        const patterns = amounts.get(value) ?? [exactly(value)];
        // 별첨 엑셀은 원 단위인데 표에는 만원으로 적기도 한다.
        if (unit) patterns.push(exactly(value * units[unit]));
        amounts.set(value, patterns);
      }
    return [...amounts].map(([value, patterns]) => {
      const pages = find(documents, patterns).map(({ page }) => page);
      return { where: `표 ${title}`, value, status: pages.length ? 'found' : 'missing', pages };
    });
  });
}
