import test from "node:test";
import assert from "node:assert/strict";
import { createOnce } from "../src/once.js";

// A fake upstream: commits every create_payment, dedupes by idempotency_key when keyed, and fails as scripted.
function upstream({ keyed = true, script = [] } = {}) {
  const ledger = [], byKey = new Map(), seen = [];
  const call = async (tool, args) => {
    if (tool.startsWith("list")) return { content: [{ type: "text", text: JSON.stringify(ledger) }], args };
    seen.push(args);
    const k = keyed ? args.idempotency_key : undefined;
    let p = k && byKey.get(k); if (!p) { p = { id: ledger.length + 1 }; ledger.push(p); if (k) byKey.set(k, p); }
    const f = script.shift() || "ok";
    if (f === "drop") throw new Error("ECONNRESET");
    if (f === "err") return { isError: true, content: [{ type: "text", text: "502" }] };
    if (f.startsWith("slow")) await new Promise((r) => setTimeout(r, Number(f.slice(4)) || 50));
    return { content: [{ type: "text", text: "pay " + p.id }] };
  };
  return { call, ledger, seen };
}
const pay = { to: "acme", amount: 4900 };

test("unknown outcome + server with keys: the retry re-sends the SAME key, the server dedupes, one charge", async () => {
  const u = upstream({ script: ["drop"] }); const o = createOnce({ call: u.call, keyParam: "idempotency_key" });
  await assert.rejects(() => o.callTool("s", "create_payment", pay));
  const r = await o.callTool("s", "create_payment", pay);
  assert.equal(u.ledger.length, 1); assert.match(r.content[0].text, /pay 1/);
  assert.equal(u.seen[0].idempotency_key, u.seen[1].idempotency_key);
});
test("unknown outcome + server without keys: Once refuses to re-send (at-most-once) and says so", async () => {
  const u = upstream({ keyed: false, script: ["drop"] }); const o = createOnce({ call: u.call });
  await assert.rejects(() => o.callTool("s", "create_payment", pay));
  await assert.rejects(() => o.callTool("s", "create_payment", pay), (e) => e.code === "ONCE_OUTCOME_UNKNOWN");
  assert.equal(u.ledger.length, 1);
});
test("a retry while the first call is still running joins it: one execution, both get the result", async () => {
  const u = upstream({ script: ["slow60"] }); const o = createOnce({ call: u.call, keyParam: "idempotency_key" });
  const [a, b] = await Promise.all([o.callTool("s", "create_payment", pay), o.callTool("s", "create_payment", pay)]);
  assert.equal(u.ledger.length, 1); assert.equal(a.content[0].text, b.content[0].text);
});
test("agent timed out (result not delivered): the identical retry replays the stored result", async () => {
  const u = upstream({ script: ["slow80"] }); const o = createOnce({ call: u.call, keyParam: "idempotency_key" });
  const ac = new AbortController(); setTimeout(() => ac.abort(new Error("timeout")), 20);
  await assert.rejects(() => o.callTool("s", "create_payment", pay, { signal: ac.signal }));
  await new Promise((r) => setTimeout(r, 100));
  const r = await o.callTool("s", "create_payment", pay);
  assert.equal(u.ledger.length, 1); assert.equal(u.seen.length, 1); assert.match(r.content[0].text, /pay 1/); assert.equal(r._once.replays, 1);
});
test("after a delivered success, an identical call is a NEW operation (two identical invoices)", async () => {
  const u = upstream(); const o = createOnce({ call: u.call, keyParam: "idempotency_key" });
  await o.callTool("s", "create_payment", pay); await o.callTool("s", "create_payment", pay);
  assert.equal(u.ledger.length, 2);
});
test("error answer after commit: identical call is a retry (same key), never a second charge", async () => {
  const u = upstream({ script: ["err"] }); const o = createOnce({ call: u.call, keyParam: "idempotency_key" });
  const r1 = await o.callTool("s", "create_payment", pay); assert.equal(r1.isError, true);
  const r2 = await o.callTool("s", "create_payment", pay);
  assert.equal(u.ledger.length, 1); assert.match(r2.content[0].text, /pay 1/);
});
test("once_key pins operations; it is stripped before the upstream call; reads pass through", async () => {
  const u = upstream({ script: ["drop"] }); const o = createOnce({ call: u.call, keyParam: "idempotency_key" });
  await assert.rejects(() => o.callTool("s", "create_payment", { ...pay, once_key: "INV-1" }));
  await o.callTool("s", "create_payment", { ...pay, once_key: "INV-1" });
  await o.callTool("s", "create_payment", { ...pay, once_key: "INV-2" });
  assert.equal(u.ledger.length, 2); assert.ok(u.seen.every((a) => !("once_key" in a)));
  const r = await o.callTool("s", "list_payments", { once_key: "x" }); assert.deepEqual(r.args, {});
  assert.equal(o.stats.passthrough, 1);
});
test("sessions are separate: the same arguments in two agent sessions are two operations", async () => {
  const u = upstream({ script: ["drop", "drop"] }); const o = createOnce({ call: u.call, keyParam: "idempotency_key" });
  await assert.rejects(() => o.callTool("s1", "create_payment", pay)); await assert.rejects(() => o.callTool("s2", "create_payment", pay));
  assert.equal(u.ledger.length, 2);
});
