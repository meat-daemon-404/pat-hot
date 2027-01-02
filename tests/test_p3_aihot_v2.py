# -*- coding: utf-8 -*-
import io
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _read(*parts):
    with io.open(os.path.join(ROOT, *parts), encoding="utf-8") as f:
        return f.read()


class TestP3AihotV2(unittest.TestCase):
    def setUp(self):
        self.html = _read("collector", "templates", "app.html")
        self.css = _read("collector", "templates", "app.css")
        self.js = _read("collector", "templates", "app.js")
        self.update_yml = _read(".github", "workflows", "update.yml")

    def test_update_yml_fixes_pages_race_before_cf_deploy(self):
        self.assertIn("sleep 15", self.update_yml)
        self.assertIn("continue-on-error: true", self.update_yml)
        self.assertIn("if: ${{ !cancelled() }}", self.update_yml)
        idx_wait = self.update_yml.index("sleep 15")
        idx_dep = self.update_yml.index("actions/deploy-pages@v4")
        idx_cf = self.update_yml.index("wrangler@4 pages deploy")
        self.assertLess(idx_wait, idx_dep)
        self.assertLess(idx_dep, idx_cf)

    def test_agent_hub_copy_cards_present(self):
        i = self.js.index("function renderAgent()")
        body = self.js[i:self.js.index("function renderMore()")]
        self.assertIn("https://pat-hot.pages.dev/api/mcp", body)
        self.assertIn("mcpServers", body)
        self.assertIn("daily.md", body)
        self.assertIn("hot.md", body)
        self.assertIn("data-copy-idx", body)
        self.assertIn("copyText(", body)
        self.assertIn("tools/list", body)

    def test_topics_timeline_and_events_present(self):
        i = self.js.index("function renderTopics()")
        body = self.js[i:self.js.index("function renderTrends()")]
        self.assertIn("data-toggle-cat", body)
        self.assertIn("tcard-tl", body)
        self.assertIn("topicTimeline14", body)
        self.assertIn("topicTopEvents", body)
        self.assertIn("topicKeySources", body)
        self.assertIn("data-cat=", body)

    def test_svg_icons_replace_nav_and_filter_emojis(self):
        dnav_m = re.search(r'<nav class="dnav" id="dnav">(.*?)</nav>', self.html, re.S)
        self.assertIsNotNone(dnav_m)
        dnav = dnav_m.group(1)
        self.assertGreaterEqual(dnav.count('class="navico"'), 12)
        self.assertNotIn("🔗", dnav)
        self.assertNotIn("🔬", self.js[self.js.index("function renderFeed()"):self.js.index("function renderCal()")])
        self.assertNotIn("📅", self.js[self.js.index("function renderFeed()"):self.js.index("function renderCal()")])
        self.assertNotIn("📡", self.js)
        self.assertNotIn("⚡", self.js)


if __name__ == "__main__":
    unittest.main()
