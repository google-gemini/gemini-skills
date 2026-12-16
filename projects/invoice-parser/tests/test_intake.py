import os
import tempfile
import unittest
from pathlib import Path

from invoice_parser import IntakeError, SecurePdfIntake


@unittest.skipUnless(os.name == "posix" and hasattr(os, "O_NOFOLLOW"), "requires POSIX no-follow open")
class SecureIntakeTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.stage = self.root / "stage"

    def tearDown(self):
        self.temp.cleanup()

    def test_hashes_and_stages_same_pdf_bytes(self):
        source = self.root / "invoice.pdf"
        content = b"%PDF-1.7\ncontent"
        source.write_bytes(content)
        with SecurePdfIntake().receive(source, self.stage) as staged:
            self.assertEqual(staged.path.read_bytes(), content)
            self.assertEqual(staged.source.size_bytes, len(content))
            self.assertEqual(staged.path.stat().st_mode & 0o777, 0o600)

    def test_rejects_symlink_input(self):
        real = self.root / "real.pdf"
        real.write_bytes(b"%PDF-1.7\ncontent")
        link = self.root / "link.pdf"
        link.symlink_to(real)
        with self.assertRaises(IntakeError) as raised:
            SecurePdfIntake().receive(link, self.stage)
        self.assertEqual(raised.exception.code, "secure_intake_failed")

    def test_rejects_non_pdf_content(self):
        source = self.root / "fake.pdf"
        source.write_bytes(b"not-a-pdf")
        with self.assertRaises(IntakeError) as raised:
            SecurePdfIntake().receive(source, self.stage)
        self.assertEqual(raised.exception.code, "input_not_pdf")

    def test_rejects_file_over_limit(self):
        source = self.root / "large.pdf"
        source.write_bytes(b"%PDF-" + b"x" * 100)
        with self.assertRaises(IntakeError) as raised:
            SecurePdfIntake(max_bytes=20).receive(source, self.stage)
        self.assertEqual(raised.exception.code, "input_size_out_of_range")


if __name__ == "__main__":
    unittest.main()
