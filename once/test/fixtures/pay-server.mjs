// MCP stdio payment server for tests. FAULTS env: comma list consumed in order per create_payment call:
// ok | late | lostAck | errAfter | hang. Ledger is printed by the list_payments tool. KEY=0 disables idempotency keys.
import readline from "node:readline";
const faults = (process.env.FAULTS || "").split(",").filter(Boolean);
const supportsKey = process.env.KEY !== "0";
const ledger = [], byKey = new Map();
const send = (m) => process.stdout.write(JSON.stringify(m) + "\n");
const tools = [
  { name: "create_payment", description: "Charge a customer", inputSchema: { type: "object", properties: { to: { type: "string" }, amount: { type: "number" }, idempotency_key: { type: "string" } }, required: ["to", "amount"] } },
  { name: "list_payments", description: "List payments", inputSchema: { type: "object", properties: {} } },
];
readline.createInterface({ input: process.stdin }).on("line", async (line) => {
  const m = JSON.parse(line); if (m.id == null) return;
  if (m.method === "initialize") return send({ jsonrpc: "2.0", id: m.id, result: { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "pay", version: "1" } } });
  if (m.method === "tools/list") return send({ jsonrpc: "2.0", id: m.id, result: { tools } });
  if (m.method !== "tools/call") return send({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "nope" } });
  const { name, arguments: a = {} } = m.params;
  if (name === "list_payments") return send({ jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text: JSON.stringify(ledger) }] } });
  const k = supportsKey ? a.idempotency_key : undefined;
  let p = k != null ? byKey.get(k) : null;
  if (!p) { p = { id: "pay_" + (ledger.length + 1), to: a.to, amount: a.amount }; ledger.push(p); if (k != null) byKey.set(k, p); }
  const f = faults.shift() || "ok";
  const ok = { jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text: JSON.stringify({ status: "succeeded", payment: p.id }) }] } };
  if (f === "late") { setTimeout(() => send(ok), 400); return; }
  if (f === "lostAck" || f === "hang") return; // committed, answer never comes (caller times out)
  if (f === "errAfter") return send({ jsonrpc: "2.0", id: m.id, result: { isError: true, content: [{ type: "text", text: "502 upstream error" }] } });
  send(ok);
});
