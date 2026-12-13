import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSuzgec } from "../src/core/pipeline.js";
import { MemoryStore } from "../src/core/store.js";
import { startProxy } from "../src/mcp/proxy.js";
import { lineReader } from "../src/mcp/jsonrpc.js";

const FAKE = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "fake-mcp-server.mjs");

async function agent(mode) {
  const toProxy = new PassThrough(), fromProxy = new PassThrough();
  const p = await startProxy({ suzgec: createSuzgec({ store: new MemoryStore() }), tenant: "t", session: "s", servers: { gh: { command: process.execPath, args: [FAKE] } }, mode, input: toProxy, output: fromProxy });
  let id = 0; const waiting = new Map();
  lineReader(fromProxy, (m) => { const w = waiting.get(m.id); if (w) { waiting.delete(m.id); w(m); } });
  const rpc = (method, params) => new Promise((r) => { const i = ++id; waiting.set(i, r); toProxy.write(JSON.stringify({ jsonrpc: "2.0", id: i, method, params }) + "\n"); });
  const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } });
  return { p, rpc, init };
}

test("mcp proxy (full mode): namespaced tools, shrunk results, reread note, diff, handle query", async () => {
  const { p, rpc, init } = await agent("full");
  try {
    assert.equal(init.result.serverInfo.name, "suzgec");
    const list = (await rpc("tools/list", {})).result.tools;
    assert.ok(list.find((t) => t.name === "gh__read_file"));
    assert.ok(list.find((t) => t.name === "suzgec_query"));
    const call = async (name, args) => (await rpc("tools/call", { name, arguments: args })).result;
    const a = await call("gh__read_file", { path: "/src/app.js" });
    const b = await call("gh__read_file", { path: "/src/app.js" });
    assert.match(b.content[0].text, /unchanged since your read #1/);
    assert.ok(b._meta.suzgec.deliveredTokens < 80);
    await call("gh__edit_file", { path: "/src/app.js" });
    const c = await call("gh__read_file", { path: "/src/app.js" });
    assert.match(c.content[0].text, /\+ export const f5 .*helper number FIVE/);
    const issues = await call("gh__list_issues", {});
    assert.equal(issues._meta.suzgec.engine, "json-table");
    const h = issues._meta.suzgec.handle;
    const q = await call("suzgec_query", { handle: h, op: { op: "table", where: [{ field: "state", op: "=", value: "open" }], aggs: [{ fn: "count" }] } });
    assert.equal(JSON.parse(q.content[0].text).rows[0].count, 167);
    const page = await call("gh__fetch_page", { url: "https://example.com/pricing" });
    assert.ok(!page.content[0].text.includes("track()"));
    assert.ok(page._meta.suzgec.deliveredTokens < page._meta.suzgec.rawTokens);
    assert.ok(a.content[0].text.length > 0);
  } finally { p.close(); }
});

test("mcp proxy (lazy mode): 3 tools listed instead of 64, search + call + focus work", async () => {
  const { p, rpc } = await agent("lazy");
  try {
    const list = (await rpc("tools/list", {})).result.tools;
    assert.deepEqual(list.map((t) => t.name), ["suzgec_search_tools", "suzgec_call", "suzgec_query"]);
    assert.ok(p.stats.listedTokensServed < p.stats.listedTokensFull / 5, JSON.stringify(p.stats));
    const found = JSON.parse((await rpc("tools/call", { name: "suzgec_search_tools", arguments: { query: "fetch web page html" } })).result.content[0].text);
    assert.equal(found[0].name, "gh__fetch_page");
    const r = (await rpc("tools/call", { name: "suzgec_call", arguments: { name: "gh__fetch_page", arguments: { url: "https://example.com/pricing" }, focus: "Pro plan price per month" } })).result;
    assert.match(r.content[0].text, /Pro plan costs \$20 per month/);
    const bad = (await rpc("tools/call", { name: "suzgec_call", arguments: { name: "gh__nope" } })).result;
    assert.equal(bad.isError, true);
  } finally { p.close(); }
});

test("regression: write tools on the same path do not replace the read record", async () => {
  const { isReadTool, resourceKeyOf } = await import("../src/mcp/proxy.js");
  for (const n of ["read_file", "get_file_contents", "fetch", "browser_snapshot", "list_issues"]) assert.ok(isReadTool(n), n);
  for (const n of ["edit_file", "write_file", "create_or_update_file", "delete_file", "run_command", "push_files"]) assert.ok(!isReadTool(n), n);
  assert.equal(resourceKeyOf("fs", "edit_file", { path: "/a" }), undefined);
  assert.equal(resourceKeyOf("fs", "read_file", { path: "/a" }), "fs:/a");
});
