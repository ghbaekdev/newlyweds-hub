"""Read official housing spreadsheet rows with source coordinates."""

import hashlib
import json
import math
import re
import sys
from pathlib import Path
from xml.etree.ElementTree import iterparse
from zipfile import ZipFile

from openpyxl import load_workbook
from openpyxl.utils.cell import get_column_letter, range_boundaries


def clean(value):
    return "" if value is None else " ".join(str(value).split())


def money(value):
    text = clean(value)
    if len(text) > 28 or not re.fullmatch(r"(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.0+)?원?", text):
        return None
    amount = int(text.replace(",", "").rstrip("원").split(".")[0])
    return amount if amount <= 9007199254740991 else None


def merged_headers(filename, worksheet):
    ranges = []
    tag = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}mergeCell"
    with ZipFile(filename) as archive, archive.open(worksheet._worksheet_path) as source:
        for _, element in iterparse(source):
            if element.tag == tag:
                left, top, right, bottom = range_boundaries(element.attrib["ref"])
                if right <= 100 and bottom <= 10000:
                    ranges.append((top, left, bottom, right, element.attrib["ref"]))
            element.clear()
    return ranges


def reference(row, column, text, merged=None):
    return {"cell": f"{get_column_letter(column)}{row}", "text": clean(text),
            **({"range": merged} if merged else {})}


def header_cells(ranges, row, values, history):
    expanded = [reference(row, column, value) for column, value in enumerate(values, 1)]
    for top, left, bottom, right, merged in ranges:
        if top <= row <= bottom and right <= len(values):
            original = values if top == row else history.get(top)
            if original and original[left - 1] is not None:
                expanded[left - 1:right] = [reference(top, left, original[left - 1], merged)] * (right - left + 1)
    return expanded


def housing_columns(cells, previous, parent):
    values = [cell["text"] for cell in cells]
    names = [re.sub(r"\s+", "", clean(v)) for v in values]
    aliases = {
        "group": ("모집단위(주택군)", "주택군이름", "주택군", "지자체명"),
        "address": ("주소", "도로명주소"),
        "building": ("동", "동번호"),
        "unit": ("호", "호수"),
        "netAreaSqm": ("전용면적(㎡)", "전용면적"),
        "housingType": ("주택유형",),
        "zeroDeposit": ("무보증월세가능여부",),
    }
    columns = {}
    for key, labels in aliases.items():
        matches = [index for index, label in enumerate(names) if label in labels]
        if len(matches) > 1:
            return None
        if matches:
            columns[key] = matches[0]
    if not {"group", "address", "unit"} <= columns.keys():
        return None
    pairs = [
        i
        for i, label in enumerate(names[:-1])
        if label in ("임대보증금", "임대보증금(원)", "보증금", "보증금(원)")
        and names[i + 1] in ("월임대료", "월임대료(원)", "임대료", "임대료(원)")
    ]
    if not pairs:
        return None
    amounts = []
    levels = [level for level in (parent, previous) if level]
    identifiers = {key: cells[index] for key, index in columns.items()}
    for i in pairs:
        chains = [
            list({cell["cell"]: cell for cell in
                  [*(level[column] for level in levels), cells[column]] if cell["text"]}.values())
            for column in (i, i + 1)
        ]
        deposit_headers, monthly_headers = chains
        shared = [level[i] for level in levels if level[i]["text"] and
                  level[i]["text"] == level[i + 1]["text"]]
        # Keep older unmerged scope labels in the inventory. Verification checks the header span.
        labels = [level[i]["text"] for level in levels
                  if level[i]["text"] and (level[i] in shared or not level[i + 1]["text"])
                  and re.sub(r"\s+", "", level[i]["text"]) not in ("임대조건", "임대조건(원)")]
        qualifier = " · ".join(labels)
        unit_group = any(re.sub(r"\s+", "", cell["text"]) == "임대조건(원)" for cell in shared)
        explicit_won = unit_group or all(names[column].endswith("(원)") for column in (i, i + 1))
        single_scope = len(pairs) == 1 and explicit_won and not qualifier
        matches_pair = all(not level[i + 1]["text"] or level[i]["text"] == level[i + 1]["text"]
                           for level in levels)
        explicit_scope = matches_pair and bool(single_scope or qualifier) and qualifier not in (
            "기본 임대조건", "임대료→보증금 최대전환시",
        )
        amounts.append((i, qualifier or ("공고의 주택별 임대조건" if single_scope else None),
                        explicit_won, explicit_scope, {"deposit": deposit_headers, "monthly": monthly_headers}))
    return columns, identifiers, amounts


def housing_unit(sheet, number, values, layout, contiguous):
    columns, headers, amounts = layout
    identifiers = {key: clean(values[index]) or None for key, index in columns.items()}
    if not identifiers["address"] or not identifiers["group"] or not identifiers["unit"]:
        return None
    area = identifiers.get("netAreaSqm")
    identifiers["netAreaSqm"] = float(area) if area and re.fullmatch(r"\d+(?:\.\d+)?", area) and math.isfinite(float(area)) else None
    return {
        **identifiers,
        "sheet": sheet,
        "row": number,
        "identifiers": {key: {"data": reference(number, index + 1, values[index]), "header": headers[key]}
                        for key, index in columns.items()},
        "rents": [
            {
                "depositColumn": i + 1,
                "monthlyRentColumn": i + 2,
                "qualifier": qualifier,
                "explicitWon": explicit_won,
                "explicitScope": explicit_scope and contiguous,
                "depositKrw": money(values[i]),
                "monthlyRentKrw": money(values[i + 1]),
                "data": {"deposit": reference(number, i + 1, values[i]),
                         "monthly": reference(number, i + 2, values[i + 1])},
                "headers": amount_headers,
            }
            for i, qualifier, explicit_won, explicit_scope, amount_headers in amounts
        ],
    }


def footnote_kind(value):
    text = re.sub(r"\s+", "", value)
    if ("임대조건" in text and "계약" in text and
            re.search(r"변경될수있|변동될수있|달라질수있", text)):
        return "rent_change"
    if ("임대조건" not in text and
            (text.startswith(("*주택목록은기존에선정된예비입주자", "*해당공고는예비입주자선정후주택열람",
                              "*방수및주택내부현황", "*주택관련사항은공고문에기재된담당부서")))):
        return "other"
    return "unknown"


def extract(filename):
    with ZipFile(filename) as archive:
        if sum(item.file_size for item in archive.infolist()) > 128 * 1024 * 1024:
            raise ValueError("XLSX content exceeds the expanded-size limit")

    workbook = load_workbook(filename, read_only=True, data_only=True, keep_links=False)
    pages = []
    housing_units = []
    has_footnotes = False
    try:
        for sheet in workbook.worksheets:
            if sheet.sheet_state != "visible":
                continue
            if (sheet.max_row or 0) > 10000 or (sheet.max_column or 0) > 100:
                raise ValueError("XLSX sheet exceeds the supported dimensions")
            ranges = merged_headers(filename, sheet)
            vertical_origins = {top for top, _, bottom, _, _ in ranges if top < bottom}
            headers = []
            batch = []
            layout = None
            contiguous = False
            previous = None
            parent = None
            history = {}
            tables = []
            notes = []

            def append_page():
                first, last = batch[0][0], batch[-1][0]
                header_rows = [text for row, text in headers if row < first]
                pages.append({
                    "number": len(pages) + 1,
                    "locator": f"{sheet.title} (행 {first}–{last})",
                    "firstRow": first,
                    "lastRow": last,
                    "text": "\n".join(header_rows + [text for _, text in batch]),
                })

            for number, values in enumerate(sheet.iter_rows(values_only=True), 1):
                if not any(value is not None for value in values):
                    contiguous = False
                    previous = parent = None
                    continue
                for column, value in enumerate(values, 1):
                    if re.match(r"^(?:※|\*|주\s*\d+\s*[.)])", clean(value)):
                        has_footnotes = True
                        merged = next((item[4] for item in ranges if item[:2] == (number, column)), None)
                        notes.append({**reference(number, column, value, merged), "row": number, "column": column})
                cells = header_cells(ranges, number, values, history)
                detected = housing_columns(cells, previous, parent)
                if detected:
                    layout = detected
                    contiguous = True
                    tables.append((number, []))
                elif layout:
                    unit = housing_unit(sheet.title, number, values, layout, contiguous)
                    if unit:
                        tables[-1][1].append(unit)
                    else:
                        contiguous = False
                if number in vertical_origins:
                    history[number] = values
                parent, previous = previous, cells
                cells = [clean(value) for value in values]
                text = f"행 {number}: " + " | ".join(cells).rstrip(" |")
                if number <= 24 and not isinstance(values[0], (int, float)):
                    headers.append((number, text))
                batch.append((number, text))
                if len(batch) == 24:
                    append_page()
                    batch.clear()
            if batch:
                append_page()
            for index, (header, units) in enumerate(tables):
                first = tables[index - 1][1][-1]["row"] + 1 if index and tables[index - 1][1] else 1
                end = tables[index + 1][0] - 1 if index + 1 < len(tables) else (sheet.max_row or 0)
                table_notes = [note for note in notes if first <= note["row"] <= end]
                data_rows = {unit["row"] for unit in units}
                for unit in units:
                    unit["footnotes"] = [note for note in table_notes if footnote_kind(note["text"]) == "rent_change"
                                         and (note["column"] == 1 and note["row"] < header)]
                    unresolved = [note for note in table_notes if
                                  (footnote_kind(note["text"]) != "other" and note not in unit["footnotes"])
                                  and (note["row"] < header or note["row"] not in data_rows
                                       or note["row"] == unit["row"])]
                    if unresolved:
                        unit["unresolvedFootnotes"] = unresolved
                    housing_units.append(unit)
    finally:
        workbook.close()
    if not pages:
        raise ValueError("XLSX contains no readable sheets")
    return {"schemaVersion": 6, "documentHash": hashlib.sha256(Path(filename).read_bytes()).hexdigest(), "pageCount": len(pages), "pages": pages, "housingUnits": housing_units, "hasFootnotes": has_footnotes}


if __name__ == "__main__":
    print(json.dumps(extract(sys.argv[1]), ensure_ascii=False))
