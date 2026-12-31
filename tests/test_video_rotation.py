import json
import runpy
import unittest
from pathlib import Path
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / "skills/gemini-omni-flash-api/scripts/video/inspect_video.py"
inspect_video = runpy.run_path(str(SCRIPT))["inspect_video"]


class VideoRotationTest(unittest.TestCase):
    def inspect(self, side_data, raw=False):
        stream = {"codec_type": "video", "width": 640, "height": 360, "side_data_list": side_data}
        with patch("subprocess.run") as run:
            run.return_value.stdout = json.dumps({"streams": [stream]})
            return inspect_video(str(SCRIPT), raw=raw)

    def test_quarter_turns_use_display_dimensions(self):
        for angle in (90, -90, 270, -270, "90.0", -450):
            with self.subTest(angle=angle):
                video = self.inspect([{"side_data_type": "Display Matrix", "rotation": angle}])["video"]
                self.assertEqual((video["width"], video["height"]), (360, 640))
                self.assertEqual(video["resolution"], "360x640")

    def test_other_metadata_keeps_dimensions(self):
        for data in (
            None,
            [],
            [{"side_data_type": "Display Matrix", "rotation": None}],
            [{"side_data_type": "Display Matrix", "rotation": "unknown"}],
            [{"side_data_type": "Display Matrix", "rotation": 180}],
            [{"side_data_type": "Display Matrix", "rotation": 45}],
            [{"rotation": 90}],
        ):
            with self.subTest(data=data):
                self.assertEqual(self.inspect(data)["video"]["resolution"], "640x360")

    def test_raw_keeps_encoded_dimensions(self):
        data = [{"side_data_type": "Display Matrix", "rotation": 90}]
        stream = self.inspect(data, raw=True)["streams"][0]
        self.assertEqual((stream["width"], stream["height"], stream["side_data_list"]), (640, 360, data))
