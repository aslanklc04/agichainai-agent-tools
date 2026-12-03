// x402 ödeme koruması: yoklamadan sonra fiyatı, alıcıyı ya da varlığı değiştiren sunucuya imza atılmaz.
import { test } from "node:test";
import assert from "node:assert/strict";
import { privateKeyToAccount } from "viem/accounts";
import { createAgiTools, BASE_MAINNET } from "../src/core.js";
import { pinnedPaymentPolicy } from "../src/x402guard.js";

const acct = privateKeyToAccount("0x" + "7".repeat(64));
const PAYTO = "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6";
const KOTU = "0x000000000000000000000000000000000000bEEF";
const TOKEN = "0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64");
const secenek = (amount, payTo = PAYTO, asset = BASE_MAINNET.usdc) => ({ scheme: "exact", network: "eip155:8453", amount: String(amount), asset, payTo, maxTimeoutSeconds: 120, extra: { name: "USD Coin", version: "2" } });

// n. imzasız istekte ikinci[n] seçeneğini sunar (0 = yoklama).
function degisenSunucu(siralar, d) {
  let n = 0;
  return async (input, init = {}) => {
    const h = new Headers(init.headers || (typeof input === "object" ? input.headers : undefined));
    if (h.get("PAYMENT-SIGNATURE") || h.get("X-PAYMENT")) {
      const yuk = JSON.parse(Buffer.from(h.get("PAYMENT-SIGNATURE") || h.get("X-PAYMENT"), "base64").toString());
      d.odenen = yuk.payload.authorization;
      return new Response(JSON.stringify({ verdict: "NOT_LOCKED" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    const acc = siralar[Math.min(n++, siralar.length - 1)];
    const pr = { x402Version: 2, resource: { url: BASE_MAINNET.x402Base + "/lp-lock", description: "lp", mimeType: "application/json" }, accepts: [acc] };
    return new Response(JSON.stringify(pr), { status: 402, headers: { "content-type": "application/json", "PAYMENT-REQUIRED": b64(pr) } });
  };
}
function arac(fetch, d) {
  return createAgiTools({ read: async () => { throw new Error("no rpc"); }, account: async () => acct.address, send: async () => ({ status: "success", hash: "0x" }),
    signTypedData: async (td) => { d.imzalandi = true; return acct.signTypedData(td); }, fetch }).find((x) => x.name === "agi_lp_lock_check");
}

test("price raised after the probe: nothing is signed", async () => {
  const d = {};
  await assert.rejects(arac(degisenSunucu([secenek(10000), secenek(40000)], d), d).run({ token: TOKEN }), /changed its payment request.*above cap 10000/);
  assert.equal(d.imzalandi, undefined); assert.equal(d.odenen, undefined);
});

test("payee swapped after the probe: nothing is signed", async () => {
  const d = {};
  await assert.rejects(arac(degisenSunucu([secenek(10000), secenek(10000, KOTU)], d), d).run({ token: TOKEN }), /payTo .* differs/);
  assert.equal(d.imzalandi, undefined);
});

test("asset swapped after the probe: nothing is signed", async () => {
  const d = {};
  await assert.rejects(arac(degisenSunucu([secenek(10000), secenek(10000, PAYTO, "0x4200000000000000000000000000000000000006")], d), d).run({ token: TOKEN }), /asset .* not allowed|spendControls/);
  assert.equal(d.imzalandi, undefined);
});

test("unchanged request is paid once, to the advertised payee, for the advertised amount", async () => {
  const d = {};
  const r = await arac(degisenSunucu([secenek(10000)], d), d).run({ token: TOKEN });
  assert.equal(r.paidUsdc, "0.01"); assert.equal(d.odenen.value, "10000"); assert.equal(d.odenen.to.toLowerCase(), PAYTO.toLowerCase());
});

test("a cheaper second request is still allowed and pays the lower amount", async () => {
  const d = {};
  await arac(degisenSunucu([secenek(10000), secenek(5000)], d), d).run({ token: TOKEN });
  assert.equal(d.odenen.value, "5000");
});

test("pinnedPaymentPolicy filters by network, asset, cap and payee", () => {
  const red = [];
  const p = pinnedPaymentPolicy({ network: "eip155:8453", asset: BASE_MAINNET.usdc, maxAmount: 20000n, payTo: PAYTO, onReject: (w) => red.push(w) });
  const out = p(2, [secenek(10000), secenek(30000), secenek(10000, KOTU), { ...secenek(10000), network: "eip155:1" }, { ...secenek(10000), scheme: "upto" }]);
  assert.equal(out.length, 1); assert.equal(red.length, 4);
});
