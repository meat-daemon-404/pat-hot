// Read-only Remote MCP endpoint (Streamable HTTP JSON-RPC 2.0) for PAT-HOT.
// Serves live data straight from static /api/v1/<ch>/*.json via env.ASSETS (no secrets, zero writes).

const VALID_CHANNELS = new Set(["tech", "physics", "astro"]);
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Mcp-Session-Id",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

const TOOLS = [
  {
    name: "pat_latest",
    description: "Get the latest curated PAT-HOT items for a channel (physics / astro / tech).",
    inputSchema: {
      type: "object",
      properties: {
        channel: { type: "string", enum: ["tech", "physics", "astro"], default: "tech" },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
        selectedOnly: { type: "boolean", default: true },
      },
    },
  },
  {
    name: "pat_hot_topics",
    description: "Get ranked 48h event-level hot topic clusters for a PAT-HOT channel.",
    inputSchema: {
      type: "object",
      properties: {
        channel: { type: "string", enum: ["tech", "physics", "astro"], default: "tech" },
        limit: { type: "integer", minimum: 1, maximum: 30, default: 10 },
      },
    },
  },
  {
    name: "pat_daily_digest",
    description: "Get a PAT-HOT daily digest issue (latest date when date is omitted).",
    inputSchema: {
      type: "object",
      properties: {
        channel: { type: "string", enum: ["tech", "physics", "astro"], default: "tech" },
        date: { type: "string", description: "Optional YYYY-MM-DD Beijing date" },
      },
    },
  },
  {
    name: "pat_search",
    description: "Search PAT-HOT items by keyword across title, summary, and source.",
    inputSchema: {
      type: "object",
      properties: {
        q: { type: "string", minLength: 1 },
        channel: { type: "string", enum: ["tech", "physics", "astro"], default: "tech" },
        limit: { type: "integer", minimum: 1, maximum: 30, default: 10 },
      },
      required: ["q"],
    },
  },
];

function jsonRes(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
  });
}

function rpcOk(id, result) {
  return jsonRes(200, { jsonrpc: "2.0", id: id ?? null, result });
}

function rpcErr(id, code, message, status = 200) {
  return jsonRes(status, { jsonrpc: "2.0", id: id ?? null, error: { code, message } });
}

function clampLimit(val, def, max) {
  const n = Number.isFinite(Number(val)) ? Math.floor(Number(val)) : def;
  return Math.max(1, Math.min(max, n));
}

function normalizeChannel(val) {
  const ch = String(val || "tech").toLowerCase();
  if (!VALID_CHANNELS.has(ch)) throw new Error(`Unsupported channel: ${ch}`);
  return ch;
}

async function loadAssetJson(requestUrl, env, path) {
  const target = new URL(path, requestUrl).toString();
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== "function") {
    throw new Error("ASSETS binding unavailable");
  }
  const r = await env.ASSETS.fetch(new Request(target, { method: "GET" }));
  if (!r.ok) throw new Error(`Asset fetch failed (${r.status}): ${path}`);
  return r.json();
}

function pickItem(i) {
  return {
    title: i.title,
    url: i.url,
    source: i.source,
    category: i.category,
    score: i.score,
    selected: !!i.selected,
    published_at: i.published_at || null,
    discovered_at: i.discovered_at || null,
    summary: i.llm_summary || i.summary || "",
  };
}

export async function handleToolCall(name, args, requestUrl, env) {
  const a = args && typeof args === "object" ? args : {};
  const ch = normalizeChannel(a.channel);

  if (name === "pat_latest") {
    const data = await loadAssetJson(requestUrl, env, `/api/v1/${ch}/items.json`);
    const lim = clampLimit(a.limit, 10, 50);
    const selOnly = a.selectedOnly !== false;
    let items = Array.isArray(data.items) ? data.items : [];
    if (selOnly) items = items.filter((i) => i.selected);
    items = items.slice().sort((x, y) => String(y.published_at || y.discovered_at || "").localeCompare(String(x.published_at || x.discovered_at || "")));
    return { channel: ch, generatedAt: data.generatedAt || null, count: Math.min(lim, items.length), items: items.slice(0, lim).map(pickItem) };
  }

  if (name === "pat_hot_topics") {
    const data = await loadAssetJson(requestUrl, env, `/api/v1/${ch}/hot-topics.json`);
    const lim = clampLimit(a.limit, 10, 30);
    const topics = Array.isArray(data.items) ? data.items : [];
    return {
      channel: ch,
      generatedAt: data.generatedAt || null,
      count: Math.min(lim, topics.length),
      topics: topics.slice(0, lim).map((t) => ({
        id: t.id,
        title: t.digestTitle || t.title,
        heat: t.heat ?? t.score ?? 0,
        status: t.status || "",
        source_count: t.source_count || 0,
        signal_count: t.signal_count || 0,
        top_terms: t.top_terms || [],
        url: (t.representative && t.representative.url) || ((t.links && t.links[0] && t.links[0].url) || ""),
        digest: t.digest || (t.representative && t.representative.summary) || "",
      })),
    };
  }

  if (name === "pat_daily_digest") {
    const data = await loadAssetJson(requestUrl, env, `/api/v1/${ch}/dailies.json`);
    const dates = Object.keys(data || {}).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse();
    if (!dates.length) return { channel: ch, date: null, issue: null };
    const reqDate = a.date ? String(a.date) : dates[0];
    if (!Object.prototype.hasOwnProperty.call(data, reqDate)) {
      throw new Error(`No daily digest for ${reqDate} (latest: ${dates[0]})`);
    }
    return { channel: ch, date: reqDate, latestDate: dates[0], issue: data[reqDate] };
  }

  if (name === "pat_search") {
    const q = String(a.q || "").trim().toLowerCase();
    if (!q) throw new Error("Parameter 'q' is required");
    const data = await loadAssetJson(requestUrl, env, `/api/v1/${ch}/items.json`);
    const lim = clampLimit(a.limit, 10, 30);
    const items = (Array.isArray(data.items) ? data.items : []).filter((i) =>
      `${i.title || ""} ${i.llm_summary || i.summary || ""} ${i.source || ""}`.toLowerCase().includes(q)
    );
    return { channel: ch, query: a.q, count: Math.min(lim, items.length), totalMatches: items.length, items: items.slice(0, lim).map(pickItem) };
  }

  throw new Error(`Unknown tool: ${name}`);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet() {
  return jsonRes(200, {
    name: "pat-hot-mcp",
    version: "1.0.0",
    transport: "streamable-http",
    readOnly: true,
    tools: TOOLS.map((t) => t.name),
  });
}

export async function onRequestPost({ request, env }) {
  let msg;
  try {
    const raw = await request.text();
    if (raw.length > 65536) return rpcErr(null, -32600, "Request too large", 413);
    msg = JSON.parse(raw);
  } catch {
    return rpcErr(null, -32700, "Parse error", 400);
  }
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) {
    return rpcErr(null, -32600, "Invalid JSON-RPC request", 400);
  }

  const { id, method, params } = msg;
  if (method === "initialize") {
    return rpcOk(id, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "pat-hot-mcp", version: "1.0.0" },
    });
  }
  if (method === "notifications/initialized") {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }
  if (method === "tools/list") {
    return rpcOk(id, { tools: TOOLS });
  }
  if (method === "tools/call") {
    const toolName = params && params.name;
    const args = (params && params.arguments) || {};
    try {
      const payload = await handleToolCall(toolName, args, request.url, env);
      return rpcOk(id, {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        isError: false,
      });
    } catch (err) {
      return rpcOk(id, {
        content: [{ type: "text", text: String((err && err.message) || err) }],
        isError: true,
      });
    }
  }
  return rpcErr(id, -32601, `Method not found: ${String(method || "")}`);
}
