// Log distillation: collapse lines that differ only in numbers, hashes, timestamps or paths into one line with a
// count; keep every error/warning/failure line (deduplicated) with one line of context; keep the head and the tail.
const SIGNAL = /\b(error|err!|fail(ed|ure)?|fatal|panic|exception|traceback|warn(ing)?|denied|refused|timeout|cannot|not found|undefined|assert|✘|✗)\b/i;
export const normalizeLine = (l) => l
  .replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?Z?\b/g, "<ts>")
  .replace(/\b0x[0-9a-f]{6,}\b/gi, "<hex>").replace(/\b[0-9a-f]{16,}\b/gi, "<hash>")
  .replace(/\d+(\.\d+)?/g, "<n>").replace(/\s+/g, " ").trim();

// Lossy, so it only runs on text that is clearly a log: most lines start with a timestamp, a level or a CI prefix.
// Source code, CSV-like text and prose never qualify, even when their lines differ only in numbers.
const LOG_PREFIX = /^\s*(\[?\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}|\[?\d{2}:\d{2}:\d{2}|\[?(TRACE|DEBUG|INFO|NOTICE|WARN|WARNING|ERROR|FATAL|CRITICAL)\b|##\[|npm (WARN|ERR|notice)|\w+\[\d+\]:|\d{4}\/\d{2}\/\d{2} )/i;
export function looksLikeLog(s) {
  if (typeof s !== "string") return false;
  const lines = s.split("\n").filter((l) => l.trim());
  if (lines.length < 30) return false;
  const sample = lines.length > 600 ? [...lines.slice(0, 300), ...lines.slice(-300)] : lines;
  return sample.filter((l) => LOG_PREFIX.test(l)).length / sample.length >= 0.5;
}

export function distillLog(text, { head = 8, tail = 25 } = {}) {
  const lines = String(text).split(/\r?\n/);
  const counts = new Map();
  for (const l of lines) { const k = normalizeLine(l); counts.set(k, (counts.get(k) || 0) + 1); }
  const out = [], shown = new Set();
  const push = (i) => {
    const l = lines[i]; if (l === undefined) return;
    const k = normalizeLine(l); if (shown.has(k)) return; shown.add(k);
    const c = counts.get(k); out.push(c > 1 ? `${l}  [×${c}]` : l);
  };
  for (let i = 0; i < Math.min(head, lines.length); i++) push(i);
  const sig = [];
  lines.forEach((l, i) => { if (SIGNAL.test(l)) sig.push(i); });
  if (sig.length) out.push(`… ${sig.length} signal lines (errors/warnings), deduplicated:`);
  for (const i of sig) { if (i > 0 && !SIGNAL.test(lines[i - 1])) push(i - 1); push(i); }
  out.push(`… last ${tail} lines:`);
  for (let i = Math.max(0, lines.length - tail); i < lines.length; i++) push(i);
  return { text: out.filter((l) => l.trim() !== "").join("\n"), lines: lines.length, uniqueShapes: counts.size, signalLines: sig.length };
}
