// Exact token counting with the o200k_base encoding (GPT-4o / GPT-5 family), installed into the pluggable counter
// (count.js) for Node. Other providers tokenize differently; counts are a consistent yardstick for comparing A (raw)
// vs B (Süzgeç), not an exact bill for every model.
import { Tiktoken } from "js-tiktoken/lite";
import o200k from "js-tiktoken/ranks/o200k_base";
import { setTokenCounter, countTokens } from "./count.js";

let enc = null;
const encoder = () => (enc ??= new Tiktoken(o200k));
export function o200kCount(s) {
  // Very large strings: count in chunks to bound memory (token boundaries at chunk edges add < 0.1% error).
  if (s.length > 2_000_000) {
    let n = 0;
    for (let i = 0; i < s.length; i += 1_000_000) n += encoder().encode(s.slice(i, i + 1_000_000)).length;
    return n;
  }
  return encoder().encode(s).length;
}
// BENCH_ENGINE_COUNTER=estimate: the engine fits budgets with the Workers estimate (to test the hosted mode),
// while the benchmark still MEASURES with o200kCount directly.
if (!(typeof process !== "undefined" && process.env?.BENCH_ENGINE_COUNTER === "estimate")) setTokenCounter(o200kCount, "o200k_base");

export { countTokens };
export const TOKENIZER = "o200k_base";
