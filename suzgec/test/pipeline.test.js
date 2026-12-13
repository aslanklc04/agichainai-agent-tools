import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { createSuzgec, pruneJson } from "../src/core/pipeline.js";
import { MemoryStore, FileStore } from "../src/core/store.js";
import { countTokens } from "../src/core/tokens.js";

const big = (n) => Array.from({ length: n }, (_, i) => `line ${i}: ${"lorem ipsum dolor sit amet ".repeat(3)}`).join("\n");

test("repeated read of an unchanged file becomes a short note with a recovery handle", async () => {
  const s = createSuzgec({ store: new MemoryStore() });
  const file = big(400);
  const a = await s.observe({ tenant: "t1", session: "s", resourceKey: "fs:/src/app.js", output: file });
  const b = await s.observe({ tenant: "t1", session: "s", resourceKey: "fs:/src/app.js", output: file });
  assert.equal(b.engine, "reread-unchanged");
  assert.ok(b.deliveredTokens < 80, String(b.deliveredTokens));
  assert.ok(a.deliveredTokens > 0);
  const full = await s.query({ tenant: "t1", session: "s", handle: b.handle, op: { op: "full", maxTokens: 50000 } });
  assert.equal(full.content, file);
  // another session (another context) gets the content again, not a note
  const c = await s.observe({ tenant: "t1", session: "other", resourceKey: "fs:/src/app.js", output: file });
  assert.notEqual(c.engine, "reread-unchanged");
});

test("changed file comes back as a diff that contains exactly the edit", async () => {
  const s = createSuzgec({ store: new MemoryStore() });
  const v1 = big(400);
  const v2 = v1.replace("line 200: lorem", "line 200: CHANGED");
  await s.observe({ tenant: "t1", session: "s", resourceKey: "fs:/a.txt", output: v1 });
  const r = await s.observe({ tenant: "t1", session: "s", resourceKey: "fs:/a.txt", output: v2 });
  assert.equal(r.engine, "reread-diff");
  assert.match(r.content, /\+ line 200: CHANGED/);
  assert.match(r.content, /- line 200: lorem/);
  assert.ok(r.deliveredTokens < r.rawTokens * 0.1);
});

test("JSON record sets go behind a handle and queries over them are exact", async () => {
  const s = createSuzgec({ store: new MemoryStore() });
  const items = Array.from({ length: 2000 }, (_, i) => ({ id: i, state: i % 5 ? "closed" : "open", author: `u${i % 13}`, comments: i % 17, body: "x".repeat(200) }));
  const r = await s.observe({ tenant: "t1", tool: "github__list_issues", output: JSON.stringify({ total: 2000, items }) });
  assert.equal(r.engine, "json-table");
  assert.ok(r.deliveredTokens < r.rawTokens / 50);
  const q = await s.query({ tenant: "t1", handle: r.handle, op: { op: "table", where: [{ field: "state", op: "=", value: "open" }], groupBy: ["author"], aggs: [{ fn: "count" }, { fn: "sum", field: "comments" }], sort: [{ field: "count", dir: "desc" }], limit: 3 } });
  const res = JSON.parse(q.content);
  const open = items.filter((x) => x.state === "open");
  assert.equal(res.matched, open.length);
  const byAuthor = {}; for (const x of open) { const m = (byAuthor[x.author] ||= { c: 0, s: 0 }); m.c++; m.s += x.comments; }
  for (const g of res.rows) assert.deepEqual([g.count, g.sum_comments], [byAuthor[g.author].c, byAuthor[g.author].s]);
  const g = await s.query({ tenant: "t1", handle: r.handle, op: { op: "get", path: "total" } });
  assert.equal(g.content, "2000");
});

test("tenants are isolated: another tenant cannot read a handle, even with the exact id", async () => {
  for (const store of [new MemoryStore(), new FileStore(fs.mkdtempSync(path.join(os.tmpdir(), "sz-")))]) {
    const s = createSuzgec({ store });
    const r = await s.observe({ tenant: "acme", output: big(2000) });
    assert.ok(r.handle);
    await assert.rejects(s.query({ tenant: "rival", handle: r.handle, op: { op: "full" } }), /not found/);
    const ok = await s.query({ tenant: "acme", handle: r.handle, op: { op: "grep", pattern: "line 1999" } });
    assert.match(ok.content, /line 1999/);
    // reads are tenant-scoped too: same resource key in another tenant is a first read
    await s.observe({ tenant: "acme", session: "s", resourceKey: "k", output: big(300) });
    const o = await s.observe({ tenant: "rival", session: "s", resourceKey: "k", output: big(300) });
    assert.notEqual(o.engine, "reread-unchanged");
  }
  await assert.rejects(createSuzgec({ store: new MemoryStore() }).observe({ tenant: "../etc", output: "x" }), /invalid tenant/);
});

test("never delivers more than the raw output, small outputs pass through, budgets hold", async () => {
  const s = createSuzgec({ store: new MemoryStore() });
  const small = await s.observe({ tenant: "t", output: "ok: 3 files changed" });
  assert.equal(small.engine, "passthrough"); assert.equal(small.content, "ok: 3 files changed");
  const r = await s.observe({ tenant: "t", output: big(3000), budget: 800 });
  assert.ok(r.deliveredTokens <= 900, String(r.deliveredTokens));
  assert.ok(r.deliveredTokens <= r.rawTokens);
  const sl = await s.query({ tenant: "t", handle: r.handle, op: { op: "slice", from: 2999, to: 3000 } });
  assert.match(sl.content, /^2999: line 2998/);
});

test("focus keeps the relevant passages of a long page", async () => {
  const s = createSuzgec({ store: new MemoryStore() });
  const paras = Array.from({ length: 300 }, (_, i) => `<p>Paragraph ${i} about unrelated topics such as weather and sports.</p>`);
  paras.splice(150, 0, "<h2>Refund policy</h2><p>Refunds are paid within 14 days to the original card.</p>");
  const html = `<html><body><main>${paras.join("")}</main></body></html>`;
  const r = await s.observe({ tenant: "t", output: html, focus: "refund policy days" });
  assert.match(r.content, /Refunds are paid within 14 days/);
  assert.ok(r.deliveredTokens < 200, String(r.deliveredTokens));
});

test("ledger adds query tokens back, so savings are never overstated", async () => {
  const s = createSuzgec({ store: new MemoryStore() });
  const r = await s.observe({ tenant: "t", session: "x", output: big(1000) });
  await s.query({ tenant: "t", session: "x", handle: r.handle, op: { op: "grep", pattern: "line 5" } });
  const l = await s.ledger("t", "x");
  assert.equal(l.observations, 1); assert.equal(l.queries, 1);
  assert.ok(l.deliveredTokens > r.deliveredTokens);
  assert.equal(l.savedTokens, l.rawTokens - l.deliveredTokens);
});

test("pruneJson drops empty fields and summarizes long arrays without inventing values", () => {
  const p = JSON.parse(pruneJson({ a: null, b: "", c: [1, 2, 3, 4, 5, 6, 7], d: { e: {} }, f: "keep" }));
  assert.deepEqual(p, { c: [1, 2, 3, 4, 5, "…(+2 more items)"], f: "keep" });
  assert.ok(countTokens("hello world") > 0);
});

test("regression: source code is never treated as a log (lossless first read), even when lines differ only in numbers", async () => {
  const s = createSuzgec({ store: new MemoryStore() });
  const code = Array.from({ length: 400 }, (_, i) => `export const f${i} = (x) => x * ${i}; // helper number ${i}`).join("\n");
  const r = await s.observe({ tenant: "t", session: "s", resourceKey: "fs:/a.js", output: code });
  assert.equal(r.engine, "file");
  assert.equal(r.content, code);
  const plainText = await s.observe({ tenant: "t", output: code });
  assert.notEqual(plainText.engine, "log");
});
