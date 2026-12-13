import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parents[1] / "scripts" / "video"
sys.path.insert(0, str(SCRIPT_DIR))
from batch_security import (safe_batch_path, validate_batch_job, is_file_uri, MAX_BATCH_JOBS, MAX_CONCURRENCY,
                            validate_external_path_override, write_output_exclusive, open_batch_asset)

class BatchSecurityTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.assets = self.root / "assets"
        self.outputs = self.root / "outputs"
        self.assets.mkdir()
        self.outputs.mkdir()
        (self.assets / "video.mp4").write_bytes(b"test")

    def tearDown(self):
        self.temp.cleanup()

    def test_accept_valid_asset(self):
        self.assertEqual(Path(safe_batch_path("video.mp4", self.assets)), self.assets / "video.mp4")

    def test_reject_directory_traversal(self):
        with self.assertRaises(ValueError):
            safe_batch_path("../../secret.txt", self.assets)

    def test_reject_absolute_path(self):
        with self.assertRaises(ValueError):
            safe_batch_path(str(self.root / "secret.txt"), self.assets)

    def test_reject_missing_file(self):
        with self.assertRaises((ValueError, FileNotFoundError)):
            safe_batch_path("missing.mp4", self.assets)

    def test_reject_symlink_escape(self):
        outside = self.root / "secret.txt"
        outside.write_text("sensitive")
        link = self.assets / "linked.txt"
        try:
            link.symlink_to(outside)
        except OSError:
            self.skipTest("Symlinks unavailable")
        with self.assertRaises(ValueError):
            safe_batch_path("linked.txt", self.assets)

    def test_reject_invalid_batch_job(self):
        with self.assertRaises(ValueError):
            validate_batch_job("not-an-object", self.root)

    def test_validate_batch_asset_and_output_roots(self):
        batch = self.root / "batch"
        (batch / "assets").mkdir(parents=True)
        (batch / "outputs").mkdir()
        (batch / "assets" / "v.mp4").write_bytes(b"x")
        job = validate_batch_job({"prompt": "test", "video": "v.mp4", "output": "result.mp4"}, batch)
        self.assertEqual(Path(job["video"]), batch / "assets" / "v.mp4")
        self.assertEqual(Path(job["output"]), batch / "outputs" / "result.mp4")

    def test_reject_output_traversal(self):
        batch = self.root / "batch"
        (batch / "assets").mkdir(parents=True)
        (batch / "outputs").mkdir()
        with self.assertRaises(ValueError):
            validate_batch_job({"prompt": "x", "output": "../../victim"}, batch)

    def test_reject_malformed_file_uri(self):
        self.assertFalse(is_file_uri("files/../../etc/passwd"))
        self.assertFalse(is_file_uri("https://evil.example/files/abc"))
        self.assertTrue(is_file_uri("files/abc123"))

    def test_reject_symlinked_assets_root(self):
        batch = self.root / "batch"
        batch.mkdir()
        external = self.root / "external"
        external.mkdir()
        (external / "secret.mp4").write_bytes(b"x")
        try:
            (batch / "assets").symlink_to(external, target_is_directory=True)
        except OSError:
            self.skipTest("Symlinks unavailable")
        (batch / "outputs").mkdir()
        with self.assertRaises(ValueError):
            validate_batch_job({"prompt": "test", "video": "secret.mp4"}, batch)

    def test_default_output_paths_are_distinct(self):
        batch = self.root / "batch"
        (batch / "assets").mkdir(parents=True)
        (batch / "outputs").mkdir()
        one = validate_batch_job({"prompt": "one"}, batch)
        two = validate_batch_job({"prompt": "two"}, batch)
        self.assertNotEqual(one["output"], two["output"])

    def test_reject_spoofed_gemini_file_host(self):
        self.assertFalse(is_file_uri("https://generativelanguage.googleapis.com.attacker.test/files/abc"))
        self.assertFalse(is_file_uri("https://attacker.test/generativelanguage.googleapis.com/files/abc"))
        self.assertFalse(is_file_uri("http://generativelanguage.googleapis.com/files/abc"))
        self.assertTrue(is_file_uri("https://generativelanguage.googleapis.com/files/abc_123"))

    def test_external_paths_require_separate_operator_opt_in(self):
        with self.assertRaises(ValueError):
            validate_external_path_override(True, {})
        validate_external_path_override(True, {"GEMINI_ALLOW_EXTERNAL_BATCH_PATHS": "1"})
        validate_external_path_override(False, {})

    def test_open_batch_asset_reads_from_pinned_descriptor_after_path_swap(self):
        asset = self.assets / "video.mp4"
        asset.write_bytes(b"original-content")
        opened = open_batch_asset(asset, self.assets)
        replacement = self.assets / "replacement.mp4"
        replacement.write_bytes(b"attacker-content")
        replacement.replace(asset)
        try:
            self.assertEqual(opened.read(), b"original-content")
        finally:
            opened.close()

    def test_open_batch_asset_rejects_symlink_swap_after_validation(self):
        asset = self.assets / "video.mp4"
        validated_path = safe_batch_path("video.mp4", self.assets)
        outside = self.root / "outside.mp4"
        outside.write_bytes(b"secret")
        asset.unlink()
        try:
            asset.symlink_to(outside)
        except OSError:
            self.skipTest("Symlinks unavailable")
        with self.assertRaises(OSError):
            open_batch_asset(validated_path, self.assets)
        self.assertEqual(outside.read_bytes(), b"secret")

    def test_open_batch_asset_rejects_symlinked_parent_after_validation(self):
        nested = self.assets / "nested"
        nested.mkdir()
        target = nested / "video.mp4"
        target.write_bytes(b"safe")
        validated_path = safe_batch_path("nested/video.mp4", self.assets)
        outside = self.root / "outside"
        outside.mkdir()
        (outside / "video.mp4").write_bytes(b"secret")
        target.unlink()
        nested.rmdir()
        try:
            nested.symlink_to(outside, target_is_directory=True)
        except OSError:
            self.skipTest("Symlinks unavailable")
        with self.assertRaises(OSError):
            open_batch_asset(validated_path, self.assets)

    def test_output_creation_is_exclusive_and_private(self):
        output = self.outputs / "new.mp4"
        write_output_exclusive(output, b"safe")
        self.assertEqual(output.read_bytes(), b"safe")
        self.assertEqual(output.stat().st_mode & 0o777, 0o600)
        with self.assertRaises(FileExistsError):
            write_output_exclusive(output, b"overwrite")
        self.assertEqual(output.read_bytes(), b"safe")

    def test_output_creation_rejects_symlink_target(self):
        target = self.root / "outside.mp4"
        target.write_bytes(b"keep")
        link = self.outputs / "linked.mp4"
        try:
            link.symlink_to(target)
        except OSError:
            self.skipTest("Symlinks unavailable")
        with self.assertRaises(FileExistsError):
            write_output_exclusive(link, b"overwrite")
        self.assertEqual(target.read_bytes(), b"keep")

    def test_prompt_is_not_interpolated_into_generation_logs_or_errors(self):
        source = (SCRIPT_DIR / "generate_video.py").read_text(encoding="utf-8")
        self.assertNotIn("Generation complete for '{prompt}'", source)
        self.assertNotIn("No video content found in response for '{prompt}'", source)
        self.assertNotIn("Generated video URI for '{prompt}'", source)

    def test_limits_are_bounded(self):
        self.assertEqual(MAX_BATCH_JOBS, 100)
        self.assertLessEqual(MAX_CONCURRENCY, 8)

if __name__ == "__main__":
    unittest.main()
