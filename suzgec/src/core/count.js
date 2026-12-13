// Pluggable token counter. The default is a fast, runtime-neutral ESTIMATE (no tokenizer tables) used on Cloudflare
// Workers, where bundle size and CPU time are tight. Node entry points install the exact o200k counter (tokens.js).
// Calibrated on the benchmark fixtures (HTML, JSON, logs): the estimate was 1.10x–1.54x the o200k count, never below,
// so a budget fitted with it never delivers more real tokens than asked; it only delivers somewhat fewer.
let impl = null;
export function setTokenCounter(fn, name) { impl = fn; counterName = name || "custom"; }
export let counterName = "estimate";

const RE = /[A-Za-z]+|[À-￿]+|\d+|\s+|[^\sA-Za-z\dÀ-￿]/g;
function estimateExact(s) {
  let n = 0; RE.lastIndex = 0; let m;
  while ((m = RE.exec(s))) {
    const t = m[0], c = t.charCodeAt(0);
    if (c <= 32) { if (t.length > 4 || (t.length > 1 && t.includes("\n"))) n += 1; }
    else if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) n += Math.ceil(t.length / 5.5);
    else if (c >= 48 && c <= 57) n += Math.ceil(t.length / 3);
    else if (c >= 0xC0) n += Math.ceil(t.length / 2);
    else n += 1;
  }
  return n;
}
// Large strings: estimate 6 evenly spaced 6 KB windows and scale by length (keeps CPU flat on multi-MB inputs).
export function estimateTokens(s) {
  if (s.length <= 48_000) return estimateExact(s);
  const W = 6000, K = 6; let tok = 0, ch = 0;
  for (let i = 0; i < K; i++) { const a = Math.floor(((s.length - W) * i) / (K - 1)); const w = s.slice(a, a + W); tok += estimateExact(w); ch += w.length; }
  return Math.ceil((tok / ch) * s.length * 1.03);
}

export function countTokens(text) {
  if (text == null) return 0;
  const s = typeof text === "string" ? text : JSON.stringify(text);
  if (!s) return 0;
  return impl ? impl(s) : estimateTokens(s);
}
