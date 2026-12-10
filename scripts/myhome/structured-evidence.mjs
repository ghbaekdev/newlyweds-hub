const compact = (text) => text?.replace(/\s+/gu, '') ?? '';
const amount = (text) => {
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.0+)?원?$/u.test(text ?? '')) return null;
  const value = Number(text.replace(/[,원]/gu, ''));
  return Number.isSafeInteger(value) ? value : null;
};

function coordinate(cell) {
  const match = /^([A-Z]+)([1-9]\d*)$/u.exec(cell ?? '');
  if (!match) return [];
  const column = [...match[1]].reduce(
    (result, letter) => result * 26 + letter.charCodeAt(0) - 64,
    0,
  );
  return [column, Number(match[2])];
}

function covers(header, column, dataRow) {
  const [left, top] = coordinate(header.cell);
  const [first, last = first] = (header.range ?? header.cell).split(':');
  const [start, startRow] = coordinate(first);
  const [right, bottom] = coordinate(last);
  return (
    left === start &&
    top === startRow &&
    left <= column &&
    column <= right &&
    top <= bottom &&
    bottom < dataRow
  );
}

const identifierLabels = {
  group: /^(?:모집단위\(주택군\)|주택군이름|주택군|지자체명)$/u,
  address: /^(?:주소|도로명주소)$/u,
  building: /^(?:동|동번호)$/u,
  unit: /^(?:호|호수)$/u,
  zeroDeposit: /^무보증월세가능여부$/u,
};

function checkIdentifiers(unit) {
  return Object.entries(identifierLabels).every(([key, label]) => {
    const value = unit.identifiers?.[key];
    if (!value) return ['building', 'zeroDeposit'].includes(key) && unit[key] == null;
    const [column, row] = coordinate(value.data.cell);
    return (
      label.test(compact(value.header.text)) &&
      covers(value.header, column, row) &&
      row === unit.row &&
      value.data.text === (unit[key] ?? '') &&
      (key !== 'zeroDeposit' || ['가능', '불가'].includes(unit[key]))
    );
  });
}

function checkRent(unit, rent) {
  if (!rent.explicitWon || !rent.explicitScope || !rent.data || !rent.headers) return false;
  const columns = [
    ['deposit', rent.depositColumn, /^(?:임대)?보증금(?:\(원\))?$/u, rent.depositKrw],
    ['monthly', rent.monthlyRentColumn, /^(?:월)?임대료(?:\(원\))?$/u, rent.monthlyRentKrw],
  ];
  if (
    !columns.every(([key, expected, label, value]) => {
      const cell = rent.data[key];
      const [column, row] = coordinate(cell.cell);
      const headers = rent.headers[key];
      return (
        expected === column &&
        row === unit.row &&
        Number.isSafeInteger(value) &&
        amount(cell.text) === value &&
        label.test(compact(headers.at(-1)?.text)) &&
        headers.every((header) => covers(header, column, row))
      );
    })
  )
    return false;
  const { deposit, monthly } = rent.headers;
  const shared = deposit.slice(0, -1);
  const monthlyScope = monthly.slice(0, -1);
  if (
    shared.length !== monthlyScope.length ||
    shared.some((header, index) => {
      const other = monthlyScope[index];
      return header.text !== other.text || coordinate(header.cell)[1] !== coordinate(other.cell)[1];
    })
  )
    return false;
  const unitGroup = shared.some(({ text }) => compact(text) === '임대조건(원)');
  if (
    !unitGroup &&
    ![deposit, monthly].every((headers) => compact(headers.at(-1).text).endsWith('(원)'))
  )
    return false;
  const qualifier = shared
    .map(({ text }) => text)
    .filter((text) => !['임대조건', '임대조건(원)'].includes(compact(text)))
    .join(' · ');
  return (
    rent.qualifier === (qualifier || (unit.rents.length === 1 ? '공고의 주택별 임대조건' : null))
  );
}

export function verifySpreadsheetRows(parsed, documentHash) {
  const accepted = new Map();
  const conflicts = new Set();
  const held = [];
  const households = new Set();
  for (const unit of parsed.housingUnits ?? []) {
    households.add(JSON.stringify([unit.address, unit.building ?? null, unit.unit]));
    for (const rent of unit.rents) {
      const location = { sheet: unit.sheet, row: unit.row, deposit: rent.data?.deposit.cell };
      const notes = unit.footnotes ?? [];
      const unknown = unit.unresolvedFootnotes ?? [];
      const invalidNote = notes.some((note) => {
        const [column, row] = coordinate(note.cell);
        const firstHeader = Math.min(
          ...(rent.headers?.deposit ?? []).map(({ cell }) => coordinate(cell)[1]),
        );
        return (
          column !== note.column ||
          row !== note.row ||
          column !== 1 ||
          row >= firstHeader ||
          !/임대조건.*계약|계약.*임대조건/u.test(compact(note.text)) ||
          !/변경될수있|변동될수있|달라질수있/u.test(compact(note.text)) ||
          (note.range &&
            ![rent.depositColumn, rent.monthlyRentColumn].every((column) =>
              covers(note, column, firstHeader),
            ))
        );
      });
      if (
        parsed.documentHash !== documentHash ||
        !unit.group ||
        !unit.address ||
        !unit.unit ||
        !checkIdentifiers(unit) ||
        !checkRent(unit, rent) ||
        invalidNote ||
        unknown.length
      ) {
        held.push({
          ...location,
          code: invalidNote || unknown.length ? 'footnote_scope' : 'evidence_mismatch',
          ...(unknown.length && { notes: unknown.map(({ cell }) => cell) }),
        });
        continue;
      }
      const key = JSON.stringify([unit.address, unit.building ?? null, unit.unit, rent.qualifier]);
      if (accepted.has(key)) {
        if (!conflicts.has(key))
          held.push({ ...accepted.get(key).location, code: 'duplicate_scope' });
        held.push({ ...location, code: 'duplicate_scope' });
        conflicts.add(key);
      } else {
        accepted.set(key, {
          unit,
          rent,
          location,
          evidence: {
            sheet: unit.sheet,
            data: rent.data,
            headers: rent.headers,
            identifiers: unit.identifiers,
          },
          footnotes: notes.map(({ cell, text }) => ({ text, locator: `${unit.sheet} ${cell}` })),
        });
      }
    }
  }
  const rows = [...accepted].filter(([key]) => !conflicts.has(key)).map(([, row]) => row);
  return { accepted: rows, withheld: held.length, held, households: households.size };
}

const validBox = (box) =>
  box?.length === 4 && box.every(Number.isFinite) && box[0] < box[2] && box[1] < box[3];

function incomeCell(table, cell, page) {
  const [ratio, size, value] = [
    /^(\d+)%$/u.exec(cell.ratio.text)?.[1],
    /^(\d+)인가구$/u.exec(compact(cell.size.text))?.[1],
    /원$/u.test(cell.amount.text) ? amount(cell.amount.text) : null,
  ];
  const [box, header, marker] = [cell.amount.bbox, cell.size.bbox, cell.ratio.bbox];
  if (
    !ratio ||
    !size ||
    value == null ||
    cell.ambiguous ||
    table.unresolvedFootnotes?.length ||
    ![box, header, marker, table.bbox].every(validBox) ||
    box[0] !== header[0] ||
    box[2] !== header[2] ||
    box[1] !== marker[1] ||
    box[3] !== marker[3] ||
    header[3] > box[1] ||
    marker[2] > box[0] ||
    box[0] < table.bbox[0] ||
    box[1] < table.bbox[1] ||
    box[2] > table.bbox[2] ||
    box[3] > table.bbox[3] ||
    !/가구원수별.*월평균소득금액\(원\)/u.test(compact(table.caption.text))
  )
    return null;
  const single = /1[·ㆍ]2[·ㆍ]3[·ㆍ]4[·ㆍ]5.*월평균소득의\s*(\d+)%\s*이하/u.exec(
    table.default.text,
  )?.[1];
  const dual = /본인 및 배우자 모두 소득이 있는 경우\s*(\d+)%\s*이하/u.exec(table.dual.text)?.[1];
  if (!single || !dual || single === dual || (ratio !== single && ratio !== dual)) return null;
  const isDual = ratio === dual;
  return {
    householdType: 'all',
    employment: isDual ? 'dual_income' : 'single_or_default',
    householdSize: Number(size),
    limitPercent: Number(ratio),
    limitKrw: value,
    qualifier: isDual ? '1~5순위 · 본인 및 배우자 모두 소득이 있는 경우' : '1~5순위 기본 기준',
    page,
    routeIds: ['general'],
    structuredEvidence: {
      table: table.bbox,
      row: cell.row,
      column: cell.column,
      value: cell.amount,
      header: cell.size,
      ratio: cell.ratio,
      caption: table.caption,
      condition: isDual ? { ranks: table.default, ...table.dual } : table.default,
    },
    footnotes: table.footnotes.map(({ text, bbox }) => ({ text, locator: `원문 ${page}쪽`, bbox })),
  };
}

export function verifyIncomeTables(pages) {
  const confirmed = new Map();
  const conflicts = new Set();
  const held = [];
  for (const page of pages) {
    for (const table of page.incomeTables ?? []) {
      for (const ratio of table.missingRatios ?? []) {
        for (let column = 2; column <= table.columnCount + 1; column++) {
          held.push({ page: page.number, table: table.bbox, ratio, column, code: 'missing_ratio' });
        }
      }
      for (const cell of table.cells) {
        const location = {
          page: page.number,
          row: cell.row,
          column: cell.column,
          bbox: cell.amount.bbox,
        };
        const row = incomeCell(table, cell, page.number);
        if (!row) {
          held.push({
            ...location,
            code: table.unresolvedFootnotes?.length ? 'footnote_scope' : 'evidence_mismatch',
          });
          continue;
        }
        const key = JSON.stringify([row.householdSize, row.limitPercent]);
        if (confirmed.has(key)) {
          if (!conflicts.has(key))
            held.push({ ...confirmed.get(key).location, code: 'duplicate_scope' });
          held.push({ ...location, code: 'duplicate_scope' });
          conflicts.add(key);
        } else {
          confirmed.set(key, { row, location });
        }
      }
    }
  }
  const accepted = [...confirmed]
    .filter(([key]) => !conflicts.has(key))
    .map(([, entry]) => entry.row);
  return { accepted, withheld: held.length, held };
}
