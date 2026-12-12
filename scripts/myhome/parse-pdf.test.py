import hashlib
import os
import runpy
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

import pdfplumber

parser = runpy.run_path(str(Path(__file__).with_name("parse-pdf.py")))
income_tables = parser["income_tables"]
HASH = "b2c155198c082585872b72ec1900b6fc55680f68baddad64c75894b163b1b364"
SOURCE = Path(os.environ.get("MYHOME_DATA_DIR", ".cache/myhome")) / "pdfs" / HASH / "original.pdf"
GH = Path(os.environ.get("MYHOME_GH_ACCEPTANCE_PDF", "/nonexistent"))
GH_SECOND = Path(os.environ.get("MYHOME_GH_SECOND_PDF", "/nonexistent"))


class LongTermLeaseTest(unittest.TestCase):
    @unittest.skipUnless(GH_SECOND.is_file(), "Second official GH PDF is not present")
    def test_reconciles_reserve_total_when_direct_recruitment_is_a_dash(self):
        self.assertEqual(hashlib.sha256(GH_SECOND.read_bytes()).hexdigest(),
                         "26f0122a17fe484e4c66512248fabe188158306ab4aa7d797c2664541e6a3c35")
        with pdfplumber.open(GH_SECOND) as document:
            [row] = parser["long_lease_tables"](document.pages[1])["supply"]
        self.assertEqual((row["quantity"], row["area"]), (8, "59.974㎡"))

    @unittest.skipUnless(GH.is_file(), "Official GH acceptance PDF is not present")
    def test_reads_supply_deposit_and_internet_application_rows_from_gh_pdf(self):
        self.assertEqual(hashlib.sha256(GH.read_bytes()).hexdigest(),
                         "e0b1f1ee022aa78a305c5f8a20dbd149777c5e68adf6e50eeff8ac55ce32841a")
        pages = parser["extract"](str(GH))["pages"]
        [supply] = pages[1]["supply"]
        [rent] = pages[1]["rentTerms"]
        stages = pages[4]["stages"]
        self.assertEqual((supply["quantity"], supply["area"]), (4, "34.99㎡"))
        self.assertEqual([rent[k] for k in ("depositKrw", "contractKrw", "balanceKrw", "monthlyRentKrw")],
                         [170000000, 17000000, 153000000, 0])
        self.assertEqual([stage["startsAt"] for stage in stages],
                         [f"2026-12-{day}T10:00:00+09:00" for day in range(21, 25)])
        self.assertIn("50%초과", stages[-1]["label"])
        self.assertTrue(all(stage["sourceLabel"].startswith("원문 5쪽") for stage in stages))

    @unittest.skipUnless(GH.is_file(), "Official GH acceptance PDF is not present")
    def test_wrong_header_payment_or_weekday_is_not_verified(self):
        with pdfplumber.open(GH) as document:
            for page_index, field, markers, row, column, wrong in [
                (1, "rentTerms", "170,000,000", 0, 2, "임대보증금(천원)"),
                (1, "rentTerms", "170,000,000", 2, 3, "18,000,000"),
                (1, "supply", "34.99", 2, 11, "9"),
                (4, "stages", "26.12.21", 1, 3, "‘26.12.21.(화) (10:00~16:00)"),
            ]:
                with self.subTest(field=field, value=wrong):
                    page = document.pages[page_index]
                    table = next(t for t in page.find_tables() if markers in str(t.extract()))
                    data = table.extract()
                    data[row][column] = wrong
                    changed = SimpleNamespace(rows=table.rows, bbox=table.bbox, extract=lambda: data)
                    fixture = Mock(wraps=page)
                    fixture.find_tables.return_value = [changed]
                    fixture.bbox, fixture.page_number = page.bbox, page.page_number
                    result = parser["long_lease_tables"](fixture)
                    if field == "stages":
                        self.assertEqual(len(result[field]), 3)
                    else:
                        self.assertNotIn(field, result)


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
