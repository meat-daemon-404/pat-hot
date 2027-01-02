import assert from "node:assert/strict";
import test from "node:test";
import { onRequestGet, onRequestOptions, onRequestPost } from "../../functions/api/mcp.js";

function makeAssetsEnv() {
  const fixtures = {
    "/api/v1/tech/items.json": {
      generatedAt: "2027-01-02T00:00:00Z",
      items: [
        { title: "InP Laser Breakthrough", url: "https://ex.com/1", source: "SPIE", category: "光通信", score: 82, selected: true, published_at: "2027-01-01T10:00:00Z", summary: "New InP laser" },
        { title: "Minor Update", url: "https://ex.com/2", source: "Blog", category: "其他", score: 40, selected: false, published_at: "2027-01-01T08:00:00Z", summary: "Low score" },
      ],
    },
    "/api/v1/tech/hot-topics.json": {
      generatedAt: "2027-01-02T00:00:00Z",
      items: [{ id: "t1", title: "Laser Cluster", heat: 77, source_count: 3, signal_count: 5, top_terms: ["InP"], representative: { url: "https://ex.com/1", summary: "Summary" } }],
    },
    "/api/v1/tech/dailies.json": {
      "2027-01-02": { date: "2027-01-02", headline: { title: "Lead Story", url: "https://ex.com/1" }, picks: [], flash: [] },
    },
  };
  return {
    ASSETS: {
      async fetch(req) {
        const p = new URL(req.url).pathname;
        if (!(p in fixtures)) return new Response("not found", { status: 404 });
        return new Response(JSON.stringify(fixtures[p]), { status: 200, headers: { "Content-Type": "application/json" } });
      },
    },
  };
}

function post(body) {
  return onRequestPost({
    request: new Request("https://pat-hot.pages.dev/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env: makeAssetsEnv(),
  });
}

test("GET /api/mcp advertises read-only tools and OPTIONS returns 204", async () => {
  const opt = await onRequestOptions();
  assert.equal(opt.status, 204);
  const res = await onRequestGet();
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.readOnly, true);
  assert.deepEqual(j.tools, ["pat_latest", "pat_hot_topics", "pat_daily_digest", "pat_search"]);
});

test("initialize and tools/list return valid MCP payloads", async () => {
  const init = await (await post({ jsonrpc: "2.0", id: 1, method: "initialize" })).json();
  assert.equal(init.result.serverInfo.name, "pat-hot-mcp");
  const list = await (await post({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json();
  assert.equal(list.result.tools.length, 4);
});

test("tools/call pat_latest, pat_hot_topics, pat_daily_digest, pat_search work", async () => {
  const latest = await (await post({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "pat_latest", arguments: { channel: "tech", selectedOnly: true } } })).json();
  const lp = JSON.parse(latest.result.content[0].text);
  assert.equal(lp.count, 1);
  assert.equal(lp.items[0].title, "InP Laser Breakthrough");

  const hot = await (await post({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "pat_hot_topics", arguments: { channel: "tech" } } })).json();
  const hp = JSON.parse(hot.result.content[0].text);
  assert.equal(hp.topics[0].heat, 77);

  const daily = await (await post({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "pat_daily_digest", arguments: { channel: "tech" } } })).json();
  const dp = JSON.parse(daily.result.content[0].text);
  assert.equal(dp.date, "2027-01-02");

  const search = await (await post({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "pat_search", arguments: { q: "laser" } } })).json();
  const sp = JSON.parse(search.result.content[0].text);
  assert.equal(sp.totalMatches, 1);
});

test("rejects bad channel, unknown method, and malformed JSON", async () => {
  const badCh = await (await post({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "pat_latest", arguments: { channel: "evil" } } })).json();
  assert.equal(badCh.result.isError, true);
  const badMethod = await (await post({ jsonrpc: "2.0", id: 8, method: "nope/run" })).json();
  assert.equal(badMethod.error.code, -32601);
  const badJson = await post("{broken");
  assert.equal(badJson.status, 400);
});
