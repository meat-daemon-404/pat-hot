# -*- coding: utf-8 -*-
import io
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _read(*parts):
    with io.open(os.path.join(ROOT, *parts), encoding="utf-8") as f:
        return f.read()


class TestP4QuickSearchAndHealth(unittest.TestCase):
    def setUp(self):
        self.html = _read("collector", "templates", "app.html")
        self.css = _read("collector", "templates", "app.css")
        self.js = _read("collector", "templates", "app.js")

    def test_quick_search_modal_markup_present(self):
        self.assertIn('id="qmodal"', self.html)
        self.assertIn('id="qm-input"', self.html)
        self.assertIn('id="qm-list"', self.html)
        self.assertIn('role="dialog"', self.html)

    def test_quick_search_modal_js_navigation_and_highlight(self):
        for sym in ("function escHighlight(", "function qmSearch(", "function qmRender(", "function openQuickModal(", "function closeQuickModal("):
            self.assertIn(sym, self.js)
        i = self.js.index("function bind()")
        body = self.js[i:]
        self.assertIn('e.key==="/"', body)
        self.assertIn('e.key.toLowerCase()==="k"', body)
        self.assertIn("ArrowDown", body)
        self.assertIn("ArrowUp", body)
        self.assertIn("openQuickModal()", body)
        self.assertIn("closeQuickModal()", body)

    def test_agent_live_source_and_mcp_health_panel(self):
        i = self.js.index("function renderAgent()")
        body = self.js[i:self.js.index("function renderMore()")]
        self.assertIn('id="ag-health"', body)
        self.assertIn('id="hl-grid"', body)
        self.assertIn('id="mcp-test-btn"', body)
        self.assertIn('id="health-refresh-btn"', body)
        self.assertIn('api/v1/"+c.id+"/daily.json', body)
        self.assertIn('method:"tools/list"', body)


if __name__ == "__main__":
    unittest.main()
