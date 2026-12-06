"""Read official housing spreadsheet rows with source coordinates."""

import json
import math
import re
import sys
from zipfile import ZipFile

from openpyxl import load_workbook


def clean(value):
    return "" if value is None else " ".join(str(value).split())


def money(value):
    text = clean(value)
    if len(text) > 28 or not re.fullmatch(r"(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.0+)?원?", text):
        return None
    amount = int(text.replace(",", "").rstrip("원").split(".")[0])
    return amount if amount <= 9007199254740991 else None


def housing_columns(values, previous, parent):
    names = [re.sub(r"\s+", "", clean(v)) for v in values]
    aliases = {
        "group": ("모집단위(주택군)", "주택군이름", "주택군"),
        "address": ("주소",),
        "building": ("동",),
        "unit": ("호",),
        "netAreaSqm": ("전용면적(㎡)", "전용면적"),
        "housingType": ("주택유형",),
    }
    columns = {}
    for key, labels in aliases.items():
        index = next((names.index(label) for label in labels if label in names), None)
        if index is not None:
            columns[key] = index
    if "group" not in columns or "address" not in columns:
        return None
    pairs = [
        i
        for i, label in enumerate(names[:-1])
        if label in ("임대보증금", "임대보증금(원)")
        and names[i + 1] in ("월임대료", "월임대료(원)")
    ]
    if not pairs:
        return None
    amounts = []
    group = ""
    for i in pairs:
        qualifier = clean(previous[i]) if previous else ""
        group = (clean(parent[i]) or group) if parent else ""
        if group and qualifier in ("기본 임대조건", "임대료→보증금 최대전환시"):
            qualifier = f"{group} · {qualifier}"
        explicit_won = names[i].endswith("(원)") and names[i + 1].endswith("(원)")
        explicit_scope = not group or bool(parent and clean(parent[i]))
        amounts.append((i, qualifier or None, explicit_won, explicit_scope))
    return columns, amounts


def housing_unit(sheet, number, values, layout, contiguous):
    columns, amounts = layout
    identifiers = {key: clean(values[index]) or None for key, index in columns.items()}
    if not identifiers["address"] or not identifiers["group"]:
        return None
    area = identifiers.get("netAreaSqm")
    identifiers["netAreaSqm"] = float(area) if area and re.fullmatch(r"\d+(?:\.\d+)?", area) and math.isfinite(float(area)) else None
    return {
        **identifiers,
        "sheet": sheet,
        "row": number,
        "rents": [
            {
                "depositColumn": i + 1,
                "monthlyRentColumn": i + 2,
                "qualifier": qualifier,
                "explicitWon": explicit_won,
                "explicitScope": explicit_scope and contiguous,
                "depositKrw": money(values[i]),
                "monthlyRentKrw": money(values[i + 1]),
            }
            for i, qualifier, explicit_won, explicit_scope in amounts
        ],
    }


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
            headers = []
            batch = []
            layout = None
            contiguous = False
            previous = None
            parent = None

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
                    continue
                if any(re.match(r"^(?:※|\*|주\s*\d+\s*[.)])", clean(value)) for value in values):
                    has_footnotes = True
                detected = housing_columns(values, previous, parent)
                if detected:
                    layout = detected
                    contiguous = True
                elif layout:
                    unit = housing_unit(sheet.title, number, values, layout, contiguous)
                    if unit:
                        housing_units.append(unit)
                    else:
                        contiguous = False
                parent, previous = previous, values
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
    finally:
        workbook.close()
    if not pages:
        raise ValueError("XLSX contains no readable sheets")
    return {"schemaVersion": 4, "pageCount": len(pages), "pages": pages, "housingUnits": housing_units, "hasFootnotes": has_footnotes}


if __name__ == "__main__":
    print(json.dumps(extract(sys.argv[1]), ensure_ascii=False))
