"""Architecture-only tests; no PDF/OCR implementation is exercised."""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ArchitectureContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.schema = json.loads((ROOT / "contracts/invoice.schema.json").read_text())
        cls.arch = (ROOT / "docs/ARCHITECTURE.md").read_text().lower()
        cls.threat = (ROOT / "docs/THREAT-MODEL.md").read_text().lower()
        cls.data = (ROOT / "docs/DATA-CONTRACTS.md").read_text().lower()
        cls.trace = (ROOT / "docs/TRACEABILITY.md").read_text()
        cls.plan = (ROOT / "tests/TEST-PLAN.md").read_text()

    def test_schema_draft_and_closed_root(self):
        self.assertEqual(self.schema["$schema"], "https://json-schema.org/draft/2020-12/schema")
        self.assertFalse(self.schema["additionalProperties"])

    def test_money_is_string_or_null(self):
        money = self.schema["$defs"]["money"]
        self.assertEqual(money["type"], ["string", "null"])
        self.assertRegex("12.34", re.compile(money["pattern"]))
        self.assertNotRegex("12.345", re.compile(money["pattern"]))

    def test_source_sha256_and_size_are_required(self):
        source = self.schema["properties"]["source"]
        self.assertIn("sha256", source["required"])
        self.assertIn("size_bytes", source["required"])
        self.assertEqual(source["properties"]["sha256"]["pattern"], "^[a-f0-9]{64}$")

    def test_evidence_is_one_based_and_bounded(self):
        evidence = self.schema["$defs"]["evidence"]
        self.assertEqual(evidence["properties"]["page"]["minimum"], 1)
        self.assertEqual(evidence["properties"]["quote"]["maxLength"], 160)
        self.assertIn("reason", evidence["required"])

    def test_service_labels_include_unknown(self):
        labels = self.schema["properties"]["service"]["properties"]["label"]["enum"]
        self.assertEqual(set(labels), {"ibethsgm", "iroot_sgm", "memeebot", "unknown"})

    def test_secure_descriptor_handoff_is_required(self):
        for marker in ("o_nofollow", "fstat", "same descriptor", "private"):
            self.assertIn(marker, self.arch + self.threat)

    def test_duplicate_outage_is_not_clear(self):
        self.assertIn("not_run", self.data)
        self.assertIn("never clear", self.data)

    def test_tax_rounding_are_explicit(self):
        for marker in ("tax inclusion", "rounding", "never infer"):
            self.assertIn(marker, self.arch)

    def test_telemetry_is_minimized(self):
        for marker in ("full text", "bank/card data", "allowlisted"):
            self.assertIn(marker, self.data)

    def test_traceability_has_test_mapping(self):
        for requirement in ("IP-ARCH-01", "IP-DATA-01", "IP-SEC-01", "IP-OBS-01", "IP-POST-01"):
            self.assertIn(requirement, self.trace)
        self.assertIn("TP-01", self.plan)
        self.assertIn("TP-12", self.plan)

    def test_no_production_claim(self):
        readme = (ROOT / "README.md").read_text().lower()
        self.assertIn("no production implementation", readme)
        self.assertIn("pending", readme)


if __name__ == "__main__":
    unittest.main()
