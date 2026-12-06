"""Extract searchable text, and identify consistently structured selection tables."""

import json
import re
import sys


def cleaned(value):
    return " ".join((value or "").replace("\x00", "").split())


def identify_table(rows):
    if not rows:
        return None
    headers = [cleaned(cell) for cell in rows[0]]
    headers_compact = [header.replace(" ", "") for header in headers]
    if headers_compact[:2] == ["순위", "자격요건"]:
        label = "입주 순위"
    elif headers_compact[:3] in (
        ["평가항목", "평가요소", "배점"],
        ["배점항목", "평가요소", "점수"],
    ):
        label = "배점 기준"
    else:
        return None

    width = len(headers)
    data = [[cleaned(cell) for cell in row] for row in rows[1:]]
    if not data or not all(len(row) == width and all(row[:3]) for row in data):
        return None
    if label == "입주 순위" and not all(re.fullmatch(r"\d+\s*순위", row[0]) for row in data):
        return None
    return {"label": label, "headers": headers, "rows": data}


def sale_tables(page):
    verified = []
    for table in page.find_tables():
        rows = table.extract()
        if not rows:
            continue
        keys = [re.sub(r"\s+", "", cell or "") for cell in rows[0]]
        columns = [
            [index for index, key in enumerate(keys) if re.fullmatch(pattern, key)]
            for pattern in (r"(?:주택형(?:\(타입\))?|세부평형|주택타입)", r"층별|층", r"구분|선택구분", r"주택가격|분양가|공급금액")
        ]
        if not all(columns) or any(len(matches) != 1 for matches in columns[1:]):
            continue
        left, top, right, _bottom = table.bbox
        heading = page.crop((left, max(page.bbox[1], top - 36), right, top)).extract_text() or ""
        units = re.findall(r"단위\s*:\s*(천원|만원|원)", re.sub(r"\s+", " ", heading))
        if len(units) != 1:
            continue
        scale = {"원": 1, "천원": 1000, "만원": 10000}[units[0]]
        type_columns, [floor], [option], [price] = columns
        payments = [(i, cleaned(rows[0][i])) for i, key in enumerate(keys)
                    if re.fullmatch(r"계약금.*|(?:\d+차)?중도금.*|잔금.*", key)]
        timing = (rows[1] if len(rows) > 1 and rows[1][price] is None else None)

        def amount(value):
            raw = re.sub(r"\s+", "", value or "")
            return int(raw.replace(",", "")) * scale if re.fullmatch(r"\d{1,3}(?:,\d{3})+|\d{1,10}", raw) else None

        def scope(index, column):
            if rows[index][column] is not None:
                return cleaned(rows[index][column])
            row_mid = (table.rows[index].bbox[1] + table.rows[index].bbox[3]) / 2
            for earlier in range(index - 1, 0, -1):
                box = table.rows[earlier].cells[column]
                if box:
                    return cleaned(rows[earlier][column]) if box[1] < row_mid < box[3] else ""
            return ""

        for index, row in enumerate(rows[1:], 1):
            cost = amount(row[price])
            name = " / ".join(filter(None, (scope(index, c) for c in type_columns)))
            level, variant = scope(index, floor), scope(index, option)
            if not (0 < (cost or 0) <= 9007199254740991 and name and level and variant):
                continue
            payment_values = [(label, cleaned(timing[i]) if timing else "", amount(row[i])) for i, label in payments]
            schedule = (" · ".join(" ".join(filter(None, (label, date, f"{value:,}원")))
                                   for label, date, value in payment_values)
                        if timing and payment_values and all(date and value is not None for _, date, value in payment_values) else None)
            verified.append({
                "unit": f"{name} · {level} · {variant}", "audience": "공급금액표 기준",
                "priceKrw": cost, "paymentSchedule": schedule,
                "page": page.page_number, "routeIds": ["general"],
            })
    return verified


def rent_tables(page):
    verified = []
    for table in page.find_tables():
        rows = table.extract()
        if len(rows) < 3 or len(rows[0]) > 24 or not any("보증금" in str(r) for r in rows[:3]):
            continue
        cells = {box: rows[i][j] for i, row in enumerate(table.rows)
                 for j, box in enumerate(row.cells) if box}

        def center(cells, axis):
            box = min((box for box in cells if box), key=lambda b: b[axis + 2] - b[axis])
            return (box[axis] + box[axis + 2]) / 2

        xs = [center(column.cells, 0) for column in table.columns]
        ys = [center(row.cells, 1) for row in table.rows]

        def cell_at(row, column):
            y, x = ys[row], xs[column]
            matches = [cells[box] for box in cells if box[0] < x < box[2] and box[1] < y < box[3]]
            return cleaned(matches[0]) if len(matches) == 1 else ""

        def number(value, scale):
            text = re.sub(r"\s+", "", value)
            if not re.fullmatch(r"\d{1,3}(?:,\d{3})+|\d{1,10}", text):
                return None
            result = int(text.replace(",", "")) * scale
            return result if result <= 9007199254740991 else None

        body = next((i for i, row in enumerate(rows)
                     if sum(number(cleaned(v), 1) is not None for v in row) >= 3), None)
        if body is None or not 1 <= body <= 3:
            continue
        headers = [list(dict.fromkeys(filter(None, (cell_at(i, c) for i in range(body)))))
                   for c in range(len(rows[0]))]
        normalized = [[re.sub(r"\s+", "", label) for label in chain] for chain in headers]
        identifiers = [c for c, chain in enumerate(normalized)
                       if set(chain) & {"단지구분", "주택구분", "청약구분", "주택유형", "공급형",
                                        "주택형", "동별", "층별", "동", "호수", "호"}]
        audiences = [c for c, chain in enumerate(normalized)
                     if any(re.fullmatch(r"공급대상(?:\(계층\))?", h) for h in chain)]
        conversions = [c for c, chain in enumerate(normalized)
                       if any(h in {"증감구분", "전환보증금(천원)", "전환보증금(원)"} for h in chain)]
        if not identifiers or len(audiences) > 1:
            continue

        def header(c, pattern):
            return next((re.fullmatch(pattern, h) for h in normalized[c] if re.fullmatch(pattern, h)), None)

        def deposit_header(column):
            chain = normalized[column]
            match = header(column, r"임대보증금\((원|천원)\)")
            return match if match and (chain[-1] == match[0] or chain[-1] in ("계", "합계", "총액")) else None

        for deposit, chain in enumerate(normalized):
            deposit_unit = deposit_header(deposit)
            if not deposit_unit:
                continue
            group = [h for h in chain if "전환시임대조건" in h or "월평균소득" in h]
            rents = [(c, header(c, r"월임대료\((원|천원)\)")) for c in range(len(headers))
                     if [h for h in normalized[c] if "전환시임대조건" in h or "월평균소득" in h] == group]
            rents = [(c, match) for c, match in rents if match]
            if len(rents) != 1 or any(other != deposit and
                   deposit_header(other) and
                   [h for h in normalized[other] if "전환시임대조건" in h or "월평균소득" in h] == group
                   for other in range(len(headers))):
                continue
            monthly, monthly_unit = rents[0]
            income_group = next((h for h in headers[deposit] if "월평균소득" in re.sub(r"\s+", "", h)), "")
            conversion_group = next((h for h in headers[deposit] if "전환시임대조건" in re.sub(r"\s+", "", h)), "")
            if not audiences and not income_group:
                continue
            for i, row in enumerate(rows[body:], body):
                if row[deposit] is None or row[monthly] is None:
                    continue
                unit = " · ".join(dict.fromkeys(filter(None, (cell_at(i, c) for c in identifiers))))
                audience = cell_at(i, audiences[0]) if audiences else income_group
                deposit_value = number(cell_at(i, deposit), 1000 if deposit_unit[1] == "천원" else 1)
                monthly_value = number(cell_at(i, monthly), 1000 if monthly_unit[1] == "천원" else 1)
                if not unit or not audience or deposit_value is None or monthly_value is None:
                    continue
                condition = ("기본" if any("전환시임대조건" in h for chain in normalized for h in chain)
                             else "임대조건")
                if conversion_group:
                    labels = list(dict.fromkeys(filter(None, (cell_at(i, c) for c in conversions))))
                    labels = [label for label in labels if re.fullmatch(r"전환\s*\d+|\([+-]\)|[+-]", label)]
                    if not labels:
                        continue
                    condition = " · ".join([conversion_group, *labels])
                verified.append({
                    "unit": unit, "audience": audience, "condition": condition,
                    "depositKrw": deposit_value, "monthlyRentKrw": monthly_value,
                    "contractKrw": None, "balanceKrw": None,
                    "page": page.page_number, "routeIds": ["general"],
                })
    return verified


def extract(filename):
    import pdfplumber

    pages = []
    sections = []
    with pdfplumber.open(filename) as document:
        for page in document.pages:
            text = (page.extract_text(layout=True) or "").replace("\x00", "").strip()
            page_data = {"number": page.page_number, "text": text}
            if re.search(r"공급금액|주택가격|분양가", text):
                amounts = sale_tables(page)
                if amounts:
                    page_data["saleTerms"] = amounts
            if re.search(r"임대보증금|월임대료", text):
                rents = rent_tables(page)
                if rents:
                    page_data["rentTerms"] = rents
            pages.append(page_data)
            # Full documents are retained, but automatic display uses only recognized tables.
            if "평가요소" in text.replace(" ", "") or "자격요건" in text.replace(" ", ""):
                for rows in page.extract_tables():
                    section = identify_table(rows)
                    if section:
                        sections.append({**section, "sourcePage": page.page_number})
            page.close()
    return {
        "schemaVersion": 4,
        "pageCount": len(pages),
        "textPages": sum(bool(re.search(r"[가-힣A-Za-z]{2,}", page["text"])) for page in pages),
        "pages": pages,
        "sections": sections,
    }


def page_index(filename):
    from pypdfium2 import PdfDocument

    with PdfDocument(filename) as document:
        pages = [
            {"number": number, "text": ""}
            for number in range(1, len(document) + 1)
        ]
    return {"schemaVersion": 4, "pageCount": len(pages), "textPages": 0, "pages": pages, "sections": []}


if __name__ == "__main__":
    reader = page_index if "--page-index" in sys.argv[2:] else extract
    print(json.dumps(reader(sys.argv[1]), ensure_ascii=False))
