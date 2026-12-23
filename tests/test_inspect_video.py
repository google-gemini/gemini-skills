import json
import runpy
import unittest
from pathlib import Path
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / "skills/gemini-omni-flash-api/scripts/video/inspect_video.py"
inspect_video = runpy.run_path(str(SCRIPT))["inspect_video"]


class InspectVideoTest(unittest.TestCase):
    def inspect(self, streams):
        with patch("subprocess.run") as run:
            run.return_value.stdout = json.dumps({"streams": streams})
            return inspect_video(str(SCRIPT))

    def test_audio_with_cover_art_has_no_video(self):
        info = self.inspect([
            {"codec_type": "audio", "codec_name": "aac"},
            {"codec_type": "video", "disposition": {"attached_pic": 1}},
        ])
        self.assertTrue(info["has_audio"])
        self.assertFalse(info["has_video"])
        self.assertEqual(info["video"], {})

    def test_cover_art_before_video_does_not_supply_resolution(self):
        info = self.inspect([
            {"codec_type": "video", "width": 64, "height": 64, "disposition": {"attached_pic": 1}},
            {"codec_type": "video", "width": 1280, "height": 720},
        ])
        self.assertTrue(info["has_video"])
        self.assertEqual(info["video"]["resolution"], "1280x720")
