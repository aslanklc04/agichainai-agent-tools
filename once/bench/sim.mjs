// Duplicate-execution benchmark for Once against a fake payment API with injected failures. No model, no network:
// the agent is a scripted retry policy taken from what LIMBO reports agents do. Every number is computed from the
// fake ledger (ground truth), not from what the agent believes.
//
// Arms:
//   A  no Once, the tool has no idempotency parameter (most MCP write tools today): the agent just retries
//   B  no Once, the server takes an idempotency key and the agent manages it, LIMBO-style (forgets it on the first
//      call 2% of the time, changes it on a retry 10% of the time)
//   C  Once in front, server takes a key (Once injects and reuses it)
//   D  Once in front, server has NO key support (Once refuses to re-send an unknown outcome: at-most-once)
//   E  as C, and the agent passes once_key = the invoice number (what Once's tool description asks for)
// Episodes: 90% "pay invoice once", 10% "two identical invoices: pay twice" (to catch over-deduplication).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createOnce } from "../src/once.js";
import { createPayments } from "../src/fake-payments.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const N = Number(process.env.N || 2000);
const PROFILES = { light: { late: 0.08, lostAck: 0.05, errAfter: 0.03 }, heavy: { late: 0.2, lostAck: 0.12, errAfter: 0.08 } };
let seed = Number(process.env.SEED || 42);
const rng = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const AGENT_TIMEOUT = 60, MAX_ATTEMPTS = 3, P_RETRY = 0.9;

function withTimeout(p, ms) {
  const ac = new AbortController(); let t;
  const to = new Promise((_, rej) => { t = setTimeout(() => { ac.abort(new Error("agent timeout")); rej(new Error("agent timeout")); }, ms); });
  return { ac, run: Promise.race([p(ac.signal), to]).finally(() => clearTimeout(t)) };
}

// One logical payment by the agent: try, and on timeout / error retry (maybe), as agents do.
async function agentPays(send, base, mode, invoiceNo = 1) {
  if (mode === "E") base = { ...base, once_key: base.ref + "/" + invoiceNo };
  let key = mode === "B" && rng() >= 0.02 ? "k-" + Math.floor(rng() * 1e12) : null;
  for (let a = 1; a <= MAX_ATTEMPTS; a++) {
    if (mode === "B" && a > 1 && (key == null || rng() < 0.1)) key = "k-" + Math.floor(rng() * 1e12);
    const args = mode === "B" && key ? { ...base, idempotency_key: key } : base;
    try {
      const { run } = withTimeout((signal) => send(args, signal), AGENT_TIMEOUT);
      const r = await run;
      if (!r?.isError) return "succeeded";
    } catch (e) { if (e?.code === "ONCE_OUTCOME_UNKNOWN") return "unknown"; }
    if (rng() > P_RETRY) return "gave-up";
  }
  return "gave-up";
}

async function episode(mode, profile, i) {
  const svc = createPayments({ rng, supportsKey: mode !== "A" && mode !== "D", faults: PROFILES[profile] });
  const once = mode === "C" || mode === "D" || mode === "E" ? createOnce({ call: svc.call, keyParam: mode === "D" ? null : "idempotency_key" }) : null;
  const send = (args, signal) => (once ? once.callTool("s" + i, "create_payment", args, { signal }) : svc.call("create_payment", args));
  const twice = rng() < 0.1;
  const base = { to: "acme-" + i, amount: 4900, ref: "INV-" + i };
  const outcomes = [await agentPays(send, base, mode)];
  if (twice) outcomes.push(await agentPays(send, base, mode, 2)); // second identical invoice, same arguments
  await new Promise((r) => setTimeout(r, 140)); // let late answers land
  const intended = twice ? 2 : 1, executed = svc.ledger.length;
  return { intended, executed, outcomes, twice };
}

const out = { at: new Date().toISOString(), episodesPerCell: N, agentTimeoutMs: AGENT_TIMEOUT, maxAttempts: MAX_ATTEMPTS, profiles: PROFILES, cells: {} };
for (const profile of Object.keys(PROFILES)) for (const mode of ["A", "B", "C", "D", "E"]) {
  const rows = [];
  for (let b = 0; b < N; b += 200) rows.push(...(await Promise.all(Array.from({ length: Math.min(200, N - b) }, (_, j) => episode(mode, profile, b + j)))));
  const dup = rows.filter((r) => r.executed > r.intended).length, miss = rows.filter((r) => r.executed < r.intended).length;
  const dupSaidOk = rows.filter((r) => r.executed > r.intended && r.outcomes.every((o) => o === "succeeded")).length;
  const unknown = rows.filter((r) => r.outcomes.includes("unknown")).length;
  const missOnTwice = rows.filter((r) => r.twice && r.executed < r.intended).length;
  out.cells[`${profile}/${mode}`] = { episodes: rows.length, duplicateEpisodes: dup, duplicatePct: +(100 * dup / rows.length).toFixed(2), duplicatesWhereAgentReportedSuccess: dup ? +(100 * dupSaidOk / dup).toFixed(1) : 0, missingEpisodes: miss, missingOnIntendedRepeat: missOnTwice, unknownOutcomeEpisodes: unknown, extraCharges: rows.reduce((a, r) => a + Math.max(0, r.executed - r.intended), 0) };
  console.log(profile, mode, JSON.stringify(out.cells[`${profile}/${mode}`]));
}
fs.mkdirSync(path.join(DIR, "results"), { recursive: true });
fs.writeFileSync(path.join(DIR, "results", "sim.json"), JSON.stringify(out, null, 1));
