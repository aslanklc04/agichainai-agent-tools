// Exact token counting with the o200k_base encoding (GPT-4o / GPT-5 family), installed into the pluggable counter
// (count.js) for Node when the optional js-tiktoken package is present (npm i js-tiktoken). Without it, Süzgeç uses
// the calibrated estimate from count.js (1.10x–1.54x of o200k, never below), so budgets still hold.
// Other providers tokenize differently; counts are a yardstick for comparing raw vs delivered, not a bill.
import { setTokenCounter, countTokens, estimateTokens } from "./count.js";

let enc = null;
try {
  const { Tiktoken } = await import("js-tiktoken/lite");
  const o200k = (await import("js-tiktoken/ranks/o200k_base")).default;
  enc = new Tiktoken(o200k);
} catch { /* js-tiktoken not installed: keep the estimate */ }

export function o200kCount(s) {
  if (!enc) return estimateTokens(s);
  // Very large strings: count in chunks to bound memory (token boundaries at chunk edges add < 0.1% error).
  if (s.length > 2_000_000) {
    let n = 0;
    for (let i = 0; i < s.length; i += 1_000_000) n += enc.encode(s.slice(i, i + 1_000_000)).length;
    return n;
  }
  return enc.encode(s).length;
}
// BENCH_ENGINE_COUNTER=estimate: the engine fits budgets with the Workers estimate (to test the hosted mode),
// while the benchmark still MEASURES with o200kCount directly.
if (enc && !(typeof process !== "undefined" && process.env?.BENCH_ENGINE_COUNTER === "estimate")) setTokenCounter(o200kCount, "o200k_base");

export { countTokens };
export const TOKENIZER = enc ? "o200k_base" : "estimate";
