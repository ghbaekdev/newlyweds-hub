"""Extract searchable text, and identify consistently structured selection tables."""

import hashlib
import json
import re
import sys
from datetime import date, time
from pathlib import Path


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


def income_tables(page):
    result = []
    lines = page.extract_text_lines(return_chars=False)
    for table in page.find_tables():
        rows = table.extract()
        if not rows or cleaned(rows[0][0]) != "구분" or len(rows[0]) < 3:
            continue
        if not all(re.fullmatch(r"\d+인\s*가구", cleaned(text)) for text in rows[0][1:]):
            continue
        header = table.rows[0].cells
        if any(box is None for box in header):
            continue
        left, top, right, bottom = table.bbox

        def source(line):
            return {"text": line["text"], "bbox": [line[key] for key in ("x0", "top", "x1", "bottom")]}

        before = [line for line in lines if top - 160 <= line["top"] < top and line["bottom"] <= top]
        nearby = []
        for line in lines:
            if bottom <= line["top"] <= bottom + 55:
                if re.match(r"^※.*자산기준\s*\([^)]*순위\)\s*$", line["text"]) and "소득" not in line["text"]:
                    break
                nearby.append(line)
        captions = [source(line) for line in before if
                    re.search(r"전년도 도시근로자.*월평균소득 금액\(원\)", line["text"])]
        defaults = [source(line) for line in before if
                    re.search(r"1[·ㆍ]2[·ㆍ]3[·ㆍ]4[·ㆍ]5.*월평균소득의\s*\d+%\s*이하", line["text"])]
        duals = [source(line) for line in before if
                 re.search(r"본인 및 배우자 모두 소득이 있는 경우\s*\d+%\s*이하", line["text"])]
        if not (len(captions) == len(defaults) == len(duals) == 1):
            continue
        notes = [source(line) for line in nearby if re.match(r"^[*※]", line["text"])]
        known_notes = [note for note in notes if
                       re.search(r"가산 적용한 금액|소득[·ㆍ]자산 검증 불필요", note["text"])]
        unresolved = [note for note in notes if note not in known_notes]
        expected_ratios = [re.search(r"(\d+%)\s*이하", note["text"])[1]
                           for note in (defaults[0], duals[0])]
        found_ratios = set()
        cells = []
        for index, row in enumerate(rows[1:], 1):
            row_boxes = table.rows[index].cells
            marker = row_boxes[0]
            if not marker or not re.fullmatch(r"\d+%", cleaned(row[0])):
                continue
            found_ratios.add(cleaned(row[0]))
            for column in range(1, len(header)):
                x0, _, x1, _ = header[column]
                box = (x0, marker[1], x1, marker[3])
                inside = left <= x0 < x1 <= right and top <= marker[1] < marker[3] <= bottom
                actual = row_boxes[column]
                # Recover missing extract_tables cells only where no other row cell crosses the column.
                overlaps = any(other and other[0] < x1 - 0.5 and other[2] > x0 + 0.5
                               for j, other in enumerate(row_boxes) if j != column)
                raw = cleaned(page.crop(box).extract_text()) if inside and not overlaps else ""
                text = cleaned(row[column])
                cells.append({
                    "row": index + 1, "column": column + 1,
                    "ratio": {"text": cleaned(row[0]), "bbox": marker},
                    "size": {"text": cleaned(rows[0][column]), "bbox": header[column]},
                    "amount": {"text": raw, "bbox": box},
                    "ambiguous": bool(overlaps or (actual and (text != raw or
                                      any(abs(a - b) > 1 for a, b in zip(actual, box))))),
                })
        result.append({"bbox": table.bbox, "caption": captions[0], "default": defaults[0],
                       "dual": duals[0], "footnotes": known_notes, "unresolvedFootnotes": unresolved,
                       "cells": cells, "columnCount": len(header) - 1,
                       "missingRatios": [ratio for ratio in expected_ratios if ratio not in found_ratios]})
    return result


def long_lease_tables(page):
    sections = {"supply": [], "rentTerms": [], "stages": []}
    for table in page.find_tables():
        original_rows = table.extract()
        rows = [[re.sub(r"\s+", "", v or "") for v in row] for row in original_rows]
        if len(rows) < 2 or not rows[0] or rows[0][0] not in ("단지명", "구분"):
            continue
        left, top, right, bottom = table.bbox
        before = cleaned(page.crop((left, max(page.bbox[1], top - 38), right, top)).extract_text())
        after = cleaned(page.crop((left, bottom, right, min(page.bbox[3], bottom + 43))).extract_text())

        def source(index, label, columns, **extra):
            boxes = table.rows[index].cells
            return {"page": page.page_number, "routeIds": [],
                    "sourceLabel": f"원문 {page.page_number}쪽 · {label}",
                    "structuredEvidence": {"bbox": table.bbox, "row": index + 1,
                                           "cells": [boxes[c] for c in columns], **extra}}

        def covers_header(column, children):
            parent = table.rows[0].cells[column]
            boxes = [table.rows[1].cells[c] for c in children]
            return parent and all(box and parent[0] <= box[0] < box[2] <= parent[2] for box in boxes)

        if (before.endswith("모집대상 주택") and len(rows) >= 3 and
                rows[0] == ["단지명", "주택형", "주거전용", "주거공용", "기타공용", "합계", "구조/난방",
                            "관리호수", "대기예비자", "모집호수", "", ""] and
                rows[1][9:] == ["계", "입주자", "예비자"] and covers_header(9, (9, 10, 11))):
            for index, row in enumerate(rows[2:], 2):
                if not (row[0] and row[1] and re.fullmatch(r"\d+(?:\.\d+)?", row[2]) and
                        all(re.fullmatch(r"\d{1,6}", row[c]) for c in (9, 11)) and
                        re.fullmatch(r"\d{1,6}|-", row[10]) and
                        all(table.rows[index].cells[c] for c in (0, 1, 2, 9, 10, 11))):
                    continue
                total, reserves = int(row[9]), int(row[11])
                residents = 0 if row[10] == "-" else int(row[10])
                if reserves and total == residents + reserves:
                    sections["supply"].append({"unit": cleaned(original_rows[index][0]) + " " + row[1],
                                               "audience": "신규 예비입주자", "quantity": reserves,
                                               "area": row[2] + "㎡",
                                               **source(index, "모집대상 주택", (0, 1, 2, 9, 10, 11))})

        if (before.endswith("임대조건") and len(rows) >= 3 and
                rows[0] == ["단지명", "주택형", "임대보증금(원)", "", "", "비고"] and
                rows[1][2:5] == ["계", "계약금(계약시)", "잔금(입주시)"] and covers_header(2, (2, 3, 4))):
            note = re.match(r"^[•※]\s*(본 단지의 임대조건은 임대보증금으로만 구성되며,\s*임대보증금의 임대료 전환은 불가합니다\.)", after)
            if not note:
                continue
            for index, row in enumerate(rows[2:], 2):
                if not (row[0] and row[1] and row[5] in ("", "-") and
                        all(re.fullmatch(r"\d{1,3}(?:,\d{3})+|\d{1,10}", value) for value in row[2:5]) and
                        all(table.rows[index].cells[c] for c in range(5))):
                    continue
                deposit, contract, balance = (int(value.replace(",", "")) for value in row[2:5])
                if deposit > 0 and deposit == contract + balance:
                    sections["rentTerms"].append({"unit": cleaned(original_rows[index][0]) + " " + row[1],
                                                   "audience": "공고 임대조건", "condition": "보증금만 납부 · 월세 전환 불가",
                                                   "depositKrw": deposit, "contractKrw": contract, "balanceKrw": balance,
                                                   "monthlyRentKrw": 0,
                                                   **source(index, "임대조건", range(5), note=note[1])})

        scope = re.search(r"인터넷 신청\s*\((전용면적[^()]+)\)", before)
        if ("공급일정" not in before or not scope or
                rows[0] != ["구분", "", "", "신청접수", "신청방법", "서류제출대상자발표", "서류제출기간", "당첨자발표", "현장접수계약장소"] or
                not rows[1][4].startswith("인터넷신청GH주택청약센터")):
            continue
        for index, row in enumerate(rows[1:], 1):
            date_box = table.rows[index].cells[3]
            if not date_box or not re.fullmatch(r"\d+(?:~\d+)?순위", row[2]):
                continue
            center = (date_box[1] + date_box[3]) / 2
            groups = [(cells[1], rows[i][1]) for i, cells in
                      enumerate([item.cells for item in table.rows])
                      if i and cells[1] and cells[1][1] < center < cells[1][3]]
            if len(groups) != 1 or not re.fullmatch(r"월평균소득\d+%(?:이하|초과~\d+%이하)", groups[0][1]):
                continue
            match = re.fullmatch(r"[‘']?(\d{2}|20\d\d)\.(\d{1,2})\.(\d{1,2})\.\([월화수목금토일]\)\((\d{2}:\d{2})~(\d{2}:\d{2})\)", row[3])
            if not match:
                continue
            year, month, day, opens, closes = match.groups()
            try:
                calendar = date(int(year) + (2000 if len(year) == 2 else 0), int(month), int(day))
                start, end = time.fromisoformat(opens), time.fromisoformat(closes)
            except ValueError:
                continue
            if start >= end or "월화수목금토일"[calendar.weekday()] not in row[3]:
                continue
            sections["stages"].append({"stage": "application", "label": scope[1] + " · " + groups[0][1] + " · " + row[2],
                                       "channel": "GH주택청약센터 인터넷 신청",
                                       "startsAt": f"{calendar}T{start}+09:00", "endsAt": f"{calendar}T{end}+09:00",
                                       "relativeRule": ("선순위 신청자가 모집호수를 초과하면 후순위 접수 미진행"
                                                        if "후순위 접수를 진행하지 않습니다" in after else None),
                                       **source(index, "공급일정", (2, 3), group=groups[0][0])})
    return {name: rows for name, rows in sections.items() if rows}


def extract(filename):
    import pdfplumber

    pages = []
    sections = []
    with pdfplumber.open(filename) as document:
        for page in document.pages:
            page_data = {"number": page.page_number, "text": "", "status": "parse_error"}
            try:
                text = (page.extract_text(layout=True) or "").replace("\x00", "").strip()
                page_data = {"number": page.page_number, "text": text, "status": "text" if re.search(r"[가-힣A-Za-z]{2,}", text) else "ocr_needed"}
                if "가구원수별" in re.sub(r"\s+", "", text) and "월평균소득" in re.sub(r"\s+", "", text):
                    tables = income_tables(page)
                    if tables:
                        page_data["incomeTables"] = tables
                supply = re.findall(r"다가구\s*등\s*주택\s*([\d,]+)\s*호\s*\([^)]*첨부[^)]*주택\s*목록", text)
                if len(supply) == 1:
                    page_data["attachedSupplyCount"] = int(supply[0].replace(",", ""))
                if re.search(r"공급금액|주택가격|분양가", text):
                    amounts = sale_tables(page)
                    if amounts:
                        page_data["saleTerms"] = amounts
                if re.search(r"임대보증금|월임대료", text):
                    rents = rent_tables(page)
                    if rents:
                        page_data["rentTerms"] = rents
                if re.search(r"모집대상\s*주택|임대보증금|인터넷\s*신청", text):
                    for name, verified in long_lease_tables(page).items():
                        page_data.setdefault(name, []).extend(verified)
                # Full documents are retained, but automatic display uses only recognized tables.
                if "평가요소" in text.replace(" ", "") or "자격요건" in text.replace(" ", ""):
                    for rows in page.extract_tables():
                        section = identify_table(rows)
                        if section:
                            sections.append({**section, "sourcePage": page.page_number})
            except Exception as error:
                page_data["status"] = "parse_error"
                page_data["errorType"] = type(error).__name__
            pages.append(page_data)
            page.close()
    return {
        "schemaVersion": 7,
        "documentHash": hashlib.sha256(Path(filename).read_bytes()).hexdigest(),
        "status": ("page_index" if all(page["status"] == "parse_error" for page in pages)
                   else "partial" if any(page["status"] == "parse_error" for page in pages)
                   else "parsed"),
        "pageCount": len(pages),
        "textPages": sum(bool(re.search(r"[가-힣A-Za-z]{2,}", page["text"])) for page in pages),
        "pages": pages,
        "sections": sections,
    }


def page_index(filename):
    from pypdfium2 import PdfDocument

    with PdfDocument(filename) as document:
        pages = [
            {"number": number, "text": "", "status": "parse_error"}
            for number in range(1, len(document) + 1)
        ]
    return {"schemaVersion": 7, "status": "page_index",
            "documentHash": hashlib.sha256(Path(filename).read_bytes()).hexdigest(),
            "pageCount": len(pages), "textPages": 0, "pages": pages, "sections": []}


def pdf_text(filename):
    from pypdfium2 import PdfDocument

    pages = []
    with PdfDocument(filename) as document:
        for number in range(1, len(document) + 1):
            # One damaged page must not hide the page count of the document.
            try:
                text = document[number - 1].get_textpage().get_text_range()
            except Exception:
                text = ""
            pages.append({"number": number, "text": text.replace("\x00", "").strip()})
    return {"pageCount": len(pages),
            "textPages": sum(bool(re.search(r"[가-힣A-Za-z]{2,}", page["text"])) for page in pages),
            "pages": pages}


def sheet_text(filename):
    from openpyxl import load_workbook

    workbook = load_workbook(filename, read_only=True, data_only=True)
    try:
        pages = []
        for sheet in workbook.worksheets:
            rows = (" ".join(str(value).strip() for value in row if value is not None)
                    for row in sheet.iter_rows(values_only=True))
            pages.append({"sheet": sheet.title, "text": "\n".join(row for row in rows if row)})
    finally:
        workbook.close()
    return {"pageCount": None, "textPages": len(pages), "pages": pages}


if __name__ == "__main__":
    if "--text" in sys.argv[2:]:
        reader = sheet_text if sys.argv[1].endswith(".xlsx") else pdf_text
    else:
        reader = page_index if "--page-index" in sys.argv[2:] else extract
    print(json.dumps(reader(sys.argv[1]), ensure_ascii=False))
