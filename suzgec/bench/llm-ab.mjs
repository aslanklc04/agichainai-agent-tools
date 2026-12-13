// Answer-quality A/B with a REAL model. Any OpenAI-compatible chat endpoint with tool calling:
//   LLM_BASE_URL (default https://models.github.ai/inference = GitHub Models; in Actions the built-in GITHUB_TOKEN
//   works with `permissions: models: read`, no API key), LLM_API_KEY, LLM_MODELS (comma list), MAX_IN (input limit).
// Questions and ground truth: bench/llm-pack.json.gz (built by bench/llm-pack.mjs from real data).
// Arms, same model, same question, same instructions:
//   A      raw tool output in the prompt (only when it fits the model's input limit)
//   A-cut  raw output cut to the input limit (what an agent gets when the output does not fit)
//   B      Süzgeç output; the model may call suzgec_query (up to 3 times) to fetch exact data from the handle
// Graded automatically against the ground truth. Tokens are the provider-reported prompt+completion tokens.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { createSuzgec } from "../src/core/pipeline.js";
import { MemoryStore } from "../src/core/store.js";
import { o200kCount } from "../src/core/tokens.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.LLM_BASE_URL || "https://models.github.ai/inference";
const KEY = process.env.LLM_API_KEY;
const MODELS = (process.env.LLM_MODELS || "openai/gpt-4.1-mini").split(",").filter(Boolean);
const MAX_IN = Number(process.env.MAX_IN || 7000); // GitHub Models free tier: 8,000 input tokens per request
const GAP_MS = Number(process.env.GAP_MS || 4500); // stay under 15 requests/minute
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
if (!KEY) { console.error("Set LLM_API_KEY (in Actions: the GITHUB_TOKEN). Nothing was run."); process.exit(2); }

const pack = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, "llm-pack.json.gz"))));
const items = pack.items.filter((x) => !ONLY || ONLY.includes(x.id));
const SYS = "You answer questions about a tool output. Be concise. End with a final line 'ANSWER: <answer>'.";
const SYS_B = SYS + " The tool output was compressed by Süzgeç. If the answer is not visible, or you would have to count or add up records, call suzgec_query with the handle shown in the output (do not guess counts).";
const TOOLS = [{ type: "function", function: { name: "suzgec_query", description: 'Query the full original output kept behind a Süzgeç handle. op examples: {"op":"table","where":[{"field":"status","op":"=","value":"open"}],"aggs":[{"fn":"count"}]} (fields may be dotted paths like commit.message; where ops: = != > >= < <= contains startsWith; groupBy, aggs count/sum/avg/min/max/countDistinct, sort, limit), {"op":"grep","pattern":"text"}, {"op":"section","heading":"..."}, {"op":"slice","from":1,"to":80}, {"op":"get","path":"a.b"}.', parameters: { type: "object", properties: { handle: { type: "string" }, op: { type: "object" } }, required: ["handle", "op"] } } }];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function chat(model, messages, tools) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = last + GAP_MS - Date.now(); if (wait > 0) await sleep(wait);
    last = Date.now();
    // GitHub Models redirects; a plain fetch would turn the POST into a GET, so follow redirects by hand.
    let url = `${BASE}/chat/completions`, r;
    for (let hop = 0; hop < 4; hop++) {
      r = await fetch(url, { method: "POST", redirect: "manual", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json", accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" }, body: JSON.stringify({ model, messages, max_tokens: 400, temperature: 0, ...(tools ? { tools } : {}) }) });
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { url = new URL(r.headers.get("location"), url).href; console.error("redirect →", url); continue; }
      break;
    }
    const text = await r.text(); let j; try { j = JSON.parse(text); } catch { j = { raw: text }; }
    if (r.status === 429) { const ra = Number(r.headers.get("retry-after")) || 30; console.error(`429, waiting ${ra}s`); if (ra > 600) throw new Error("daily rate limit: " + text.slice(0, 200)); await sleep(ra * 1000); continue; }
    if (!r.ok) throw new Error(`${r.status} ${text.slice(0, 300)}`);
    if (!j.choices) throw new Error(`no choices (HTTP ${r.status}, ${r.headers.get("content-type")}): ${text.slice(0, 300)}`);
    return j;
  }
  throw new Error("rate limited");
}
const cut = (s, max) => { if (o200kCount(s) <= max) return s; let lo = 0, hi = s.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (o200kCount(s.slice(0, m)) <= max) lo = m; else hi = m - 1; } return s.slice(0, lo); };
const final = (t) => (t.match(/ANSWER:\s*([\s\S]*)$/i)?.[1] || t).trim();
function grade(x, text) {
  const a = final(text).toLowerCase();
  if (x.grade === "number") { const nums = (a.replace(/(\d),(\d)/g, "$1$2").match(/-?\d+(\.\d+)?/g) || []).map(Number); return nums.includes(Number(x.expected[0])); }
  if (x.grade === "all") return x.expected.every((e) => a.includes(e.toLowerCase()));
  const e = x.expected[0].toLowerCase();
  return a.includes(e) || a.replace(/,/g, "").includes(e.replace(/,/g, ""));
}
const usageAdd = (u, v) => ({ prompt: u.prompt + (v?.prompt_tokens || 0), completion: u.completion + (v?.completion_tokens || 0) });

async function armA(model, x, content, label) {
  const j = await chat(model, [{ role: "system", content: SYS }, { role: "user", content: `Tool output:\n${content}\n\nQuestion: ${x.question}` }]);
  const text = j.choices?.[0]?.message?.content || "";
  const u = usageAdd({ prompt: 0, completion: 0 }, j.usage);
  return { arm: label, correct: grade(x, text), answer: final(text).slice(0, 160), calls: 1, ...u };
}
async function armB(model, x, s, session) {
  const o = await s.observe({ tenant: "llm", session, tool: x.group === "web page" ? "fetch" : "tool", output: x.raw });
  const msgs = [{ role: "system", content: SYS_B }, { role: "user", content: `Tool output:\n${o.content}\n\nQuestion: ${x.question}` }];
  let u = { prompt: 0, completion: 0 }, calls = 0, queries = [];
  for (let turn = 0; turn < 4; turn++) {
    const j = await chat(model, msgs, turn < 3 ? TOOLS : undefined); calls++;
    u = usageAdd(u, j.usage);
    const m = j.choices?.[0]?.message || {};
    if (!m.tool_calls?.length) { const text = m.content || ""; return { arm: "B", correct: grade(x, text), answer: final(text).slice(0, 160), calls, ...u, engine: o.engine, queries }; }
    msgs.push({ role: "assistant", content: m.content || "", tool_calls: m.tool_calls });
    for (const tc of m.tool_calls) {
      let res; try { const a = JSON.parse(tc.function.arguments || "{}"); queries.push(a.op?.op); res = (await s.query({ tenant: "llm", session, handle: a.handle, op: { ...(a.op || {}), maxTokens: Math.min(a.op?.maxTokens ?? 3000, 3000) } })).content; }
      catch (e) { res = "error: " + (e.message || e); }
      msgs.push({ role: "tool", tool_call_id: tc.id, content: res });
    }
  }
  return { arm: "B", correct: false, answer: "(no final answer after 3 queries)", calls, ...u, engine: o.engine, queries };
}

const rows = [];
for (const model of MODELS) {
  const s = createSuzgec({ store: new MemoryStore() });
  for (const x of items) {
    const rawTok = o200kCount(x.raw);
    const row = { model, id: x.id, group: x.group, rawTokens: rawTok, expected: x.expected.join(" & ") };
    try {
      row.A = rawTok + 300 <= MAX_IN ? await armA(model, x, x.raw, "A") : await armA(model, x, cut(x.raw, MAX_IN - 300), "A-cut");
    } catch (e) { row.A = { error: String(e.message || e).slice(0, 200) }; }
    try { row.B = await armB(model, x, s, model + "|" + x.id); } catch (e) { row.B = { error: String(e.message || e).slice(0, 200) }; }
    rows.push(row);
    console.log(JSON.stringify(row));
  }
}

const sum = (arr, k) => arr.reduce((a, r) => a + (r?.[k] || 0), 0);
const summary = {};
for (const model of MODELS) {
  const r = rows.filter((x) => x.model === model);
  const fit = r.filter((x) => x.A?.arm === "A"), nofit = r.filter((x) => x.A?.arm === "A-cut");
  const part = (set) => ({ n: set.length, aCorrect: set.filter((x) => x.A?.correct).length, bCorrect: set.filter((x) => x.B?.correct).length, aTokens: sum(set.map((x) => x.A), "prompt") + sum(set.map((x) => x.A), "completion"), bTokens: sum(set.map((x) => x.B), "prompt") + sum(set.map((x) => x.B), "completion"), bCalls: sum(set.map((x) => x.B), "calls"), errors: set.filter((x) => x.A?.error || x.B?.error).length });
  summary[model] = { rawFitsModel: part(fit), rawDidNotFit_A_isCut: part(nofit) };
}
const out = { at: new Date().toISOString(), base: BASE, maxInputTokens: MAX_IN, summary, rows };
fs.mkdirSync(path.join(DIR, "results"), { recursive: true });
fs.writeFileSync(path.join(DIR, "results", "llm-ab.json"), JSON.stringify(out, null, 1));
console.log("SUMMARY " + JSON.stringify(summary));
