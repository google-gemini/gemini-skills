import tempfile
import unittest
from pathlib import Path

from invoice_parser import InvoiceParser, ParseStatus


class LimitExtractor:
    def __init__(self, pages):
        self.pages = pages

    def extract(self, staged_pdf):
        return self.pages, "fixture_adapter", []


class ExtractionLimitTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.pdf = self.root / "invoice.pdf"
        self.pdf.write_bytes(b"%PDF-1.7\nfixture")

    def tearDown(self):
        self.temp.cleanup()

    def parser(self, pages, **limits):
        return InvoiceParser(extractor=LimitExtractor(pages), staging_dir=self.root / "stage", **limits)

    def test_page_limit_is_enforced(self):
        result = self.parser(["page one", "page two"], max_pages=1).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.FAILED)
        self.assertEqual(result.error_code, "page_limit_exceeded")

    def test_extracted_text_limit_is_enforced(self):
        result = self.parser(["x" * 100], max_extracted_chars=50).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.FAILED)
        self.assertEqual(result.error_code, "extracted_text_limit_exceeded")


if __name__ == "__main__":
    unittest.main()
