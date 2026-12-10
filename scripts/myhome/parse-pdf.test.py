import hashlib
import os
import runpy
import unittest
from pathlib import Path
from types import SimpleNamespace

import pdfplumber

income_tables = runpy.run_path(str(Path(__file__).with_name("parse-pdf.py"))).get("income_tables")
HASH = "b2c155198c082585872b72ec1900b6fc55680f68baddad64c75894b163b1b364"
SOURCE = Path(os.environ.get("MYHOME_DATA_DIR", ".cache/myhome")) / "pdfs" / HASH / "original.pdf"


class IncomeTableTest(unittest.TestCase):
    def test_unrecognized_note_and_unreadable_ratio_are_reported(self):
        rows = [["구분", "1인가구", "2인가구"], ["130%", "1,000원", "2,000원"],
                ["", "3,000원", "4,000원"]]
        boxes = [[(x, y, x + 50, y + 10) for x in (0, 50, 100)] for y in (100, 110, 120)]
        table = SimpleNamespace(bbox=(0, 100, 150, 130), extract=lambda: rows,
                                rows=[SimpleNamespace(cells=cells) for cells in boxes])
        lines = [(50, "1·2·3·4·5 전년도 도시근로자 월평균소득의 130% 이하"),
                 (65, "본인 및 배우자 모두 소득이 있는 경우 200% 이하"),
                 (85, "전년도 도시근로자 가구원수별 가구당 월평균소득 금액(원)"),
                 (135, "※ 단, 200% 기준은 2자녀 이상인 경우에만 적용")]
        page = SimpleNamespace(
            find_tables=lambda: [table],
            extract_text_lines=lambda **_: [
                {"x0": 0, "top": top, "x1": 150, "bottom": top + 4, "text": text}
                for top, text in lines],
            crop=lambda box: SimpleNamespace(extract_text=lambda: rows[(box[1] - 100) // 10][box[0] // 50]),
        )
        [parsed] = income_tables(page)
        self.assertEqual(parsed["unresolvedFootnotes"][0]["text"], lines[-1][1])
        self.assertEqual(parsed["missingRatios"], ["200%"])

    @unittest.skipUnless(SOURCE.exists(), "Official acceptance PDF is not present")
    def test_recovers_last_column_in_the_ranked_income_table(self):
        self.assertEqual(hashlib.sha256(SOURCE.read_bytes()).hexdigest(), HASH)
        with pdfplumber.open(SOURCE) as document:
            page = document.pages[3]
            self.assertIsNotNone(income_tables, "PDF parser must expose the income table reader")
            [table] = income_tables(page)
        self.assertEqual(len(table["cells"]), 12)
        last = [cell for cell in table["cells"] if cell["size"]["text"] == "6인가구"]
        self.assertEqual([cell["amount"]["text"] for cell in last], ["12,878,142원", "19,812,526원"])
        self.assertEqual(len(table["footnotes"]), 2)


if __name__ == "__main__":
    unittest.main()
