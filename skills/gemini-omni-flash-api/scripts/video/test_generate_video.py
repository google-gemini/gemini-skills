#!/usr/bin/env python3
"""Offline regression checks for batch output naming and CLI validation."""

import argparse
import importlib.util
import pathlib
import sys
import types
import unittest


def load_generate_video_module():
    """Load generate_video.py without requiring google-genai to be installed."""
    google = types.ModuleType("google")
    genai = types.ModuleType("google.genai")
    genai.types = types.ModuleType("google.genai.types")
    genai.errors = types.ModuleType("google.genai.errors")
    genai.errors.APIError = RuntimeError
    google.genai = genai
    sys.modules.setdefault("google", google)
    sys.modules.setdefault("google.genai", genai)
    sys.modules.setdefault("google.genai.types", genai.types)
    sys.modules.setdefault("google.genai.errors", genai.errors)

    upload_file = types.ModuleType("upload_file")
    upload_file.upload_file = lambda *args, **kwargs: None
    upload_file.wait_for_active = lambda *args, **kwargs: None
    sys.modules["upload_file"] = upload_file

    path = pathlib.Path(__file__).with_name("generate_video.py")
    spec = importlib.util.spec_from_file_location("generate_video_under_test", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class BatchOutputTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.video = load_generate_video_module()

    def test_non_latin_prompts_are_distinct(self):
        first = self.video.default_batch_output_path("你好世界", 1)
        second = self.video.default_batch_output_path("こんにちは", 2)
        self.assertNotEqual(first, second)
        self.assertEqual(first, "media/output_001_video.mp4")
        self.assertIn("video", first)
        self.assertIn("video", second)

    def test_same_prompt_gets_distinct_batch_paths(self):
        jobs = self.video.assign_unique_batch_outputs([
            {"prompt": "same prompt"},
            {"prompt": "same prompt"},
        ])
        self.assertNotEqual(jobs[0]["output"], jobs[1]["output"])

    def test_explicit_output_is_retained_and_duplicates_are_suffixed(self):
        jobs = self.video.assign_unique_batch_outputs([
            {"prompt": "first", "output": "renders/final.mp4"},
            {"prompt": "second", "output": "renders/final.mp4"},
        ])
        self.assertEqual(jobs[0]["output"], "renders/final.mp4")
        self.assertEqual(jobs[1]["output"], "renders/final_job002.mp4")

    def test_blank_explicit_output_is_treated_as_omitted(self):
        job = self.video.assign_unique_batch_outputs([{"prompt": "你好", "output": "  "}])[0]
        self.assertEqual(job["output"], "media/output_001_video.mp4")

    def test_explicit_path_is_passed_through_run_job(self):
        captured = []
        original = self.video.generate_video
        self.video.generate_video = lambda **kwargs: captured.append(kwargs["output_path"])
        try:
            result = self.video.run_job({"prompt": "explicit", "output": "renders/custom.mp4"}, 1)
        finally:
            self.video.generate_video = original
        self.assertEqual(result["status"], "SUCCESS")
        self.assertEqual(captured, ["renders/custom.mp4"])

    def test_explicit_and_implicit_collision_is_suffixed(self):
        implicit = self.video.default_batch_output_path("second", 2)
        jobs = self.video.assign_unique_batch_outputs([
            {"prompt": "first", "output": implicit},
            {"prompt": "second"},
        ])
        self.assertEqual(jobs[0]["output"], implicit)
        self.assertEqual(jobs[1]["output"], "media/output_002_second_job002.mp4")

    def test_equivalent_relative_explicit_paths_are_detected(self):
        jobs = self.video.assign_unique_batch_outputs([
            {"prompt": "first", "output": "renders/final.mp4"},
            {"prompt": "second", "output": "./renders/final.mp4"},
        ])
        self.assertEqual(jobs[1]["output"], "./renders/final_job002.mp4")

    def test_invalid_prompts_remain_skipped_during_preallocation(self):
        original = [
            {"prompt": None},
            {"prompt": 123},
            {"prompt": ""},
        ]
        jobs = self.video.assign_unique_batch_outputs(original)
        self.assertEqual(jobs, original)
        for job in jobs:
            result = self.video.run_job(job, 1)
            self.assertEqual(result["status"], "SKIPPED")

    def test_non_object_batch_jobs_are_skipped(self):
        for job in (None, "prompt", 123, ["prompt"]):
            result = self.video.run_job(job, 1)
            self.assertEqual(result["status"], "SKIPPED")
            self.assertEqual(result["job"], job)
            self.assertIn("object", result["error"])

    def test_nonpositive_concurrency_has_clear_argparse_error(self):
        with self.assertRaises(argparse.ArgumentTypeError) as raised:
            self.video.argparse_positive_int("0")
        self.assertIn("greater than 0", str(raised.exception))
        with self.assertRaises(argparse.ArgumentTypeError):
            self.video.argparse_positive_int("-2")


if __name__ == "__main__":
    unittest.main()
