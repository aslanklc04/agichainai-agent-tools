// Süzgeç (hosted, stateless): shrinks a large tool output (web page, JSON, CSV, log, text) before it enters an agent's
// context. Same engine as the open-source suzgec/ package, run per request with an in-memory store: nothing the
// caller sends is stored after the response. Token counts here are a calibrated ESTIMATE (no tokenizer tables in the
// Worker): measured 1.10x–1.54x the o200k count on the benchmark data, never below, so budgets are never exceeded.
import { createSuzgec } from "../../suzgec/src/core/pipeline-core.js";
import { MemoryStore } from "../../suzgec/src/core/store-core.js";
import { countTokens } from "../../suzgec/src/core/count.js";

export const SZ_FIYAT = "$0.01";
export const SZ_GUN = 25; // free calls per day with an AGI pass; each free call is one KV write (free plan: 1,000 writes/day shared)
export const SZ_MAX_KARAKTER = 200_000; // keeps one call well inside the free plan's ~10 ms CPU (measured 4-11 ms up to ~420 KB in workerd)
const OPLAR = ["table", "grep", "slice", "section", "get", "full"];

const kullaniciHatasi = (m) => Object.assign(new Error(m), { kullanici: true });

// Validates the body before any payment is taken; throws { kullanici: true } errors (400, never charged).
export function suzgecGirdi(g) {
  if (!g || typeof g !== "object") throw kullaniciHatasi('send JSON {"content": "…"}');
  let { content, focus, budget, query } = g;
  if (content == null || content === "") throw kullaniciHatasi('"content" is required (string, or any JSON value)');
  if (typeof content !== "string") { try { content = JSON.stringify(content); } catch { throw kullaniciHatasi('"content" must be a string or JSON'); } }
  if (content.length > SZ_MAX_KARAKTER) throw kullaniciHatasi(`"content" is ${content.length} characters; the limit is ${SZ_MAX_KARAKTER} per call`);
  if (focus != null && (typeof focus !== "string" || focus.length > 200)) throw kullaniciHatasi('"focus" must be a string of at most 200 characters');
  if (budget != null && (!Number.isInteger(budget) || budget < 200 || budget > 8000)) throw kullaniciHatasi('"budget" must be an integer between 200 and 8000 (tokens)');
  if (query != null) {
    if (typeof query !== "object" || !OPLAR.includes(query.op)) throw kullaniciHatasi(`"query.op" must be one of ${OPLAR.join(", ")}`);
    if (query.maxTokens != null && (!Number.isInteger(query.maxTokens) || query.maxTokens < 100 || query.maxTokens > 8000)) throw kullaniciHatasi('"query.maxTokens" must be an integer between 100 and 8000');
  }
  return { content, focus: focus || undefined, budget: budget ?? 1500, query: query || null };
}

// Handles do not outlive the request here, so point the agent at the stateless way to get more instead.
const HANDLE_RE = /\b(?:query )?handle h_[A-Za-z0-9_-]{20,}/g;
const durumsuz = (s) => s.replace(HANDLE_RE, 'the original (send the same content again with a "query" object)').replace(/query the handle/g, "send a query");

export async function suzgecIsle(girdi) {
  const store = new MemoryStore();
  const z = createSuzgec({ store });
  const raw = countTokens(girdi.content);
  if (girdi.query) {
    // Query mode: answer over the full original (tables are re-parsed from JSON / CSV text by the engine).
    const handle = "h_" + crypto.randomUUID().replace(/-/g, "");
    await store.put("hosted", "handles", handle, { kind: "text", text: girdi.content });
    try {
      const q = await z.query({ tenant: "hosted", handle, op: { ...girdi.query, maxTokens: girdi.query.maxTokens ?? 4000 } });
      return sonuc(durumsuz(q.content), "query:" + girdi.query.op, raw);
    } catch (e) { throw kullaniciHatasi("query failed: " + (e.message || e)); } // every query error comes from the caller's query; never charged
  }
  const o = await z.observe({ tenant: "hosted", output: girdi.content, focus: girdi.focus, budget: girdi.budget });
  const r = sonuc(durumsuz(o.content), o.engine, o.rawTokens); if (o.notes?.some((n) => /^no passage/.test(n))) r.note = `Nothing in it mentions your focus; you get the start and the end.`;
  return r;
}

/** Kısaltacak bir şey yoksa para alınmaz. */
export const degmez = (r) => !String(r.engine).startsWith("query") && r.tokens.savedPct < 15;
/** Fiyat cevabında: bu metin için alım değer mi? Üst sınır hesabı; hiçbir şey saklanmaz. usdM: girdi jetonunun milyonu kaç dolar. */
export function degerMi(g, fiyatUsd, usdM = 3) {
  if (g?.query) return null; const c = typeof g?.content === "string" ? g.content : null; if (!c || c.length > SZ_MAX_KARAKTER) return null; const raw = countTokens(c), b = Number.isInteger(g.budget) ? g.budget : 1500, az = Math.max(0, raw - b); if (raw < 300 || az < raw * 0.15) return { yourTokens: raw, worthBuying: false, why: "It is already short, or your budget is close to its size. Use it as it is; nothing would be charged." };
  const kez = (az * usdM) / 1e6, n = Math.ceil(fiyatUsd / kez); return { yourTokens: raw, atMostAfter: b, savesAboutUsd: { eachTimeAModelReadsIt: Number(kez.toFixed(5)), assuming: `$${usdM} per million input tokens` }, paysOffAfter: n === 1 ? "one read" : `${n} reads (an agent sends its context again at every step)`, worthBuying: n <= 5 };
}

function sonuc(content, engine, raw) {
  const delivered = countTokens(content);
  return {
    content, engine,
    tokens: { raw, delivered, saved: Math.max(0, raw - delivered), savedPct: raw ? +(100 * Math.max(0, raw - delivered) / raw).toFixed(1) : 0, counter: "estimate (calibrated at 1.1x-1.5x of o200k, never below)" },
    more: 'Need more? Send the same content with "query": {"op":"grep","pattern":"…"} | {"op":"table","where":…,"groupBy":…} | {"op":"slice","from":1,"to":80} | {"op":"section","heading":"…"} | {"op":"get","path":"a.b.0"} | {"op":"full"}.',
    privacy: "Your text is processed in memory and not stored. After a paid call a locked copy of the answer stays for 15 minutes; only your own request can open it.",
  };
}
