// Answer-quality A/B with a real model (NOT run in the MVP: needs a paid API key).
// Any OpenAI-compatible endpoint: LLM_BASE_URL (default https://openrouter.ai/api/v1), LLM_API_KEY, LLM_MODELS (comma list).
// For each question: A = raw tool output in the prompt, B = Süzgeç output (+ the handle query result the agent would
// fetch). Records the provider-reported prompt/completion tokens, latency, and whether the answer contains the expected
// value. Usage: LLM_API_KEY=… LLM_MODELS=openai/gpt-5-mini,anthropic/claude-haiku-4.5 node bench/llm-ab.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSuzgec } from "../src/core/pipeline.js";
import { MemoryStore } from "../src/core/store.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1";
const KEY = process.env.LLM_API_KEY;
const MODELS = (process.env.LLM_MODELS || "").split(",").filter(Boolean);
if (!KEY || !MODELS.length) { console.error("Set LLM_API_KEY and LLM_MODELS. Nothing was run."); process.exit(2); }
const MAX_A_TOKENS = Number(process.env.MAX_A_TOKENS || 120000); // skip A where the raw output would not fit

const FX = path.join(DIR, "fixtures");
const s = createSuzgec({ store: new MemoryStore() });
const commits = JSON.parse(fs.readFileSync(path.join(FX, "json/gh-commits.json"), "utf8"));
const questions = [
  { name: "commits starting with Merge", raw: JSON.stringify(commits), q: "How many of these commits have a message that starts with 'Merge'? Answer with a number only.", expected: String(commits.filter((c) => c.commit.message.startsWith("Merge")).length), op: { op: "table", where: [{ field: "commit.message", op: "startsWith", value: "Merge" }], aggs: [{ fn: "count" }] } },
  { name: "borrow page liquidation LTV", raw: fs.readFileSync(path.join(FX, "html/borrow_index.html"), "utf8"), q: "At what loan-to-value does liquidation happen on this page? Answer briefly.", expected: "86", focus: "liquidation loan to value" },
];

async function ask(model, prompt) {
  const t0 = Date.now();
  const r = await fetch(`${BASE}/chat/completions`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], max_tokens: 200 }) });
  const j = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(j).slice(0, 200));
  return { text: j.choices?.[0]?.message?.content || "", usage: j.usage, ms: Date.now() - t0 };
}

const out = [];
for (const model of MODELS) for (const x of questions) {
  const o = await s.observe({ tenant: "llm", session: model + x.name, output: x.raw, focus: x.focus });
  let bCtx = o.content;
  if (x.op && o.handle) bCtx += "\n\nResult of suzgec_query: " + (await s.query({ tenant: "llm", session: model + x.name, handle: o.handle, op: x.op })).content;
  const row = { model, question: x.name, expected: x.expected };
  if (o.rawTokens <= MAX_A_TOKENS) { const a = await ask(model, `${x.raw}\n\n${x.q}`); row.A = { ...a.usage, ms: a.ms, correct: a.text.includes(x.expected), answer: a.text.slice(0, 120) }; }
  const b = await ask(model, `${bCtx}\n\n${x.q}`);
  row.B = { ...b.usage, ms: b.ms, correct: b.text.includes(x.expected), answer: b.text.slice(0, 120) };
  out.push(row); console.log(JSON.stringify(row));
}
fs.writeFileSync(path.join(DIR, "results", "llm-ab.json"), JSON.stringify(out, null, 1));
