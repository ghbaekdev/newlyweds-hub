import json
import runpy
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("parse-pdf.py")


def pdf(*texts):
    objects = ["<< /Type /Catalog /Pages 2 0 R >>",
               "<< /Type /Pages /Count %d /Kids [%s] >>"
               % (len(texts), " ".join(f"{4 + 2 * i} 0 R" for i in range(len(texts)))),
               "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    for index, text in enumerate(texts):
        stream = f"BT /F1 12 Tf 72 700 Td ({text}) Tj ET" if text else ""
        objects.append("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                       f"/Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * index} 0 R >>")
        objects.append(f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream")
    body, offsets = "%PDF-1.4\n", []
    for number, value in enumerate(objects, 1):
        offsets.append(len(body))
        body += f"{number} 0 obj\n{value}\nendobj\n"
    table = "".join(f"{offset:010} 00000 n \n" for offset in offsets)
    return (f"{body}xref\n0 {len(objects) + 1}\n0000000000 65535 f \n{table}"
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{len(body)}\n%%EOF").encode()


def read(filename):
    return json.loads(subprocess.run([sys.executable, str(SCRIPT), str(filename), "--text"],
                                     capture_output=True, check=True).stdout)


class DocumentTextTest(unittest.TestCase):
    def test_counts_pdf_pages_and_keeps_each_page_text(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "original.pdf"
            source.write_bytes(pdf("Deposit 187,610,000", ""))
            result = read(source)
        self.assertEqual((result["pageCount"], result["textPages"]), (2, 1))
        self.assertEqual(result["pages"], [{"number": 1, "text": "Deposit 187,610,000"},
                                           {"number": 2, "text": ""}])

    def test_reads_spreadsheet_values_by_sheet(self):
        from openpyxl import Workbook
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "original.xlsx"
            book = Workbook()
            book.active.title = "목록"
            book.active.append(["보증금", 33432000])
            book.active.append([None, None])
            book.active.append(["면적", 24.89])
            book.save(source)
            result = read(source)
        self.assertIsNone(result["pageCount"])
        self.assertEqual(result["pages"], [{"sheet": "목록", "text": "보증금 33432000\n면적 24.89"}])

    def test_a_file_that_is_not_a_document_fails(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "original.pdf"
            source.write_bytes(b"<html>blocked</html>")
            with self.assertRaises(subprocess.CalledProcessError):
                read(source)


if __name__ == "__main__":
    unittest.main()
