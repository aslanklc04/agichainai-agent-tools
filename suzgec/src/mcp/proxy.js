// Süzgeç MCP proxy: the agent connects to this one server; it starts the real MCP servers, merges their tools, and
// passes every tool result through observe() before the agent sees it.
// Modes: "full" lists every upstream tool (namespaced server__tool) plus suzgec_query.
//        "lazy" lists only three tools (search, call, query) so large tool catalogs never enter the context.
import { StdioClient, lineReader } from "./jsonrpc.js";
import { countTokens } from "../core/tokens.js";

const SEP = "__";
const RESOURCE_ARGS = ["path", "file_path", "filePath", "file", "filename", "url", "uri", "href"];
// Only read-like tools take part in repeated-read detection. A write to the same path must not replace what the
// agent last read: the next read is then diffed against the version the agent actually has in its context.
const WRITE_RE = /(write|edit|create|update|delete|remove|move|rename|patch|apply|insert|replace|set|put|post|upload|commit|push|merge|run|exec)/i;
const READ_RE = /(read|get|fetch|cat|view|open|load|show|download|list|search|grep|find|query|browse|scrape|snapshot)/i;
export const isReadTool = (name) => READ_RE.test(name) && !WRITE_RE.test(name);
export const resourceKeyOf = (server, tool, args = {}) => {
  if (!isReadTool(tool)) return undefined;
  for (const k of RESOURCE_ARGS) if (typeof args[k] === "string" && args[k]) return `${server}:${args[k]}${args.offset != null || args.limit != null ? `#${args.offset ?? ""}-${args.limit ?? ""}` : ""}`;
  return undefined;
};

const QUERY_TOOL = {
  name: "suzgec_query",
  description: "Ask a Süzgeç handle for more of a tool result that was shortened, instead of re-running the tool. ops: table {where:[{field,op,value}],select,groupBy,aggs:[{fn:count|sum|avg|min|max|countDistinct,field}],sort:[{field,dir}],limit} computes exactly over stored records; grep {pattern,regex?,context?}; slice {from,to} (line numbers); section {heading}; get {path} (JSON path a.b.0.c); full {}.",
  inputSchema: { type: "object", required: ["handle", "op"], properties: { handle: { type: "string" }, op: { type: "object", description: 'e.g. {"op":"table","where":[{"field":"status","op":"=","value":"open"}],"groupBy":["author"],"aggs":[{"fn":"count"}]}' } } },
};
const SEARCH_TOOL = {
  name: "suzgec_search_tools",
  description: "Find tools by what you need (keywords). Returns the matching tools' names and input schemas. Call them with suzgec_call.",
  inputSchema: { type: "object", required: ["query"], properties: { query: { type: "string" }, limit: { type: "number" } } },
};
const CALL_TOOL = {
  name: "suzgec_call",
  description: "Call a tool found with suzgec_search_tools. Optional focus: keywords to keep only the relevant parts of a long result.",
  inputSchema: { type: "object", required: ["name"], properties: { name: { type: "string" }, arguments: { type: "object" }, focus: { type: "string" } } },
};

export function rankTools(tools, query, limit = 5) {
  const q = String(query).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];
  return tools.map((t) => {
    const hay = `${t.name} ${t.description || ""} ${Object.keys(t.inputSchema?.properties || {}).join(" ")}`.toLowerCase();
    const nameHits = q.filter((w) => t.name.toLowerCase().includes(w)).length;
    return { t, s: q.reduce((a, w) => a + (hay.includes(w) ? 1 : 0), 0) + nameHits * 2 };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.t);
}

export async function startProxy({ suzgec, tenant, session = "_", servers, mode = "full", budget, input = process.stdin, output = process.stdout, clientFactory = (n, c) => new StdioClient(n, c) }) {
  const clients = new Map();
  let tools = []; // [{ name (namespaced), server, upstream, description, inputSchema }]
  const write = (m) => output.write(JSON.stringify(m) + "\n");
  const stats = { listedTokensFull: 0, listedTokensServed: 0 };

  async function loadTools() {
    tools = [];
    for (const [name, c] of clients) {
      let cursor; do {
        const r = await c.request("tools/list", cursor ? { cursor } : {});
        for (const t of r.tools || []) tools.push({ ...t, name: `${name}${SEP}${t.name}`, server: name, upstream: t.name });
        cursor = r.nextCursor;
      } while (cursor);
    }
  }
  const visible = () => {
    const strip = (t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema, ...(t.annotations ? { annotations: t.annotations } : {}) });
    const full = [...tools.map(strip), QUERY_TOOL];
    stats.listedTokensFull = countTokens(JSON.stringify(full));
    const served = mode === "lazy" ? [SEARCH_TOOL, CALL_TOOL, QUERY_TOOL] : full;
    stats.listedTokensServed = countTokens(JSON.stringify(served));
    return served;
  };

  async function callUpstream(name, args, focus) {
    const t = tools.find((x) => x.name === name);
    if (!t) return { isError: true, content: [{ type: "text", text: `unknown tool ${name}. Use suzgec_search_tools.` }] };
    const r = await clients.get(t.server).request("tools/call", { name: t.upstream, arguments: args || {} });
    if (r.isError) return r; // errors pass through unchanged (they are short and the agent must see them exactly)
    const o = await suzgec.observe({ tenant, session, tool: name, resourceKey: resourceKeyOf(t.server, t.upstream, args), output: r, focus, budget });
    return { content: [{ type: "text", text: o.content }], _meta: { suzgec: { engine: o.engine, rawTokens: o.rawTokens, deliveredTokens: o.deliveredTokens, handle: o.handle } } };
  }

  async function handle(m) {
    const reply = (result) => m.id != null && write({ jsonrpc: "2.0", id: m.id, result });
    const fail = (code, message) => m.id != null && write({ jsonrpc: "2.0", id: m.id, error: { code, message } });
    try {
      switch (m.method) {
        case "initialize":
          for (const [n, cfg] of Object.entries(servers)) { const c = clientFactory(n, cfg); await c.init({ name: "suzgec", version: "0.1.0" }); clients.set(n, c); }
          await loadTools();
          return reply({ protocolVersion: m.params?.protocolVersion || "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "suzgec", version: "0.1.0" }, instructions: "Tool results pass through Süzgeç: long outputs are shortened, repeated reads become short notes, and large data stays behind a handle you can query with suzgec_query." });
        case "notifications/initialized": return;
        case "ping": return reply({});
        case "tools/list": return reply({ tools: visible() });
        case "tools/call": {
          const { name, arguments: a = {} } = m.params || {};
          if (name === QUERY_TOOL.name) { const q = await suzgec.query({ tenant, session, handle: a.handle, op: a.op || {} }); return reply({ content: [{ type: "text", text: q.content }] }); }
          if (name === SEARCH_TOOL.name) { const hits = rankTools(tools, a.query, Math.min(a.limit || 5, 20)); return reply({ content: [{ type: "text", text: hits.length ? JSON.stringify(hits.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }))) : "no tool matches; try other words" }] }); }
          if (name === CALL_TOOL.name) return reply(await callUpstream(a.name, a.arguments, a.focus));
          return reply(await callUpstream(name, a));
        }
        default: if (m.id != null) return fail(-32601, "method not found");
      }
    } catch (e) { return fail(e.status === 400 || e.status === 404 ? -32602 : -32603, String(e.message || e).slice(0, 300)); }
  }

  const queue = []; let busy = false;
  const pump = async () => { if (busy) return; busy = true; while (queue.length) await handle(queue.shift()); busy = false; };
  lineReader(input, (m) => { queue.push(m); pump(); });
  return { stats, close: () => { for (const c of clients.values()) c.close(); }, _tools: () => tools };
}
