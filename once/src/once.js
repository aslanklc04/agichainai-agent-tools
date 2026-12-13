// Once: an exactly-once layer in front of an agent's WRITE tools (payments, orders, emails, CRM updates).
//
// Why: agents retry. When a write call times out, the connection drops after the server committed, or the server
// answers with an error after committing, the agent cannot tell "did not happen" from "happened, answer lost" and
// sends it again. MCP has no idempotency field for tool calls (spec 2026-07-28): a retry is a new request.
//
// What Once does, without the agent having to do anything:
//  1. Gives every write call a stable operation key: the agent's own `once_key` if it sends one, otherwise
//     sha256(session | tool | canonical arguments).
//  2. Joins duplicates: a retry that arrives while the first call is still running waits for that call's result.
//  3. Replays: a retry of an operation whose result never reached the agent (the agent timed out or cancelled)
//     gets the stored result, not a second execution.
//  4. When the outcome is unknown (upstream timeout / dropped connection), it re-sends with the SAME upstream
//     idempotency key if the server supports one (the server dedupes), and otherwise never re-sends: it answers
//     "outcome unknown, verify first" (at-most-once). It never silently executes twice.
//  5. A repeat of an operation whose SUCCESS was delivered is treated as a new, intentional operation (two identical
//     invoices are paid twice). After an error or an undelivered result, an identical call is a retry. The agent
//     can always pin the semantics with `once_key` (for example the invoice number).
//  6. Writes a receipt per operation: key, argument hash, state, attempts, replays (once_status).
import crypto from "node:crypto";

const canon = (v) => (Array.isArray(v) ? `[${v.map(canon).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",")}}` : JSON.stringify(v));
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
export const WRITE_RE = /(create|send|pay|charge|transfer|refund|post|submit|place|order|book|delete|remove|update|set|write|insert|upsert|cancel|approve|execute|run|deploy|merge|publish|invite|add)/i;
export const READ_RE = /^(get|list|read|search|find|fetch|query|describe|show|status|check|lookup|view)/i;
export const defaultIsWrite = (tool) => WRITE_RE.test(tool) && !READ_RE.test(tool);

export class OutcomeUnknown extends Error {
  constructor(key, cause) { super(`outcome unknown for operation ${key}: the upstream call may have executed. Not re-sent (no idempotency support upstream). Verify with a read tool, then send again with a new once_key if it did not happen.`); this.key = key; this.cause = cause; this.code = "ONCE_OUTCOME_UNKNOWN"; }
}

export function createOnce({ call, isWrite = defaultIsWrite, keyParam = null, now = () => Date.now(), keyTtlMs = 24 * 3600e3 } = {}) {
  if (typeof call !== "function") throw new Error("createOnce: call(tool, args, {signal}) is required");
  const ops = new Map(); // opKey -> record
  const seq = new Map(); // baseKey -> how many delivered operations with these exact arguments so far
  const stats = { writes: 0, executed: 0, joined: 0, replayed: 0, resent: 0, unknown: 0, passthrough: 0 };

  const gc = () => { const t = now(); for (const [k, r] of ops) if (r.state !== "inflight" && t - r.updatedAt > keyTtlMs) ops.delete(k); };

  function opKeyFor(session, tool, args) {
    const { once_key, ...rest } = args || {};
    if (once_key != null) return { key: "k:" + sha(`${session}|${tool}|${once_key}`), args: rest, explicit: true };
    const base = "a:" + sha(`${session}|${tool}|${canon(rest)}`);
    const n = seq.get(base) || 0; // operations with these arguments already delivered → this call starts operation n
    return { key: `${base}#${n}`, base, args: rest, explicit: false };
  }

  async function execute(rec, args, signal) {
    rec.attempts++; stats.executed++;
    const upArgs = keyParam ? { ...args, [keyParam]: rec.upstreamKey } : args;
    rec.state = "inflight"; rec.updatedAt = now();
    rec.promise = (async () => {
      try {
        const r = await call(rec.tool, upArgs);
        rec.result = r; rec.state = r?.isError ? "error" : "done"; rec.updatedAt = now();
        return r;
      } catch (e) {
        rec.state = "unknown"; rec.error = String(e?.message || e); rec.updatedAt = now(); stats.unknown++;
        throw e;
      }
    })();
    return deliver(rec, rec.promise, signal);
  }

  // The agent may give up (timeout / cancel) before the upstream answers: then the result is NOT delivered and a
  // later identical call replays it instead of starting a new operation.
  async function deliver(rec, promise, signal) {
    const r = await (signal ? Promise.race([promise, new Promise((_, rej) => { if (signal.aborted) rej(signal.reason); signal.addEventListener("abort", () => rej(signal.reason), { once: true }); })]) : promise);
    if (!signal?.aborted) markDelivered(rec);
    return withReceipt(rec, r);
  }
  function markDelivered(rec) {
    if (rec.delivered) return;
    // Only a SUCCESS that reached the agent completes an operation. After an error answer the agent will usually
    // retry, and some servers answer with an error after committing, so an identical call after an error is
    // treated as a retry of the same operation, never as a new one.
    if (rec.state === "done") { rec.delivered = true; if (rec.base) seq.set(rec.base, (seq.get(rec.base) || 0) + 1); }
  }
  const receipt = (rec) => ({ key: rec.key.slice(0, 26), tool: rec.tool, argsSha256: rec.argsSha, state: rec.state, attempts: rec.attempts, replays: rec.replays, firstAt: new Date(rec.firstAt).toISOString() });
  const withReceipt = (rec, r) => ({ ...(r || {}), _once: receipt(rec) });

  async function callTool(session, tool, args = {}, { signal } = {}) {
    if (!isWrite(tool, args)) { stats.passthrough++; const { once_key, ...rest } = args || {}; return call(tool, rest, { signal }); }
    stats.writes++; gc();
    const k = opKeyFor(session, tool, args);
    let rec = ops.get(k.key);
    if (!rec) {
      rec = { key: k.key, base: k.base, tool, argsSha: sha(canon(k.args)), upstreamKey: "once_" + sha(k.key).slice(0, 32), state: "new", attempts: 0, replays: 0, firstAt: now(), updatedAt: now(), delivered: false };
      ops.set(k.key, rec);
      return execute(rec, k.args, signal);
    }
    if (rec.state === "inflight") { stats.joined++; rec.replays++; return deliver(rec, rec.promise.catch((e) => { throw e; }), signal); }
    if (rec.state === "done") { stats.replayed++; rec.replays++; markDelivered(rec); return withReceipt(rec, rec.result); }
    // An error answer from a server without key support may still have committed: never re-send, say so.
    if (rec.state === "error" && !keyParam) { stats.unknown++; throw new OutcomeUnknown(rec.key.slice(0, 26), "server answered with an error; it may have committed"); }
    // unknown outcome, or an error answer from a server that dedupes by key: safe to re-send with the SAME key
    if (keyParam) { stats.resent++; return execute(rec, k.args, signal); }
    throw new OutcomeUnknown(rec.key.slice(0, 26), rec.error);
  }

  function status(keyPrefix) { for (const r of ops.values()) if (r.key.startsWith(keyPrefix)) return receipt(r); return null; }
  return { callTool, status, stats, ops };
}
