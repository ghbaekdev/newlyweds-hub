import runpy
import tempfile
import unittest
from pathlib import Path

from openpyxl import Workbook

extract = runpy.run_path(str(Path(__file__).with_name("parse-annex.py")))["extract"]


class AnnexInventoryTest(unittest.TestCase):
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
