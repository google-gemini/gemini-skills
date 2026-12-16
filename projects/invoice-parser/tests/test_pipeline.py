import hashlib
import tempfile
import unittest
from pathlib import Path

from invoice_parser import InvoiceParser, ParseStatus, SQLiteDuplicateChecker


class FixtureExtractor:
    def __init__(self, pages=None, warnings=None):
        self.pages = pages or [
            "iBethSGM\nSupplier: Example Co\nCustomer: Client Ltd\nInvoice Number: INV-100\n"
            "Issue Date: 2026-12-01\nCurrency: THB\nSubtotal: 100.00\nTax: 7.00\nFees: 0.00\nTotal: 107.00"
        ]
        self.warnings = warnings or []

    def extract(self, staged_pdf):
        assert staged_pdf.read_bytes().startswith(b"%PDF-")
        return self.pages, "fixture_adapter", self.warnings


class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.pdf = self.root / "invoice.pdf"
        self.pdf.write_bytes(b"%PDF-1.7\nfixture-bytes")

    def tearDown(self):
        self.temp.cleanup()

    def parser(self, extractor=None, duplicate=None, **policy):
        return InvoiceParser(extractor=extractor or FixtureExtractor(), staging_dir=self.root / "stage", duplicate_checker=duplicate, **policy)

    def test_successful_fixture_uses_exact_decimal_strings(self):
        result = self.parser(duplicate=SQLiteDuplicateChecker(self.root / "duplicates.sqlite"), tax_mode="exclusive", currency_scales={"THB": 2}).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.OK)
        payload = result.to_dict()
        self.assertEqual(payload["invoice"]["total"], "107.00")
        self.assertNotIsInstance(payload["invoice"]["total"], float)
        self.assertEqual(payload["source"]["sha256"], hashlib.sha256(self.pdf.read_bytes()).hexdigest())

    def test_unknown_service_fails_to_review(self):
        result = self.parser(FixtureExtractor(["Supplier: Example Co\nInvoice Number: A\nTotal: 1.00"])).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.NEEDS_REVIEW)
        self.assertIn("service_ambiguous_or_unknown", result.review_reasons)

    def test_conflicting_service_markers_fail_to_review(self):
        result = self.parser(FixtureExtractor(["ibethsgm and memeebot\nSupplier: Example Co\nInvoice Number: A\nIssue Date: 2026-12-01\nCurrency: THB\nSubtotal: 1.00\nTax: 0.00\nTotal: 1.00"])).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.NEEDS_REVIEW)

    def test_arithmetic_mismatch_fails_to_review(self):
        text = "ibethsgm\nSupplier: Example Co\nInvoice Number: A\nIssue Date: 2026-12-01\nCurrency: THB\nSubtotal: 100.00\nTax: 7.00\nFees: 0.00\nTotal: 108.00"
        result = self.parser(FixtureExtractor([text]), tax_mode="exclusive", currency_scales={"THB": 2}).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.NEEDS_REVIEW)
        self.assertIn("total_mismatch", result.review_reasons)

    def test_duplicate_store_returns_possible_duplicate_on_second_intake(self):
        store = SQLiteDuplicateChecker(self.root / "duplicates.sqlite")
        parser = self.parser(duplicate=store)
        first = parser.parse(self.pdf)
        second = parser.parse(self.pdf)
        self.assertEqual(first.validation.duplicate_check, "clear")
        self.assertEqual(second.validation.duplicate_check, "possible_duplicate")
        self.assertEqual(second.status, ParseStatus.NEEDS_REVIEW)

    def test_missing_duplicate_keys_are_not_run_not_clear(self):
        store = SQLiteDuplicateChecker(self.root / "duplicates.sqlite")
        result = self.parser(FixtureExtractor(["ibethsgm\nTotal: 2.00"]), store).parse(self.pdf)
        self.assertEqual(result.validation.duplicate_check, "not_run")
        self.assertIn("duplicate_check_not_run", result.review_reasons)

    def test_observability_does_not_emit_invoice_values_or_text(self):
        result = self.parser().parse(self.pdf)
        serialized = str([event.payload for event in result.observables])
        self.assertNotIn("Example Co", serialized)
        self.assertNotIn("INV-100", serialized)
        self.assertNotIn("107.00", serialized)

    def test_extractor_failure_is_stable_and_does_not_leak_exception(self):
        class Broken:
            def extract(self, staged_pdf):
                raise RuntimeError("sensitive local path /secret/customer.pdf")
        result = self.parser(Broken()).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.FAILED)
        self.assertEqual(result.error_code, "pipeline_internal_error")
        self.assertNotIn("secret", str(result.to_dict()))

    def test_financial_policy_missing_fails_closed(self):
        result = self.parser(duplicate=SQLiteDuplicateChecker(self.root / "duplicates.sqlite")).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.NEEDS_REVIEW)
        self.assertIn("tax_mode_not_configured", result.review_reasons)
        self.assertIn("currency_scale_not_configured", result.review_reasons)

    def test_currency_scale_mismatch_fails_closed(self):
        result = self.parser(duplicate=SQLiteDuplicateChecker(self.root / "duplicates.sqlite"), tax_mode="exclusive", currency_scales={"THB": 0}).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.NEEDS_REVIEW)
        self.assertIn("currency_scale_mismatch", result.review_reasons)

    def test_extraction_warning_requires_review(self):
        result = self.parser(FixtureExtractor(warnings=["low confidence OCR"])).parse(self.pdf)
        self.assertEqual(result.status, ParseStatus.NEEDS_REVIEW)
        self.assertIn("extraction_warnings", result.review_reasons)


if __name__ == "__main__":
    unittest.main()
