import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = (Path(__file__).resolve().parents[1] / "skills" /
          "gemini-omni-flash-api" / "scripts" / "video" / "prep_video.py")


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"),
                     "requires ffmpeg and ffprobe")
class PrepVideoTests(unittest.TestCase):
    def test_default_encoding_pads_only_odd_dimensions(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "source.mkv"
            output = Path(directory) / "prepared.mp4"
            for size, expected in [("321x241", (322, 242)), ("320x240", (320, 240))]:
                with self.subTest(size=size):
                    subprocess.run([
                        "ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
                        f"testsrc=size={size}:rate=5:duration=1",
                        "-c:v", "ffv1", "-pix_fmt", "yuv444p", source,
                    ], check=True)
                    subprocess.run([
                        sys.executable, SCRIPT, source, "--output", output,
                    ], check=True, stdout=subprocess.DEVNULL)
                    probe = subprocess.check_output([
                        "ffprobe", "-v", "error", "-select_streams", "v:0",
                        "-show_entries", "stream=width,height,pix_fmt",
                        "-of", "json", output,
                    ])
                    video = json.loads(probe)["streams"][0]
                    self.assertEqual((video["width"], video["height"]), expected)
                    self.assertEqual(video["pix_fmt"], "yuv420p")
