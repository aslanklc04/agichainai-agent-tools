// Süzgeç core: observe() runs before a tool output enters the model's context; query() answers follow-up questions
// against a stored handle. Nothing is ever lost: whenever content is cut, the full original stays behind a
// tenant-bound handle that the agent can query (grep, slice, JSON path, exact table queries) or fetch in full.
import { countTokens } from "./count.js";
import { contentHash, newHandleId, assertTenant } from "./store-core.js";
import { Ledger } from "./ledger.js";
import { htmlToText, looksLikeHtml } from "../engines/html.js";
import { parseCsv, looksLikeCsv, runQuery, describeRows } from "../engines/table.js";
import { distillLog, looksLikeLog } from "../engines/log.js";
import { lineDiff } from "../engines/diff.js";

export const DEFAULTS = { budget: 1500, fileReadBudget: 50000, handleTtlSec: 24 * 3600, readTtlSec: 12 * 3600, minTokensToProcess: 300 };

// MCP tool results arrive as { content:[{type:'text', text}], structuredContent? }. Flatten to one string.
export function flatten(output) {
  if (output == null) return "";
  if (typeof output === "string") return output;
  if (Array.isArray(output?.content)) return output.content.map((c) => (c.type === "text" ? c.text : c.type === "resource" ? c.resource?.text ?? "" : `[${c.type}]`)).join("\n");
  return JSON.stringify(output, null, 2);
}

const tryJson = (s) => { const t = s.trim(); if (!/^[[{]/.test(t)) return undefined; try { return JSON.parse(t); } catch { return undefined; } };

// Find the record set inside a JSON value: the value itself if it is an array of objects, else the largest such
// array one or two levels down (e.g. {items:[…]}, {data:{rows:[…]}}).
function findRows(v) {
  const isRows = (a) => Array.isArray(a) && a.length >= 3 && a.filter((x) => x && typeof x === "object" && !Array.isArray(x)).length >= a.length * 0.9;
  if (isRows(v)) return { path: "", rows: v };
  let best = null;
  const visit = (o, p, d) => {
    if (!o || typeof o !== "object" || d > 2) return;
    for (const [k, x] of Object.entries(o)) {
      if (isRows(x) && (!best || x.length > best.rows.length)) best = { path: p ? `${p}.${k}` : k, rows: x };
      else if (x && typeof x === "object" && !Array.isArray(x)) visit(x, p ? `${p}.${k}` : k, d + 1);
    }
  };
  visit(v, "", 0);
  return best;
}

// Shrink a JSON value without changing its meaning: drop null/empty fields, cut long strings, show long arrays as
// first items + count. Returns a compact JSON string.
export function pruneJson(v, { maxString = 300, maxArray = 5, depth = 6 } = {}) {
  const walk = (x, d) => {
    if (x == null || x === "") return undefined;
    if (typeof x === "string") return x.length > maxString ? x.slice(0, maxString) + `…(+${x.length - maxString} chars)` : x;
    if (typeof x !== "object") return x;
    if (d >= depth) return Array.isArray(x) ? `[${x.length} items]` : `{${Object.keys(x).length} keys}`;
    if (Array.isArray(x)) {
      const out = x.slice(0, maxArray).map((y) => walk(y, d + 1)).filter((y) => y !== undefined);
      if (x.length > maxArray) out.push(`…(+${x.length - maxArray} more items)`);
      return out.length ? out : undefined;
    }
    const o = {};
    for (const [k, y] of Object.entries(x)) { const w = walk(y, d + 1); if (w !== undefined && !(typeof w === "object" && !Array.isArray(w) && !Object.keys(w).length)) o[k] = w; }
    return o;
  };
  return JSON.stringify(walk(v, 0) ?? null);
}

// Logs and plain text: the end matters (final status, last error), so cut the middle, not the tail.
function fitBudgetMiddle(text, budget) {
  if (countTokens(text) <= budget) return { text, cut: false };
  const headB = Math.floor(budget * 0.35), tailB = budget - headB - 30;
  const head = fitBudget(text, headB).text;
  let lo = 0, hi = text.length; // smallest suffix start whose tokens fit tailB
  while (lo < hi) { const mid = (lo + hi) >> 1; if (countTokens(text.slice(mid)) <= tailB) hi = mid; else lo = mid + 1; }
  const nl = text.indexOf("\n", lo);
  const tail = text.slice(nl >= 0 && nl - lo < 400 ? nl + 1 : lo);
  return { text: `${head}\n[suzgec] … middle cut …\n${tail}`, cut: true };
}

function fitBudget(text, budget) {
  if (countTokens(text) <= budget) return { text, cut: false };
  // binary search on characters to land just under the budget
  let lo = 0, hi = text.length;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (countTokens(text.slice(0, mid)) <= budget) lo = mid; else hi = mid - 1; }
  const cutAt = text.lastIndexOf("\n", lo) > lo * 0.7 ? text.lastIndexOf("\n", lo) : lo;
  return { text: text.slice(0, cutAt), cut: true };
}

// Pick the paragraphs most relevant to a focus query (term overlap, BM25-like weighting), in original order.
function focusSelect(text, focus, budget) {
  const stem = (w) => (w.length > 5 && /(ing|ed)$/.test(w) ? w.replace(/(ing|ed)$/, "") : w.length > 4 && /es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /s$/.test(w) ? w.slice(0, -1) : w);
  const STOP = new Set(["the", "and", "for", "how", "what", "which", "with", "about", "from", "that", "this", "much", "many", "does", "are", "was", "per"]);
  const terms = [...new Set((String(focus).toLowerCase().match(/[\u3040-\u9fff]{2,}|[\p{L}\p{N}]{3,}|\p{L}\p{N}|\p{N}\p{L}/gu) || []).filter((w) => !STOP.has(w)).map(stem))];
  if (!terms.length) return null;
  // blocks = single lines, with a heading kept together with the line after it
  const blocks = [];
  for (const l of text.split("\n")) { if (!l.trim()) continue; const prev = blocks.at(-1); if (prev !== undefined && /^#{1,6} /.test(prev) && !prev.includes("\n")) blocks[blocks.length - 1] = prev + "\n" + l; else blocks.push(l); }
  // A long paragraph is judged sentence by sentence (31 Dec 2026): one-line prose used to count as a single block, so the
  // focus was silently ignored. Repeated sentences are kept once.
  const parca = [], gorulen = new Set();
  for (const b of blocks) for (const p of countTokens(b) <= Math.min(80, budget / 3) || /^#{1,6} /.test(b) ? [b] : b.match(/[^.!?\u3002\uFF01\uFF1F]+(?:[.!?\u3002\uFF01\uFF1F]+(?=\s|$|[\u3040-\u9fff])|[.!?](?=\S)|$)[^\S\n]*/gu)?.reduce((L, x) => { const o = L.at(-1); if (o !== undefined && !/[.!?\u3002\uFF01\uFF1F]\s+$|[\u3002\uFF01\uFF1F]$/.test(o)) L[L.length - 1] = o + x; else L.push(x); return L; }, []) ?? [b]) { const k = p.trim(); if (!k || gorulen.has(k)) continue; gorulen.add(k); parca.push(k); }
  blocks.length = 0; blocks.push(...parca);
  const df = new Map(terms.map((t) => [t, blocks.filter((b) => b.toLowerCase().includes(t)).length]));
  const scored = blocks.map((b, i) => {
    const l = b.toLowerCase();
    const s = terms.reduce((acc, t) => { const tf = l.split(t).length - 1; return acc + (tf ? (1 + Math.log(tf)) * Math.log(1 + blocks.length / (1 + df.get(t))) : 0); }, 0);
    const cover = terms.filter((t) => l.includes(t)).length;
    return { i, b, s, cover };
  }).filter((x) => x.s > 0).sort((a, b) => b.cover - a.cover || b.s - a.s);
  const pick = []; let used = 0;
  for (const x of scored) { const n = countTokens(x.b); if (used + n > budget) continue; pick.push(x); used += n; }
  return pick.length ? pick.sort((a, b) => a.i - b.i).map((x) => x.b).join("\n") : null;
}

// Room for our own notes, so that the delivered text stays inside the budget that was asked for.
const pay = (b) => Math.min(100, Math.floor(b * 0.45));

export function createSuzgec({ store, defaults = {} } = {}) {
  const cfg = { ...DEFAULTS, ...defaults };
  const ledger = new Ledger(store);

  async function saveHandle(tenant, h) {
    const id = newHandleId();
    await store.put(tenant, "handles", id, { ...h, createdAt: new Date().toISOString() }, cfg.handleTtlSec);
    return id;
  }

  async function observe({ tenant, session = "_", tool = "", resourceKey, output, focus, budget }) {
    assertTenant(tenant);
    const t0 = performance.now();
    const raw = flatten(output);
    const rawTokens = countTokens(raw);
    const B = Math.max(100, Math.min(budget ?? cfg.budget, 20000));
    let content, engine = "passthrough", handle = null, reread = false, notes = [];

    // 1) Repeated read of the same resource in the same session
    if (resourceKey) {
      const rk = `${session}|${resourceKey}`;
      const prev = await store.get(tenant, "reads", rk);
      const hash = contentHash(raw);
      const callNo = (prev?.calls || 0) + 1;
      if (prev && prev.hash === hash) {
        engine = "reread-unchanged"; reread = true;
        content = `[suzgec] ${resourceKey} is unchanged since your read #${prev.firstCall} (sha256 ${hash.slice(0, 12)}, ${prev.tokens} tokens). Use the copy already in your context. If it is no longer there: query handle ${prev.handle} with {"op":"full"}.`;
        await store.put(tenant, "reads", rk, { ...prev, calls: callNo }, cfg.readTtlSec);
        handle = prev.handle;
      } else if (prev && prev.text != null) {
        const d = raw.length < 2_000_000 ? lineDiff(prev.text, raw) : null;
        const fullH = await saveHandle(tenant, { kind: "text", text: raw, source: resourceKey });
        if (d && countTokens(d.text) < rawTokens * 0.5) {
          engine = "reread-diff"; reread = true; handle = fullH;
          content = `[suzgec] ${resourceKey} changed since your read #${prev.firstCall}: ${d.changes} changed lines (+ new / - removed, 2 lines of context). Full new version: handle ${fullH}.\n${d.text}`;
        }
        await store.put(tenant, "reads", rk, { hash, text: raw, tokens: rawTokens, firstCall: callNo, calls: callNo, handle: fullH }, cfg.readTtlSec);
      } else {
        // first read: remember it (handle created lazily below if content is cut; else a small one for recovery)
        const h = await saveHandle(tenant, { kind: "text", text: raw, source: resourceKey });
        await store.put(tenant, "reads", rk, { hash, text: raw, tokens: rawTokens, firstCall: callNo, calls: callNo, handle: h }, cfg.readTtlSec);
        handle = h;
      }
    }

    // 2) Shape-specific engines (only when not already answered by the reread logic)
    if (content === undefined) {
      if (rawTokens < cfg.minTokensToProcess) { content = raw; engine = "passthrough"; }
      else {
        const j = tryJson(raw);
        if (j !== undefined) {
          const rs = findRows(j);
          if (rs && rs.rows.length > 5) {
            engine = "json-table";
            handle = await saveHandle(tenant, { kind: "table", rows: rs.rows, source: tool, json: raw.length < 5_000_000 ? raw : undefined });
            const preview = rs.rows.slice(0, 3).map((r) => pruneJson(r, { maxString: 80, maxArray: 3, depth: 3 })).join("\n");
            const ctx = rs.path ? pruneJson(Object.fromEntries(Object.entries(j).filter(([k]) => k !== rs.path.split(".")[0])), { maxString: 120, maxArray: 3, depth: 3 }) : null;
            content = [`[suzgec] ${rs.rows.length} records at ${rs.path || "(root)"} kept in handle ${handle}. Do not guess counts or sums: query the handle (op "table": where / select / groupBy+aggs / sort / limit).`,
              `Fields: ${describeRows(rs.rows).join("; ")}`, ctx && ctx !== "{}" ? `Other fields: ${ctx}` : null, `First 3 records:\n${preview}`].filter(Boolean).join("\n");
          } else {
            engine = "json-prune";
            content = pruneJson(j);
          }
        } else if (looksLikeHtml(raw)) {
          engine = "html";
          content = htmlToText(raw, { baseUrl: /^https?:/.test(resourceKey || "") ? resourceKey : undefined });
        } else if (looksLikeCsv(raw)) {
          const rows = parseCsv(raw);
          engine = "csv-table";
          handle = await saveHandle(tenant, { kind: "table", rows, source: tool });
          content = [`[suzgec] CSV with ${rows.length} rows kept in handle ${handle}. Query it (op "table") instead of reading it.`, `Fields: ${describeRows(rows).join("; ")}`, `First 3 rows:\n${rows.slice(0, 3).map((r) => JSON.stringify(r)).join("\n")}`].join("\n");
        } else if (looksLikeLog(raw)) {
          engine = "log";
          const d = distillLog(raw, { budgetTokens: B - 60 });
          content = `[suzgec] log: ${d.lines} lines, ${d.uniqueShapes} distinct line shapes, ${d.signalLines} error/warning lines. Repeats collapsed as [×n].\n${d.text}`;
        } else { engine = resourceKey ? "file" : "text"; content = raw; }

        if (focus && engine !== "json-table" && engine !== "csv-table") {
          const f = focusSelect(content, focus, B - pay(B));
          if (!f && rawTokens > B) notes.push(`no passage mentions "${String(focus).slice(0, 60)}"`);
          if (f) { notes.push(`focused on "${String(focus).slice(0, 60)}"`); content = `[suzgec] passages most relevant to "${String(focus).slice(0, 60)}":\n${f}`; engine += "+focus"; }
        }
        // A first read of a file is delivered whole (lossless) up to fileReadBudget: coding agents need the exact text,
        // and the saving on files comes from repeated reads (note / diff), not from cutting the first one.
        const fit = engine === "file" ? fitBudget(content, Math.max(B, cfg.fileReadBudget)) : engine.startsWith("log") || engine.startsWith("text") ? fitBudgetMiddle(content, countTokens(content) <= B ? B : B - pay(B)) : fitBudget(content, countTokens(content) <= B ? B : B - pay(B));
        if (fit.cut || (engine !== "passthrough" && engine !== "file" && !handle)) {
          handle ||= await saveHandle(tenant, { kind: "text", text: engine.startsWith("html") ? content : raw, raw: engine.startsWith("html") ? raw : undefined, source: resourceKey || tool });
        }
        if (fit.cut) content = fit.text + `\n[suzgec] cut at ${engine === "file" ? Math.max(B, cfg.fileReadBudget) : B} tokens of ${countTokens(content)}. Rest in handle ${handle}: op "grep" {pattern}, "slice" {from,to}, "section" {heading} or "full".`;
      }
    }

    // Safety valve: never deliver more than the raw output.
    if (countTokens(content) > rawTokens) { content = raw; engine = "passthrough"; }
    const deliveredTokens = countTokens(content);
    const ms = performance.now() - t0;
    await ledger.record(tenant, session, { kind: "observe", engine, rawTokens, deliveredTokens, reread });
    return { content, handle, engine, rawTokens, deliveredTokens, ms: +ms.toFixed(2), notes };
  }

  async function query({ tenant, session = "_", handle, op = {} }) {
    assertTenant(tenant);
    if (!/^h_[A-Za-z0-9_-]{20,}$/.test(String(handle))) throw Object.assign(new Error("invalid handle"), { status: 400 });
    const h = await store.get(tenant, "handles", handle);
    if (!h) throw Object.assign(new Error("handle not found or expired"), { status: 404 }); // also what another tenant sees
    let result;
    const text = h.kind === "table" ? h.json ?? h.rows.map((r) => JSON.stringify(r)).join("\n") : h.text;
    switch (op.op) {
      case "table": {
        const rows = h.kind === "table" ? h.rows : tryJson(h.text) !== undefined ? findRows(tryJson(h.text))?.rows : looksLikeCsv(h.text) ? parseCsv(h.text) : null;
        if (!rows) throw Object.assign(new Error("this handle holds no table"), { status: 400 });
        result = JSON.stringify(runQuery(rows, op));
        break;
      }
      case "grep": {
        const max = Math.min(op.max ?? 30, 200), ctx = Math.min(op.context ?? 1, 5);
        let re; try { re = op.regex ? new RegExp(op.pattern, "i") : null; } catch { throw Object.assign(new Error("bad regex"), { status: 400 }); }
        const lines = text.split("\n"); const hits = [];
        for (let i = 0; i < lines.length && hits.length < max; i++) {
          if (re ? re.test(lines[i]) : lines[i].toLowerCase().includes(String(op.pattern || "").toLowerCase())) hits.push(lines.slice(Math.max(0, i - ctx), i + ctx + 1).map((l, k) => `${i - Math.min(i, ctx) + k + 1}: ${l}`).join("\n"));
        }
        result = hits.length ? hits.join("\n---\n") : "no match";
        break;
      }
      case "slice": { const lines = text.split("\n"); const a = Math.max(1, op.from ?? 1), b = Math.min(lines.length, op.to ?? a + 50); result = lines.slice(a - 1, b).map((l, k) => `${a + k}: ${l}`).join("\n"); break; }
      case "section": {
        const lines = text.split("\n"); const i = lines.findIndex((l) => /^#{1,6} /.test(l) && l.toLowerCase().includes(String(op.heading || "").toLowerCase()));
        if (i < 0) { result = "no such section"; break; }
        const lvl = lines[i].match(/^#+/)[0].length; let j = i + 1;
        while (j < lines.length && !(lines[j].match(/^(#+) /) && lines[j].match(/^#+/)[0].length <= lvl)) j++;
        result = lines.slice(i, j).join("\n"); break;
      }
      case "get": {
        const root = h.kind === "table" ? (h.json ? JSON.parse(h.json) : h.rows) : tryJson(h.text);
        if (root === undefined) throw Object.assign(new Error("this handle holds no JSON"), { status: 400 });
        const v = String(op.path || "").split(".").filter(Boolean).reduce((o, k) => (o == null ? undefined : o[/^\d+$/.test(k) ? +k : k]), root);
        result = v === undefined ? "path not found" : pruneJson(v, { maxString: 2000, maxArray: op.maxArray ?? 20 });
        break;
      }
      case "full": result = h.raw && op.raw ? h.raw : text; break;
      default: throw Object.assign(new Error('unknown op; use "table", "grep", "slice", "section", "get" or "full"'), { status: 400 });
    }
    const maxT = Math.min(op.maxTokens ?? 4000, 50000);
    const fit = fitBudget(result, maxT);
    const out = fit.cut ? fit.text + `\n[suzgec] answer cut at ${maxT} tokens; narrow the query or raise maxTokens.` : fit.text;
    const deliveredTokens = countTokens(out);
    await ledger.record(tenant, session, { kind: "query", deliveredTokens });
    return { content: out, deliveredTokens };
  }

  return { observe, query, ledger: (tenant, session) => ledger.get(tenant, session), config: cfg };
}
