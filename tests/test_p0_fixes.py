import io
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "collector"))
import collect  # noqa: E402


class TestP0Fixes(unittest.TestCase):
    def test_clean_top_terms_removes_overlapping_cjk_bigrams(self):
        ranked = [
            ("全国", 5.0),
            ("国工", 4.9),
            ("工业", 4.8),
            ("业和", 4.7),
            ("和信", 4.6),
        ]
        got = collect._clean_top_terms(ranked, title="全国工业和信息化人才工作会议在京召开", limit=5)
        self.assertEqual(got, ["全国", "工业", "和信"])

    def test_clean_top_terms_prefers_dt_and_drops_substrings(self):
        ranked = [
            ("同比下降", 5.0),
            ("同比", 4.9),
            ("比下", 4.8),
            ("下降", 4.7),
            ("DT:光通信", 3.0),
            ("万元", 2.0),
        ]
        got = collect._clean_top_terms(ranked, title="前11个月光通信业务收入同比下降2.8%", limit=5)
        self.assertEqual(got[0], "光通信")
        self.assertIn("同比下降", got)
        self.assertNotIn("同比", got)
        self.assertNotIn("比下", got)
        self.assertNotIn("下降", got)

    def test_stale_undated_item_detected(self):
        old_item = {"title": "MWC 2017之无线篇：设备商5G竞赛正式打响", "published_at": None, "source": "C114"}
        fresh_item = {"title": "MWC 2027 预览：光模块升级", "published_at": None, "source": "C114"}
        dated_old = {"title": "回顾 MWC 2017", "published_at": "2027-01-01T00:00:00+00:00", "source": "C114"}
        self.assertTrue(collect._is_stale_undated_item(old_item, ref_year=2027))
        self.assertFalse(collect._is_stale_undated_item(fresh_item, ref_year=2027))
        self.assertFalse(collect._is_stale_undated_item(dated_old, ref_year=2027))

    def test_template_calendar_and_copy_cleanups(self):
        js = io.open(os.path.join(ROOT, "collector", "templates", "app.js"), encoding="utf-8").read()
        html = io.open(os.path.join(ROOT, "collector", "templates", "app.html"), encoding="utf-8").read()
        self.assertEqual(js.count("function renderCal("), 1, "Duplicate renderCal() must be removed")
        self.assertIn("Date.UTC(+cur.slice(0,4), +cur.slice(5,7), 0)", js)
        self.assertNotIn("collector/config.json", js)
        self.assertIn("meat-daemon-404/pat-hot", html)
        self.assertNotIn("sun-zihang/pat-hot", html)


if __name__ == "__main__":
    unittest.main()
