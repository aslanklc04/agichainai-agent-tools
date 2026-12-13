// Token counting with the o200k_base encoding (GPT-4o / GPT-5 family). Other providers tokenize differently;
// counts are a consistent yardstick for comparing A (raw) vs B (Süzgeç), not an exact bill for every model.
import { Tiktoken } from "js-tiktoken/lite";
import o200k from "js-tiktoken/ranks/o200k_base";

let enc = null;
const encoder = () => (enc ??= new Tiktoken(o200k));

export function countTokens(text) {
  if (text == null) return 0;
  const s = typeof text === "string" ? text : JSON.stringify(text);
  if (!s) return 0;
  // Very large strings: count in chunks to bound memory (token boundaries at chunk edges add < 0.1% error).
  if (s.length > 2_000_000) {
    let n = 0;
    for (let i = 0; i < s.length; i += 1_000_000) n += encoder().encode(s.slice(i, i + 1_000_000)).length;
    return n;
  }
  return encoder().encode(s).length;
}

export const TOKENIZER = "o200k_base";
