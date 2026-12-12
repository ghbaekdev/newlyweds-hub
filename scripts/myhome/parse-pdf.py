"""Print the text of an official PDF by page, or of a spreadsheet by sheet, as JSON."""

import json
import re
import sys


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
    reader = sheet_text if sys.argv[1].endswith(".xlsx") else pdf_text
    print(json.dumps(reader(sys.argv[1]), ensure_ascii=False))
