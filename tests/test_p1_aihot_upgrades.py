import io
import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class TestP1AihotUpgrades(unittest.TestCase):
    def setUp(self):
        self.js = io.open(os.path.join(ROOT, "collector", "templates", "app.js"), encoding="utf-8").read()
        self.css = io.open(os.path.join(ROOT, "collector", "templates", "app.css"), encoding="utf-8").read()
        self.html = io.open(os.path.join(ROOT, "collector", "templates", "app.html"), encoding="utf-8").read()

    def test_claude_design_tokens_applied(self):
        self.assertIn("--bg:#faf9f5", self.css)
        self.assertIn("--bg:#181715", self.css)
        self.assertIn("--hot:#cc785c", self.css)
        self.assertIn("--serif:", self.css)

    def test_multidimensional_filter_panel_present(self):
        self.assertIn("data-fcat", self.js)
        self.assertIn("data-fscore", self.js)
        self.assertIn("fscoreCustom", self.js)
        self.assertIn("state.allUnread", self.js)
        self.assertIn("ALL_FILTER_KEY", self.js)

    def test_story_cluster_route_and_view_present(self):
        self.assertIn('id="view-story"', self.html)
        self.assertIn("renderers.story=renderStory", self.js)
        self.assertIn('name.startsWith("/story/")', self.js)
        self.assertIn("storyOfficial", self.js)
        self.assertIn("story-chart", self.js)

    def test_weekly_and_monthly_digest_rollups_present(self):
        self.assertIn("renderDailyRollup", self.js)
        self.assertIn('data-dm="weekly"', self.js)
        self.assertIn('data-dm="monthly"', self.js)


if __name__ == "__main__":
    unittest.main()
