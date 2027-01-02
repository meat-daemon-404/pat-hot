import io
import os
import sys
import unittest
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "collector"))
import collect  # noqa: E402


class TestP2AgentMarkdown(unittest.TestCase):
    def test_render_daily_and_hot_markdown(self):
        gen = datetime(2027, 1, 2, 0, 0, tzinfo=timezone.utc)
        dailies = {
            "2027-01-02": {
                "headline": {"title": "Laser Test", "url": "https://ex.com/a", "source": "SPIE", "score": 88, "summary": "Breakthrough"},
                "picks": [],
                "flash": [{"title": "Flash Note", "url": "https://ex.com/b", "source": "Optica"}],
            }
        }
        dmd = collect._render_daily_md("tech", dailies, gen)
        self.assertIn("# PAT-HOT", dmd)
        self.assertIn("2027-01-02", dmd)
        self.assertIn("[Laser Test](https://ex.com/a)", dmd)

        topics = [{"title": "Hot Topic", "heat": 81, "source_count": 3, "signal_count": 4, "top_terms": ["InP"], "representative": {"url": "https://ex.com/a", "summary": "Digest"}}]
        hmd = collect._render_hot_md("tech", topics, gen)
        self.assertIn("热度 `81`", hmd)
        self.assertIn("`InP`", hmd)

    def test_dist_markdown_and_llms_txt_generated(self):
        for rel in (
            "dist/daily.md",
            "dist/hot.md",
            "dist/api/v1/tech/daily.md",
            "dist/api/v1/physics/hot.md",
            "dist/api/v1/astro/daily.md",
            "dist/llms.txt",
        ):
            p = os.path.join(ROOT, rel)
            self.assertTrue(os.path.isfile(p), f"Missing {rel}")
        llms = io.open(os.path.join(ROOT, "dist", "llms.txt"), encoding="utf-8").read()
        self.assertIn("/daily.md", llms)
        self.assertIn("/api/mcp", llms)


if __name__ == "__main__":
    unittest.main()
