// Süzgeç A/B benchmark on REAL data (fixtures collected by bench/collect.sh).
//   A = the raw tool output goes into the model's context (what agents do today).
//   B = the same output passes through Süzgeç; when a task needs more, B issues the handle queries an agent would.
// Ground truth for every question is computed by independent plain JS on the raw data, never by Süzgeç's own engine.
// Measured: tokens in (A vs B, o200k tokenizer), tool calls, engine time, memory, answer correctness for B,
// whether A even fits in a 200k-token context. Not measured here: model answer quality (needs paid model APIs; see
// bench/llm-ab.mjs), GPU (closed APIs do not expose it).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createSuzgec } from "../src/core/pipeline.js";
import { MemoryStore } from "../src/core/store.js";
import { o200kCount } from "../src/core/tokens.js";
// Always measure with the exact o200k tokenizer, whatever counter the engine uses for its own budgets.
const countTokens = (t) => (t == null ? 0 : o200kCount(typeof t === "string" ? t : JSON.stringify(t)));
import { startProxy } from "../src/mcp/proxy.js";
import { PassThrough } from "node:stream";
import { lineReader } from "../src/mcp/jsonrpc.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FX = process.env.BENCH_FIXTURES ? path.resolve(process.env.BENCH_FIXTURES) : path.join(DIR, "fixtures");
const rd = (p) => fs.readFileSync(path.join(FX, p), "utf8");
const has = (p) => fs.existsSync(path.join(FX, p));
const results = [];
const s = createSuzgec({ store: new MemoryStore() });
let sessionNo = 0;

async function scenario(group, name, task, fn) {
  const mem0 = process.memoryUsage().rss;
  const t0 = performance.now();
  try {
    const r = await fn(`s${++sessionNo}`);
    const ms = performance.now() - t0;
    results.push({ group, name, task, ...r, engineMs: +ms.toFixed(1), rssDeltaMB: +((process.memoryUsage().rss - mem0) / 1048576).toFixed(1) });
    process.stderr.write(`✔ ${group} · ${name}: A ${r.aTokens} → B ${r.bTokens} tok${r.correct === false ? " ✘ WRONG" : ""}\n`);
  } catch (e) { results.push({ group, name, task, error: String(e.message || e) }); process.stderr.write(`✘ ${group} · ${name}: ${e.message}\n`); }
}
// B side helpers: observe then optional queries; every delivered token is counted, plus the query arguments.
async function bObserve(session, args) { return s.observe({ tenant: "bench", session, ...args }); }
async function bQuery(session, handle, op) { const q = await s.query({ tenant: "bench", session, handle, op }); return { ...q, argTokens: countTokens(JSON.stringify({ handle, op })) }; }

// ---------- 1. Web pages (real pages of agichainai.com) ----------
const stripVisible = (h) => h.replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");
const words = (t) => new Set((t.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []));
if (has("html")) for (const f of fs.readdirSync(path.join(FX, "html")).sort()) {
  const html = rd(`html/${f}`);
  const h1 = (html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/gi, (e) => ({ "&amp;": "&", "&mdash;": "—", "&middot;": "·", "&#39;": "'" }[e] || " ")).replace(/\s+/g, " ").trim();
  await scenario("web page", f, `Read the page and report its main heading ("${h1.slice(0, 50)}")`, async (ss) => {
    const o = await bObserve(ss, { tool: "fetch", resourceKey: "https://agichainai.com/" + f, output: html });
    const vis = words(stripVisible(html)), got = words(o.content);
    const recall = [...vis].filter((w) => got.has(w)).length / Math.max(1, vis.size);
    const norm = (x) => x.replace(/\s+/g, " ").toLowerCase();
    return { aTokens: countTokens(html), bTokens: o.deliveredTokens, aCalls: 1, bCalls: 1, engine: o.engine, correct: !h1 || norm(o.content).includes(norm(h1).slice(0, 40)), visibleWordRecall: +recall.toFixed(3) };
  });
}
// focused reads: a question whose answer sits in one paragraph of a long page
for (const [f, focus, needle] of [["borrow_index.html", "liquidation loan to value", "liquidat"], ["pages_whitepaper.html", "total supply AGI tokens", "1,000,000,000"], ["pages_faq.html", "fees cost how much", "fee"]]) {
  if (!has(`html/${f}`)) continue;
  const html = rd(`html/${f}`);
  await scenario("web page + focus", f, `Find the passage about "${focus}"`, async (ss) => {
    const o = await bObserve(ss, { tool: "fetch", output: html, focus, budget: 600 });
    const visible = stripVisible(html);
    const present = visible.toLowerCase().includes(needle.toLowerCase());
    return { aTokens: countTokens(html), bTokens: o.deliveredTokens, aCalls: 1, bCalls: 1, engine: o.engine, correct: present ? o.content.toLowerCase().includes(needle.toLowerCase()) : null };
  });
}

// ---------- 2. JSON API responses (real GitHub REST responses) ----------
const jsonQ = [
  ["json/gh-commits.json", "Count commits whose message starts with 'Merge'", (d) => d.filter((c) => c.commit.message.startsWith("Merge")).length, [{ op: "table", where: [{ field: "commit.message", op: "startsWith", value: "Merge" }], aggs: [{ fn: "count" }] }], (q) => JSON.parse(q[0].content).rows[0].count],
  ["json/gh-site-commits.json", "Which author email made the most commits, and how many?", (d) => { const m = {}; for (const c of d) m[c.commit.author.email] = (m[c.commit.author.email] || 0) + 1; return Math.max(...Object.values(m)); }, [{ op: "table", groupBy: ["commit.author.email"], aggs: [{ fn: "count" }], sort: [{ field: "count", dir: "desc" }], limit: 1 }], (q) => JSON.parse(q[0].content).rows[0].count],
  ["json/gh-runs.json", "How many workflow runs failed, per workflow?", (d) => d.workflow_runs.filter((r) => r.conclusion === "failure").length, [{ op: "table", where: [{ field: "conclusion", op: "=", value: "failure" }], aggs: [{ fn: "count" }] }], (q) => JSON.parse(q[0].content).rows[0]?.count ?? 0],
  ["json/gh-tree.json", "How many files are under x402-notary/src/?", (d) => d.tree.filter((t) => t.type === "blob" && t.path.startsWith("x402-notary/src/")).length, [{ op: "table", where: [{ field: "type", op: "=", value: "blob" }, { field: "path", op: "startsWith", value: "x402-notary/src/" }], aggs: [{ fn: "count" }] }], (q) => JSON.parse(q[0].content).rows[0].count],
  ["json/gh-branches.json", "How many branches start with rd/2026-12?", (d) => d.filter((b) => b.name.startsWith("rd/2026-12")).length, [{ op: "table", where: [{ field: "name", op: "startsWith", value: "rd/2026-12" }], aggs: [{ fn: "count" }] }], (q) => JSON.parse(q[0].content).rows[0].count],
  ["json/live-check.json", "What Worker version does the live check report?", (d) => d.http["worker /status"].body.version, [{ op: "get", path: "http.worker /status.body.version" }], (q) => JSON.parse(q[0].content)],
];
for (const [f, task, truth, ops, read] of jsonQ) {
  if (!has(f)) continue;
  const raw = rd(f), data = JSON.parse(raw);
  await scenario("JSON API", path.basename(f), task, async (ss) => {
    const o = await bObserve(ss, { tool: "github_api", output: raw });
    const qs = []; for (const op of ops) qs.push(await bQuery(ss, o.handle, op));
    let ans; try { ans = read(qs); } catch { ans = undefined; }
    // live-check.json is a nested object: the pruned JSON already contains the answer, the query is a fallback
    const expected = truth(data);
    const correct = ans === expected || (typeof expected === "string" && o.content.includes(expected));
    return { aTokens: countTokens(raw), bTokens: o.deliveredTokens + qs.reduce((a, q) => a + q.deliveredTokens + q.argTokens, 0), aCalls: 1, bCalls: 1 + qs.length, engine: o.engine, correct, expected, got: ans };
  });
}

// ---------- 3. A large dataset (real Coinbase Bazaar catalog, 36,900 services) ----------
if (has("json/bazaar.json")) {
  const raw = rd("json/bazaar.json"); const rows = JSON.parse(raw).satirlar;
  const aTok = countTokens(raw);
  const qs = [
    ["Services with 10 or more paying wallets in 30 days", (r) => r.filter((x) => (x.p30 || 0) >= 10).length, { op: "table", where: [{ field: "p30", op: ">=", value: 10 }], aggs: [{ fn: "count" }] }, (q) => q.rows[0].count],
    ["Total 30-day calls of services priced at most $0.01", (r) => r.filter((x) => x.usd != null && x.usd <= 0.01).reduce((a, x) => a + (x.c30 || 0), 0), { op: "table", where: [{ field: "usd", op: "<=", value: 0.01 }], aggs: [{ fn: "sum", field: "c30" }] }, (q) => q.rows[0].sum_c30],
    ["Which host has the most services listed?", (r) => { const m = {}; for (const x of r) m[x.host] = (m[x.host] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; }, { op: "table", groupBy: ["host"], aggs: [{ fn: "count" }], sort: [{ field: "count", dir: "desc" }], limit: 1 }, (q) => q.rows[0].host],
    ["Number of distinct seller wallets (payTo)", (r) => new Set(r.map((x) => x.payTo)).size, { op: "table", aggs: [{ fn: "countDistinct", field: "payTo" }] }, (q) => q.rows[0].countDistinct_payTo],
  ];
  let first = null;
  for (const [task, truth, op, read] of qs) await scenario("large dataset", "bazaar 36,900 rows", task, async (ss) => {
    const o = first && first.ss === ss ? first : await bObserve(ss, { tool: "bazaar_list", output: raw });
    const q = await bQuery(ss, o.handle, op);
    const got = read(JSON.parse(q.content)), expected = truth(rows);
    return { aTokens: aTok, bTokens: o.deliveredTokens + q.deliveredTokens + q.argTokens, aCalls: 1, bCalls: 2, engine: o.engine, correct: got === expected, expected, got, aFitsIn200k: aTok <= 200000 };
  });
  // CSV variant (first 5,000 rows)
  const head = ["host", "path", "usd", "net", "c30", "p30"];
  const csv = [head.join(","), ...rows.slice(0, 5000).map((x) => head.map((h) => { const v = x[h] ?? ""; return /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v; }).join(","))].join("\n");
  for (const [task, truth, op, read] of qs.slice(0, 2)) await scenario("CSV", "bazaar 5,000 rows as CSV", task, async (ss) => {
    const o = await bObserve(ss, { tool: "export_csv", output: csv });
    const q = await bQuery(ss, o.handle, op);
    const sub = rows.slice(0, 5000).map((x) => ({ ...x, usd: x.usd ?? null }));
    const got = read(JSON.parse(q.content)), expected = truth(sub);
    return { aTokens: countTokens(csv), bTokens: o.deliveredTokens + q.deliveredTokens + q.argTokens, aCalls: 1, bCalls: 2, engine: o.engine, correct: got === expected, expected, got };
  });
}

// ---------- 4. Logs (real GitHub Actions job logs, real npm --loglevel=silly) ----------
if (has("log")) for (const f of fs.readdirSync(path.join(FX, "log")).sort()) {
  const raw = rd(`log/${f}`);
  if (raw.split("\n").length < 50) continue;
  await scenario("log", f, "Did the job fail, and what are the error lines and the final status?", async (ss) => {
    const o = await bObserve(ss, { tool: "get_job_logs", output: raw });
    const lines = raw.split("\n");
    const errLines = [...new Set(lines.filter((l) => /##\[error\]|\berror\b|\bERR!/i.test(l)).map((l) => l.replace(/^\S+Z\s/, "").trim()))].slice(0, 20);
    const lastLine = lines.filter((l) => l.trim()).at(-1).replace(/^\S+Z\s/, "").trim();
    const missing = errLines.filter((l) => !o.content.includes(l.slice(0, 60)));
    return { aTokens: countTokens(raw), bTokens: o.deliveredTokens, aCalls: 1, bCalls: 1, engine: o.engine, correct: missing.length === 0 && o.content.includes(lastLine.slice(0, 60)), errorLinesKept: `${errLines.length - missing.length}/${errLines.length}` };
  });
}

// ---------- 5. Repeated reads of real files across real commits (coding agent pattern) ----------
const REPO = path.resolve(DIR, "../..");
const git = (...a) => execFileSync("git", ["-C", REPO, ...a], { encoding: "utf8", maxBuffer: 64 << 20 });
for (const file of process.env.SKIP_CODE ? [] : ["x402-notary/src/app.js", "x402-notary/src/huni.js", "scripts/canli-kontrol.mjs", "x402-notary/src/txcheck.js"]) {
  let shas; try { shas = git("log", "--format=%H", "-n", "4", "origin/main", "--", file).trim().split("\n").filter(Boolean).reverse(); } catch { continue; }
  if (shas.length < 2) continue;
  // Agent pattern: read v1, read v1 again, (edit lands) read v2, read v2 again, … — 2 reads per version
  const versions = shas.map((h) => git("show", `${h}:${file}`));
  await scenario("code re-read", file, `Read the file ${versions.length * 2} times across ${versions.length} versions (an agent re-opening it while working)`, async (ss) => {
    let a = 0, b = 0, ok = true; const engines = [];
    for (let i = 0; i < versions.length; i++) for (let rep = 0; rep < 2; rep++) {
      const o = await bObserve(ss, { tool: "read_file", resourceKey: "fs:" + file, output: versions[i] });
      a += countTokens(versions[i]); b += o.deliveredTokens; engines.push(o.engine);
      if (o.engine === "reread-diff") {
        // every added line of the real git diff must appear in what B delivered
        const added = versions[i].split("\n").filter((l) => l.trim() && !versions[i - 1].split("\n").includes(l));
        if (added.some((l) => !o.content.includes(l.slice(0, 80)))) ok = false;
      }
      if (o.engine === "file" && o.content !== versions[i]) ok = false;
    }
    return { aTokens: a, bTokens: b, aCalls: versions.length * 2, bCalls: versions.length * 2, engine: [...new Set(engines)].join("+"), correct: ok };
  });
}

// ---------- 6. Tool catalogs of real MCP servers (full list vs Süzgeç lazy mode) ----------
const SRV = process.env.MCP_SERVERS_DIR;
if (SRV) {
  const bin = (n) => path.join(SRV, "node_modules", ".bin", n);
  const catalogs = {
    filesystem: { command: bin("mcp-server-filesystem"), args: [REPO] },
    github: { command: bin("mcp-server-github"), args: [], env: { GITHUB_PERSONAL_ACCESS_TOKEN: "bench-not-a-real-token" } },
    everything: { command: bin("mcp-server-everything"), args: [] },
    playwright: { command: bin("playwright-mcp"), args: ["--headless"] },
    agichainai: { command: bin("agichainai-mcp"), args: [] },
  };
  const listVia = async (servers, mode) => {
    const inp = new PassThrough(), out = new PassThrough();
    const p = await startProxy({ suzgec: s, tenant: "bench", servers, mode, input: inp, output: out });
    let id = 0; const w = new Map(); lineReader(out, (m) => { const f = w.get(m.id); if (f) { w.delete(m.id); f(m); } });
    const rpc = (method, params) => new Promise((r, j) => { const i = ++id; const t = setTimeout(() => j(new Error(method + " timed out")), 60000); w.set(i, (m) => { clearTimeout(t); r(m); }); inp.write(JSON.stringify({ jsonrpc: "2.0", id: i, method, params }) + "\n"); });
    const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "bench", version: "1" } });
    if (init.error) throw new Error(init.error.message);
    const l = await rpc("tools/list", {});
    return { p, rpc, count: p._tools().length, stats: p.stats };
  };
  for (const [name, cfg] of Object.entries(catalogs)) await scenario("MCP tool catalog", name, "Load the tool list into the model's context", async () => {
    const { p, count, stats } = await listVia({ [name]: cfg }, "lazy");
    p.close();
    return { aTokens: stats.listedTokensFull, bTokens: stats.listedTokensServed, aCalls: 0, bCalls: 1, engine: `lazy (${count} tools)`, correct: count > 0 };
  });
  // all five at once + tool search accuracy
  await scenario("MCP tool catalog", "all 5 servers together", "Load all tools, then find the right tool for 8 needs", async () => {
    const { p, rpc, count, stats } = await listVia(catalogs, "lazy");
    const needs = [["read the contents of a text file", /read_text_file|read_file/], ["create a new issue in a github repository", /create_issue/], ["take a screenshot of the web page", /screenshot/], ["list the directory entries", /list_directory/], ["search github code", /search_code/], ["click an element on the page", /browser_click/], ["check a token before buying honeypot", /token/i], ["get a pull request's files", /pull_request_files|get_pull_request_files/]];
    let hits = 0, searchTok = 0;
    for (const [q, re] of needs) {
      const r = await rpc("tools/call", { name: "suzgec_search_tools", arguments: { query: q, limit: 3 } });
      const txt = r.result.content[0].text; searchTok += countTokens(txt) + countTokens(q);
      try { if (JSON.parse(txt).some((t) => re.test(t.name))) hits++; } catch {}
    }
    p.close();
    return { aTokens: stats.listedTokensFull, bTokens: stats.listedTokensServed + searchTok, aCalls: 0, bCalls: 1 + needs.length, engine: `lazy (${count} tools), search top-3 hit ${hits}/${needs.length}`, correct: hits === needs.length, searchHits: `${hits}/${needs.length}` };
  });
}

// ---------- cost model ----------
// A tool output of T tokens that enters the context is paid once when written to the provider cache and then read
// on every remaining turn: cost ≈ T × p × (W + R × k). Multipliers W=1.25 (5-min write) and R=0.1 (cache read) are
// Anthropic's documented prices; p = $3 per million input tokens is an ASSUMED list price for a mid-tier model.
const P = 3 / 1e6, W = 1.25, R = 0.1;
const cost = (t, k) => t * P * (W + R * k);
for (const r of results) if (!r.error) {
  r.savedPct = r.aTokens ? +((1 - r.bTokens / r.aTokens) * 100).toFixed(1) : 0;
  r.costA_k10 = +cost(r.aTokens, 10).toFixed(5); r.costB_k10 = +cost(r.bTokens, 10).toFixed(5);
  if (r.aFitsIn200k === undefined) r.aFitsIn200k = r.aTokens <= 200000;
}
const ok = results.filter((r) => !r.error);
const sum = (k) => ok.reduce((a, r) => a + (r[k] || 0), 0);
const byGroup = {};
for (const r of ok) { const g = (byGroup[r.group] ||= { n: 0, aTokens: 0, bTokens: 0, correct: 0, checked: 0 }); g.n++; g.aTokens += r.aTokens; g.bTokens += r.bTokens; if (r.correct !== null && r.correct !== undefined) { g.checked++; if (r.correct) g.correct++; } }
for (const g of Object.values(byGroup)) g.savedPct = +((1 - g.bTokens / g.aTokens) * 100).toFixed(1);
const fitting = ok.filter((r) => r.aFitsIn200k);
const summary = {
  at: new Date().toISOString(), tokenizer: "o200k_base", scenarios: results.length, errors: results.length - ok.length,
  correctB: `${ok.filter((r) => r.correct === true).length}/${ok.filter((r) => r.correct === true || r.correct === false).length}`,
  totalA: sum("aTokens"), totalB: sum("bTokens"), savedPctAll: +((1 - sum("bTokens") / sum("aTokens")) * 100).toFixed(1),
  savedPctExcludingDatasetsThatDoNotFit: +((1 - fitting.reduce((a, r) => a + r.bTokens, 0) / fitting.reduce((a, r) => a + r.aTokens, 0)) * 100).toFixed(1),
  medianSavedPct: [...ok.map((r) => r.savedPct)].sort((a, b) => a - b)[Math.floor(ok.length / 2)],
  worstSavedPct: Math.min(...ok.map((r) => r.savedPct)), bestSavedPct: Math.max(...ok.map((r) => r.savedPct)),
  callsA: sum("aCalls"), callsB: sum("bCalls"), engineMsMedian: [...ok.map((r) => r.engineMs)].sort((a, b) => a - b)[Math.floor(ok.length / 2)],
  costModel: "T × $3/M × (1.25 + 0.1 × k), k = 10 remaining turns", costA_k10: +sum("costA_k10").toFixed(4), costB_k10: +sum("costB_k10").toFixed(4),
  byGroup,
};
fs.mkdirSync(path.join(DIR, "results"), { recursive: true });
fs.writeFileSync(path.join(DIR, "results", process.env.BENCH_OUT || "latest.json"), JSON.stringify({ summary, results }, null, 1));
console.log(JSON.stringify(summary, null, 1));
