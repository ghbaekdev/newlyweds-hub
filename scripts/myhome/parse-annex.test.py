import hashlib
import os
import runpy
import tempfile
import unittest
from pathlib import Path

from openpyxl import Workbook

SOURCE_ROOT = Path(os.environ.get("MYHOME_DATA_DIR", ".cache/myhome")) / "pdfs"
GENERAL = "d0d295e3bf79d47e22f1c5cf0982a649f7b65e14f059f0016c9a22dc056853aa"
COUPLE = "11649c3fe7cab479d5df4113cdb97364acae531f3cde1f148ffc29f71018fea9"

extract = runpy.run_path(str(Path(__file__).with_name("parse-annex.py")))["extract"]


class AnnexInventoryTest(unittest.TestCase):
    def test_reads_vertical_headers_and_bounds_won_to_merged_columns(self):
        workbook = Workbook()
        sheet = workbook.active
        sheet.append(["* 아래의 임대조건은 계약 시 변경될 수 있습니다."])
        sheet.append(["지자체명", "도로명주소", "동번호", "호", "임대조건(원)"])
        for column in "ABCD":
            sheet.merge_cells(f"{column}2:{column}3")
        sheet.merge_cells("E2:G2")
        sheet.append([None, None, None, None, "보증금", "임대료", "무보증월세가능여부",
                      "보증금", "임대료"])
        sheet.append(["대구", "도로 1", None, "308", 4185000, 98740, "불가", 700, 800])
        with tempfile.TemporaryDirectory() as directory:
            name = Path(directory) / "inventory.xlsx"
            workbook.save(name)
            [unit] = extract(name)["housingUnits"]
        self.assertIsNone(unit["building"])
        self.assertEqual(unit["zeroDeposit"], "불가")
        self.assertEqual([rent["explicitWon"] for rent in unit["rents"]], [True, False])
        self.assertEqual(unit["rents"][0]["headers"]["deposit"][0]["range"], "E2:G2")
        self.assertEqual(unit["footnotes"][0]["cell"], "A1")

    def test_single_level_table_with_explicit_won_has_one_housing_scope(self):
        workbook = Workbook()
        sheet = workbook.active
        sheet.append(["지자체명", "주소", "호", "보증금(원)", "월임대료(원)"])
        sheet.append(["대구", "도로 2", "101", 3000000, 250000])
        with tempfile.TemporaryDirectory() as directory:
            name = Path(directory) / "inventory.xlsx"
            workbook.save(name)
            [unit] = extract(name)["housingUnits"]
        [rent] = unit["rents"]
        self.assertTrue(rent["explicitScope"])
        self.assertEqual(rent["qualifier"], "공고의 주택별 임대조건")
        self.assertEqual(rent["data"]["deposit"]["cell"], "D2")

    def test_official_spreadsheets_preserve_all_units_and_source_cells(self):
        cases = [
            (COUPLE, "목록", 62, 10, 71, "A4", [(152921000, 171860), (174768000, 192340)]),
            (GENERAL, "Sheet1", 40, 8, 47, "A3", [(4185000, 98740)]),
        ]
        for digest, sheet, count, first, last, footnote, expected in cases:
            with self.subTest(sheet=sheet):
                source = SOURCE_ROOT / digest / "original.xlsx"
                if not source.exists():
                    self.skipTest("Official acceptance spreadsheet is not present")
                self.assertEqual(hashlib.sha256(source.read_bytes()).hexdigest(), digest)
                result = extract(source)
                units = result["housingUnits"]
                self.assertEqual(len(units), count)
                self.assertEqual({unit["sheet"] for unit in units}, {sheet})
                self.assertEqual([unit["row"] for unit in units], list(range(first, last + 1)))
                self.assertTrue(all(unit["footnotes"][0]["cell"] == footnote for unit in units))
                self.assertEqual([(rent["depositKrw"], rent["monthlyRentKrw"]) for rent in units[0]["rents"]], expected)

    def test_rows_after_an_unknown_table_boundary_cannot_inherit_automatic_scope(self):
        workbook = Workbook()
        sheet = workbook.active
        sheet.append([None, None, None, None, "신혼부부"])
        sheet.append([None, None, None, None, "기본 임대조건"])
        sheet.append(["주택군", "주소", "동", "호", "임대보증금(원)", "월임대료(원)"])
        sheet.append(["A", "도로 1", "1", "101", 3000000, 0])
        sheet.append([None])
        sheet.append(["B", "도로 2", "2", "102", 4000000, 500000])
        with tempfile.TemporaryDirectory() as directory:
            name = Path(directory) / "inventory.xlsx"
            workbook.save(name)
            units = extract(name)["housingUnits"]
        self.assertEqual([unit["rents"][0]["explicitScope"] for unit in units], [True, False])

    def test_keeps_two_price_groups_and_distinguishes_unknown_from_zero(self):
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "공급목록"
        sheet.append([None, None, None, None, "우대", None, "일반"])
        sheet.append(["모집단위(주택군)", "주소", "동", "호",
                      "임대보증금(원)", "월임대료(원)", "임대보증금(원)", "월임대료(원)"])
        sheet.append(["의정부", "도로 1", "1", "101", 3000000, 0, 4000000, "미정"])
        with tempfile.TemporaryDirectory() as directory:
            name = Path(directory) / "inventory.xlsx"
            workbook.save(name)
            [unit] = extract(name)["housingUnits"]
        self.assertEqual((unit["sheet"], unit["row"], unit["unit"]), ("공급목록", 3, "101"))
        self.assertEqual([(r["qualifier"], r["depositKrw"], r["monthlyRentKrw"]) for r in unit["rents"]],
                         [("우대", 3000000, 0), ("일반", 4000000, None)])

    def test_reads_seoul_headers_and_preserves_merged_rent_groups(self):
        workbook = Workbook()
        sheet = workbook.active
        sheet.append([None, None, None, None, None, "우대", None, None, None, "일반"])
        sheet.merge_cells("F1:I1")
        sheet.append([None, None, None, None, None, "기본 임대조건", None,
                      "임대료→보증금 최대전환시", None, "기본 임대조건"])
        sheet.append(["주택군 이름", "주소", "동", "호", "전용 면적",
                      "임대보증금", "월임대료", "임대보증금", "월임대료", "임대보증금", "월임대료"])
        sheet.append(["강동", "도로 1", "A", "101", 42.9, 3000000, 300000, 20000000, 0, 4000000, 400000])
        with tempfile.TemporaryDirectory() as directory:
            name = Path(directory) / "inventory.xlsx"
            workbook.save(name)
            units = extract(name)["housingUnits"]
        self.assertEqual(len(units), 1)
        [unit] = units
        self.assertEqual((unit["group"], unit["netAreaSqm"]), ("강동", 42.9))
        self.assertEqual(
            [(r["depositColumn"], r["qualifier"], r["depositKrw"], r["monthlyRentKrw"]) for r in unit["rents"]],
            [(6, "우대 · 기본 임대조건", 3000000, 300000),
             (8, "우대 · 임대료→보증금 최대전환시", 20000000, 0),
             (10, "일반 · 기본 임대조건", 4000000, 400000)],
        )


if __name__ == "__main__":
    unittest.main()
