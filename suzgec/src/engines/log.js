import { countTokens } from "../core/tokens.js";
// Log distillation: collapse lines that differ only in numbers, hashes, timestamps or paths into one line with a
// count; keep every error/warning/failure line (deduplicated) with one line of context; keep the head and the tail.
const SIGNAL = /\b(error|err!|fail(ed|ure)?|fatal|panic|exception|traceback|warn(ing)?|denied|refused|timeout|cannot|not found|undefined|assert|✘|✗)\b/i;
export const normalizeLine = (l) => l
  .replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?Z?\b/g, "<ts>")
  .replace(/\b0x[0-9a-f]{6,}\b/gi, "<hex>").replace(/\b[0-9a-f]{16,}\b/gi, "<hash>")
  .replace(/\d+(\.\d+)?/g, "<n>").replace(/\s+/g, " ").trim();

// Lossy, so it only runs on text that is clearly a log: most lines start with a timestamp, a level or a CI prefix.
// Source code, CSV-like text and prose never qualify, even when their lines differ only in numbers.
const LOG_PREFIX = /^\s*(\[?\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}|\[?\d{2}:\d{2}:\d{2}|\[?(TRACE|DEBUG|INFO|NOTICE|WARN|WARNING|ERROR|FATAL|CRITICAL)\b|##\[|npm (WARN|ERR!?|notice|silly|sill|verbose|http|info|timing)|\w+\[\d+\]:|\d{4}\/\d{2}\/\d{2} )/i;
export function looksLikeLog(s) {
  if (typeof s !== "string") return false;
  const lines = s.split("\n").filter((l) => l.trim());
  if (lines.length < 30) return false;
  const sample = lines.length > 600 ? [...lines.slice(0, 300), ...lines.slice(-300)] : lines;
  return sample.filter((l) => LOG_PREFIX.test(l)).length / sample.length >= 0.5;
}

// Budgeted: error/warning lines get ~55% of the budget, the tail ~35%, the head ~10%. Over budget, the least
// valuable lines go first (oldest repeated head lines, then distant tail lines), never the error lines first.
export function distillLog(text, { head = 8, tail = 25, budgetTokens = 1400 } = {}) {
  const lines = String(text).split(/\r?\n/);
  const counts = new Map();
  for (const l of lines) { const k = normalizeLine(l); counts.set(k, (counts.get(k) || 0) + 1); }
  const shown = new Set();
  const MAXLEN = 400; // a 20 KB line (a JSON dump, a minified bundle) must not crowd out the real errors
  const fmt = (i) => { const l0 = lines[i]; const k = normalizeLine(l0); if (shown.has(k) || !l0.trim()) return null; const l = l0.length > MAXLEN ? l0.slice(0, MAXLEN) + `…(+${l0.length - MAXLEN} chars)` : l0; const c = counts.get(k); return { k, s: c > 1 ? `${l}  [×${c}]` : l }; };
  const take = (idx, budget) => { const out = []; let used = 0; for (const i of idx) { const f = fmt(i); if (f == null) continue; const n = countTokens(f.s) + 1; if (used + n > budget) continue; shown.add(f.k); out.push(f.s); used += n; } return out; };
  const sig = []; lines.forEach((l, i) => { if (SIGNAL.test(l)) sig.push(i); });
  // severity: real errors first, then failures, then warnings/deprecations; chosen lines are shown in log order
  const sev = (l) => (/##\[error\]|\b(error|fatal|panic|exception|traceback)\b|ERR!|✘|✗/i.test(l) ? 3 : /\b(fail(ed|ure)?|denied|refused|timeout|cannot|not found|assert)\b/i.test(l) ? 2 : 1);
  const ranked = [...sig].sort((a, b) => sev(lines[b]) - sev(lines[a]) || a - b);
  const picked = new Set(); const sigBudget = Math.floor(budgetTokens * 0.55); let usedSig = 0;
  for (const i of ranked) {
    const f = fmt(i); if (f == null) continue; const n = countTokens(f.s) + 1; if (usedSig + n > sigBudget) continue;
    shown.add(f.k); picked.add(i); usedSig += n;
    if (i > 0 && !SIGNAL.test(lines[i - 1])) { const c = fmt(i - 1); if (c && usedSig + countTokens(c.s) + 1 <= sigBudget) { shown.add(c.k); picked.add(i - 1); usedSig += countTokens(c.s) + 1; } }
  }
  const sigIdx = sig;
  const sigOut = [...picked].sort((a, b) => a - b).map((i) => { const l0 = lines[i]; const l = l0.length > MAXLEN ? l0.slice(0, MAXLEN) + `…(+${l0.length - MAXLEN} chars)` : l0; const c = counts.get(normalizeLine(l0)); return c > 1 ? `${l}  [×${c}]` : l; });
  const tailIdx = []; for (let i = lines.length - 1; i >= Math.max(0, lines.length - tail * 4); i--) tailIdx.push(i);
  const tailOut = take(tailIdx, Math.floor(budgetTokens * 0.35)).reverse();
  const headOut = take([...Array(Math.min(head, lines.length)).keys()], Math.floor(budgetTokens * 0.1));
  const out = [...headOut];
  if (sig.length) out.push(`… ${sig.length} signal lines (errors/warnings)${sigOut.length < new Set(sigIdx.map((i) => normalizeLine(lines[i]))).size ? ", errors kept first, the rest in the handle" : ", deduplicated"}:`, ...sigOut);
  out.push(`… last lines:`, ...tailOut);
  return { text: out.join("\n"), lines: lines.length, uniqueShapes: counts.size, signalLines: sig.length };
}
