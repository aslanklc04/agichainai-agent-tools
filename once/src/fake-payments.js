// A fake payment API with injected failures, modelled on the failure modes in LIMBO (arXiv 2609.29095):
//   late       – the payment commits, but the answer arrives after the caller's timeout
//   lostAck    – the payment commits, then the connection drops (the caller gets a transport error)
//   errAfter   – the payment commits, then the server answers with an error anyway
// With supportsKey, a repeated idempotency key returns the original payment instead of charging again (Stripe-like).
export function createPayments({ rng = Math.random, supportsKey = true, keyParam = "idempotency_key", faults = { late: 0.08, lostAck: 0.05, errAfter: 0.03 }, latency = [2, 8], lateMs = 120 } = {}) {
  const ledger = []; const byKey = new Map();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const lat = () => latency[0] + rng() * (latency[1] - latency[0]);
  async function call(tool, args = {}) {
    if (tool === "list_payments") { await sleep(lat()); return { content: [{ type: "text", text: JSON.stringify(ledger.filter((p) => !args.to || p.to === args.to)) }] }; }
    if (tool !== "create_payment") return { isError: true, content: [{ type: "text", text: "unknown tool" }] };
    await sleep(lat());
    const key = supportsKey ? args[keyParam] : undefined;
    let p = key != null ? byKey.get(key) : null;
    if (!p) { p = { id: "pay_" + (ledger.length + 1), to: args.to, amount: args.amount, ref: args.ref }; ledger.push(p); if (key != null) byKey.set(key, p); }
    const u = rng();
    const ok = { content: [{ type: "text", text: JSON.stringify({ status: "succeeded", payment: p.id }) }] };
    if (u < faults.late) { await sleep(lateMs); return ok; }
    if (u < faults.late + faults.lostAck) throw new Error("ECONNRESET: connection reset by peer");
    if (u < faults.late + faults.lostAck + faults.errAfter) return { isError: true, content: [{ type: "text", text: "502 upstream error" }] };
    return ok;
  }
  return { call, ledger };
}
