// Once as an MCP stdio proxy: the agent's MCP client starts Once instead of the server; Once starts the real server,
// passes reads through and puts every write tool behind the exactly-once layer.
//   once.json: { "server": { "command": "npx", "args": ["-y", "some-payments-mcp"] },
//                "keyParams": { "create_payment": "idempotency_key" },   // tools whose server dedupes by a key
//                "writeTools": ["create_payment"], "upstreamTimeoutMs": 60000 }
import { StdioClient, lineReader } from "../../suzgec/src/mcp/jsonrpc.js";
import { createOnce, defaultIsWrite } from "./once.js";

export async function startOnce({ server, keyParams = {}, writeTools = null, upstreamTimeoutMs = 60_000, session = "s-" + process.pid, input = process.stdin, output = process.stdout, clientFactory = (c) => new StdioClient("upstream", c, { timeoutMs: upstreamTimeoutMs }) }) {
  const up = clientFactory(server);
  await up.init({ name: "once", version: "0.1.0" });
  const isWrite = (tool) => (writeTools ? writeTools.includes(tool) : defaultIsWrite(tool));
  // Different tools may take the key under different names: route per tool.
  const call = async (tool, args) => {
    try { return await up.request("tools/call", { name: tool, arguments: args }); }
    catch (e) { if (e.rpc) return { isError: true, content: [{ type: "text", text: e.message }] }; throw e; } // JSON-RPC error = a definite answer; timeout / exit = unknown
  };
  const layers = new Map(); // keyParam -> once instance (one per key name keeps state per tool family)
  const layerFor = (tool) => { const kp = keyParams[tool] || null; const id = kp || "_none"; if (!layers.has(id)) layers.set(id, createOnce({ call, isWrite, keyParam: kp })); return layers.get(id); };
  const inflight = new Map(); // JSON-RPC id -> AbortController (notifications/cancelled)
  const send = (m) => output.write(JSON.stringify(m) + "\n");
  let tools = null;
  async function listTools() {
    const r = await up.request("tools/list", {});
    tools = (r.tools || []).map((t) => !isWrite(t.name) ? t : {
      ...t,
      description: (t.description || "") + " [Once: retries of this call never execute twice. Pass once_key (e.g. the invoice or order number) when two calls with identical arguments are really two separate operations.]",
      inputSchema: { ...(t.inputSchema || { type: "object" }), properties: { ...((t.inputSchema || {}).properties || {}), once_key: { type: "string", description: "Optional. Your id for this operation; the same once_key never executes twice." } } },
    });
    tools.push({ name: "once_status", description: "Receipt of a write operation by its key prefix (from the _once field of a result): state, attempts, replays.", inputSchema: { type: "object", properties: { key: { type: "string" } }, required: ["key"] } });
    return tools;
  }
  async function handle(m) {
    if (m.method === "notifications/cancelled") { inflight.get(m.params?.requestId)?.abort(new Error("cancelled by client")); return; }
    if (m.id == null) return;
    const reply = (result) => send({ jsonrpc: "2.0", id: m.id, result });
    const fail = (code, message, data) => send({ jsonrpc: "2.0", id: m.id, error: { code, message, ...(data ? { data } : {}) } });
    try {
      switch (m.method) {
        case "initialize": return reply({ protocolVersion: m.params?.protocolVersion || "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "once", version: "0.1.0" }, instructions: "Write tools pass through Once: if a call times out or fails, calling it again with the same arguments is safe and will not execute twice." });
        case "ping": return reply({});
        case "tools/list": return reply({ tools: await listTools() });
        case "tools/call": {
          const { name, arguments: args = {} } = m.params || {};
          if (name === "once_status") { for (const l of layers.values()) { const s = l.status(String(args.key || "")); if (s) return reply({ content: [{ type: "text", text: JSON.stringify(s) }] }); } return reply({ isError: true, content: [{ type: "text", text: "no such operation" }] }); }
          const ac = new AbortController(); inflight.set(m.id, ac);
          try {
            const r = await layerFor(name).callTool(session, name, args, { signal: ac.signal });
            const { _once, ...res } = r || {};
            return reply(_once ? { ...res, content: [...(res.content || []), { type: "text", text: "[once] " + JSON.stringify(_once) }] } : res);
          } catch (e) {
            if (ac.signal.aborted) return; // client gave up on this request; nothing to answer
            if (e.code === "ONCE_OUTCOME_UNKNOWN") return reply({ isError: true, content: [{ type: "text", text: e.message }] });
            return reply({ isError: true, content: [{ type: "text", text: `upstream did not answer (${e.message}). The operation may have executed; calling again with the same arguments is safe.` }] });
          } finally { inflight.delete(m.id); }
        }
        default: return fail(-32601, "method not found");
      }
    } catch (e) { return fail(-32603, String(e.message || e)); }
  }
  lineReader(input, (m) => { handle(m); });
  return { close: () => up.close(), layers };
}
