import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
function client(env, cfgExtra = {}) {
  const cfg = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "once-")), "once.json");
  fs.writeFileSync(cfg, JSON.stringify({ server: { command: process.execPath, args: [path.join(DIR, "fixtures/pay-server.mjs")], env }, upstreamTimeoutMs: 150, ...cfgExtra }));
  const p = spawn(process.execPath, [path.join(DIR, "../src/cli.js"), "--config", cfg], { stdio: ["pipe", "pipe", "inherit"] });
  const waits = new Map(); let id = 0;
  readline.createInterface({ input: p.stdout }).on("line", (l) => { const m = JSON.parse(l); waits.get(m.id)?.(m); });
  const req = (method, params) => new Promise((r) => { const i = ++id; waits.set(i, r); p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: i, method, params }) + "\n"); });
  const callTool = async (name, args) => (await req("tools/call", { name, arguments: args })).result;
  return { req, callTool, close: () => p.kill() };
}
const ledger = async (c) => JSON.parse((await c.callTool("list_payments", {})).content[0].text);

test("real MCP stdio: late answer → agent retries → server dedupes by Once's key → one payment", async () => {
  const c = client({ FAULTS: "late,ok" }, { keyParams: { create_payment: "idempotency_key" } });
  await c.req("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
  const tl = await c.req("tools/list", {});
  const cp = tl.result.tools.find((t) => t.name === "create_payment");
  assert.ok(cp.inputSchema.properties.once_key); assert.ok(tl.result.tools.some((t) => t.name === "once_status"));
  const r1 = await c.callTool("create_payment", { to: "acme", amount: 4900 });
  assert.equal(r1.isError, true); assert.match(r1.content[0].text, /safe/);
  const r2 = await c.callTool("create_payment", { to: "acme", amount: 4900 });
  assert.match(r2.content[0].text, /pay_1/);
  assert.equal((await ledger(c)).length, 1);
  c.close();
});
test("real MCP stdio: server without keys, lost answer → Once does not re-send and says verify first", async () => {
  const c = client({ FAULTS: "lostAck", KEY: "0" }, { keyParams: {} });
  await c.req("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
  await c.req("tools/list", {});
  await c.callTool("create_payment", { to: "acme", amount: 4900 });
  const r2 = await c.callTool("create_payment", { to: "acme", amount: 4900 });
  assert.equal(r2.isError, true); assert.match(r2.content[0].text, /outcome unknown/);
  assert.equal((await ledger(c)).length, 1);
  c.close();
});
