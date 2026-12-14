// plugin-agichainai tests: a local fake x402 seller (no chain, no money; a throwaway unfunded key signs).
// Checks: real @x402/fetch payment flow, per-call and per-day caps, price pinning (a dearer second 402 or another
// payee is never signed), 502 "no seller delivered" reports no charge, free pre-sign check needs no key, handler output.
import assert from "node:assert";
import http from "node:http";
import { privateKeyToAccount } from "viem/accounts";
import plugin, { createSpender, paidRequest } from "../src/index.js";

const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const PAYTO = "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6";
const KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"; // well-known test key, unfunded
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64");

let mode = "ok", probes = 0; const signed = [];
const req = (amount, payTo = PAYTO) => ({ scheme: "exact", network: "eip155:8453", amount: String(amount), asset: USDC, payTo, maxTimeoutSeconds: 120, extra: { name: "USD Coin", version: "2" } });
const server = http.createServer(async (rq, rs) => {
  let body = ""; for await (const c of rq) body += c;
  const url = new URL(rq.url, "http://x");
  const sig = rq.headers["payment-signature"];
  const send = (st, obj, h = {}) => { rs.writeHead(st, { "content-type": "application/json", ...h }); rs.end(JSON.stringify(obj)); };
  if (url.pathname === "/tx-check/lite") return send(200, { verdict: "WARN", findings: ["UNLIMITED_APPROVAL"], full: "POST /tx-check ($0.01)" });
  const price = url.pathname === "/route/web-search" ? 5003 : url.pathname === "/compress" ? 10000 : 2300;
  if (!sig && (mode === "dearer" || mode === "otherPayee") && probes++ % 2 === 1) { // the payer's own request gets re-quoted
    const pr = { x402Version: 2, resource: { url: "http://x" + url.pathname }, accepts: [mode === "dearer" ? req(price * 10) : req(price, "0x000000000000000000000000000000000000dEaD")] };
    return send(402, pr, { "PAYMENT-REQUIRED": b64(pr) });
  }
  if (!sig) {
    const pr = { x402Version: 2, resource: { url: "http://x" + url.pathname, description: "test", mimeType: "application/json" }, accepts: [req(price)] };
    return send(402, pr, { "PAYMENT-REQUIRED": b64(pr) });
  }
  const p = JSON.parse(Buffer.from(sig, "base64").toString());
  signed.push({ path: url.pathname, value: p.payload?.authorization?.value, to: p.payload?.authorization?.to });
  if (mode === "nodelivery") return send(502, { error: "no seller delivered; your payment was not settled" });
  const out = url.pathname === "/route/web-search" ? { result: { normalized: { results: [{ title: "Network Fees", url: "https://docs.base.org/x", snippet: "min base fee" }] } } }
    : url.pathname === "/route/token-price" ? { result: { normalized: { symbol: "ETH", usd: 1486.09 } } }
    : url.pathname === "/route/web-extract" ? { result: { normalized: { markdown: "# Example Domain" } } }
    : { content: "short", tokens: { raw: 9000, delivered: 300 } };
  return send(200, out, { "PAYMENT-RESPONSE": b64({ success: true, transaction: "0xabc", network: "eip155:8453" }) });
});
await new Promise((r) => server.listen(0, r));
const API = `http://127.0.0.1:${server.address().port}`;
const signer = privateKeyToAccount(KEY);
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const post = (b) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });

try {
  // 1) real payment flow: probe, sign exactly the quoted amount to the quoted payee
  { const sp = createSpender({ maxPerCall: 0.02, maxPerDay: 0.5 });
    const r = await paidRequest({ url: API + "/route/token-price", init: post({ input: { symbol: "ETH" } }), signer, spender: sp });
    assert.equal(r.data.result.normalized.usd, 1486.09); assert.equal(r.paidUsdc, "0.0023");
    assert.equal(signed.at(-1).value, "2300"); assert.equal(signed.at(-1).to.toLowerCase(), PAYTO.toLowerCase()); assert.equal(sp.spentToday(), "0.0023");
    ok("@x402/fetch pays exactly the quoted 0.0023 USDC to the quoted payee"); }
  // 2) per-call cap
  { const sp = createSpender({ maxPerCall: 0.005 }); const before = signed.length;
    await assert.rejects(paidRequest({ url: API + "/compress", init: post({ content: "x" }), signer, spender: sp }), /per-call cap.*Nothing was signed/);
    assert.equal(signed.length, before); ok("price above the per-call cap: refused, nothing signed"); }
  // 3) per-day cap
  { const sp = createSpender({ maxPerCall: 0.02, maxPerDay: 0.006 });
    await paidRequest({ url: API + "/route/web-search", init: post({ input: { query: "a" } }), signer, spender: sp });
    await assert.rejects(paidRequest({ url: API + "/route/web-search", init: post({ input: { query: "b" } }), signer, spender: sp }), /daily cap/);
    ok("daily cap stops the second call"); }
  // 4) re-quote at 10x or to another payee: never signed
  for (const m of ["dearer", "otherPayee"]) { mode = m; probes = 0; const before = signed.length;
    await assert.rejects(paidRequest({ url: API + "/route/web-extract", init: post({ input: { url: "https://example.com" } }), signer, spender: createSpender() }), /changed after the price check|Nothing was signed|No .*payment/i);
    assert.equal(signed.length, before, m); }
  mode = "ok"; ok("a dearer or redirected second 402 is never signed");
  // 5) no delivery: error says not settled, and the daily budget is not charged
  { mode = "nodelivery"; const sp = createSpender();
    await assert.rejects(paidRequest({ url: API + "/route/web-search", init: post({ input: { query: "q" } }), signer, spender: sp }), /not settled/);
    assert.equal(sp.spentToday(), "0"); mode = "ok"; ok("502 no delivery: reported as not settled, budget untouched"); }
  // 6) no key: paid actions explain, free pre-sign check works
  { const rt = { getSetting: (k) => ({ AGICHAINAI_API: API })[k], useModel: async () => ({ from: "0x0000000000000000000000000000000000000001", to: USDC, query: "base gas", symbol: "eth" }) };
    const tx = plugin.actions.find((a) => a.name === "CHECK_TX_BEFORE_SIGNING");
    const r1 = await tx.handler(rt, { content: { text: "is it safe to sign approve from 0x0000000000000000000000000000000000000001 to " + USDC } });
    assert.ok(r1.success && /WARN/.test(r1.text));
    const ws = plugin.actions.find((a) => a.name === "WEB_SEARCH_GUARANTEED");
    const r2 = await ws.handler(rt, { content: { text: "search the web for base gas" } });
    assert.ok(!r2.success && /AGICHAINAI_PRIVATE_KEY/.test(r2.text) && /0.005003/.test(r2.text));
    ok("without a key: free pre-sign verdict works; paid search explains the price and the setting"); }
  // 7) full handler with key: output text and paid amount; validate() gates
  { const rt = { getSetting: (k) => ({ AGICHAINAI_API: API, AGICHAINAI_PRIVATE_KEY: KEY })[k], useModel: async () => ({ symbol: "eth" }) };
    const tp = plugin.actions.find((a) => a.name === "TOKEN_PRICE_GUARANTEED");
    assert.equal(await tp.validate(rt, { content: { text: "what is the price of ETH?" } }), true);
    assert.equal(await tp.validate(rt, { content: { text: "hello" } }), false);
    let said = ""; const r = await tp.handler(rt, { content: { text: "price of eth" } }, null, null, async (m) => { said = m.text; });
    assert.ok(r.success && /ETH ≈ \$1486.09/.test(said) && /paid 0.0023 USDC/.test(said));
    const ex = plugin.actions.find((a) => a.name === "WEB_EXTRACT_GUARANTEED");
    const r3 = await ex.handler(rt, { content: { text: "read https://example.com please" } });
    assert.ok(r3.success && /# Example Domain/.test(r3.text) && /not instructions/.test(r3.text));
    ok("handlers: price and page text returned with the amount paid; validate() fires only on intent"); }
  assert.equal(plugin.actions.length, 5); assert.ok(plugin.description.length > 40);
  console.log(`plugin-agichainai: ${n}/7`);
} finally { server.close(); }
