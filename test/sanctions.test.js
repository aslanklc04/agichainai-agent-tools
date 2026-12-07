// Yaptırım taraması: OFAC SDN listesindeki bir adrese ödeme imzalanmaz, işlem kontrolü ücretsiz BLOCK verir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { privateKeyToAccount } from "viem/accounts";
import { encodeFunctionData, parseAbi } from "viem";
import { createAgiTools, BASE_MAINNET } from "../src/core.js";
import { BUNDLED_OFAC, screenAddress, screenTx, counterparties, sanctionsPolicy, fetchOfacEvm, loadOfacList, makeList } from "../src/sanctions.js";

const acct = privateKeyToAccount("0x" + "7".repeat(64));
const SDN = [...BUNDLED_OFAC.addresses][0];
const PAYTO = "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6";
const TOKEN = "0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b";
const ERC = parseAbi(["function transfer(address,uint256)", "function approve(address,uint256)", "function transferFrom(address,address,uint256)"]);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64");
const secenek = (payTo) => ({ scheme: "exact", network: "eip155:8453", amount: "10000", asset: BASE_MAINNET.usdc, payTo, maxTimeoutSeconds: 120, extra: { name: "USD Coin", version: "2" } });

function sunucu(payTo, d) {
  d.istek = 0;
  return async (input, init = {}) => {
    d.istek++;
    const h = new Headers(init.headers || {});
    if (h.get("PAYMENT-SIGNATURE") || h.get("X-PAYMENT")) { d.odendi = true; return new Response("{}", { status: 200 }); }
    const pr = { x402Version: 2, resource: { url: "x", description: "x", mimeType: "application/json" }, accepts: [secenek(payTo)] };
    return new Response(JSON.stringify(pr), { status: 402, headers: { "content-type": "application/json", "PAYMENT-REQUIRED": b64(pr) } });
  };
}
const araclar = (fetch, d, extra = {}) => createAgiTools({ read: async () => { throw new Error("no rpc"); }, account: async () => acct.address,
  send: async () => ({ status: "success", hash: "0x" }), signTypedData: async (td) => { d.imzalandi = true; return acct.signTypedData(td); }, fetch, ...extra });
const T = (ts, n) => ts.find((x) => x.name === n);

test("bundled list is non-trivial and has no delisted Tornado Cash router", () => {
  assert.ok(BUNDLED_OFAC.addresses.size >= 100);
  assert.ok(BUNDLED_OFAC.fetchedAt);
  assert.equal(BUNDLED_OFAC.addresses.has("0xd90e2f925da726b50c4ed8d0fb90ad053324f31b"), false);
});

test("screenAddress: listed vs clean, case-insensitive, rejects junk", () => {
  assert.equal(screenAddress(SDN.toUpperCase().replace("0X", "0x")).sanctioned, true);
  assert.equal(screenAddress(PAYTO).sanctioned, false);
  assert.throws(() => screenAddress("0x1234"), /20-byte/);
});

test("counterparties come out of transfer, approve and transferFrom calldata", () => {
  const t = encodeFunctionData({ abi: ERC, functionName: "transfer", args: [SDN, 5n] });
  assert.deepEqual(counterparties({ to: TOKEN, data: t }), [TOKEN.toLowerCase(), SDN]);
  assert.equal(screenTx({ to: TOKEN, data: t }).length, 1);
  const a = encodeFunctionData({ abi: ERC, functionName: "approve", args: [SDN, 5n] });
  assert.equal(screenTx({ to: TOKEN, data: a }).length, 1);
  const f = encodeFunctionData({ abi: ERC, functionName: "transferFrom", args: [PAYTO, SDN, 5n] });
  assert.equal(screenTx({ to: TOKEN, data: f }).length, 1);
  assert.equal(screenTx({ to: TOKEN, data: encodeFunctionData({ abi: ERC, functionName: "transfer", args: [PAYTO, 5n] }) }).length, 0);
});

test("sanctionsPolicy drops a listed payTo and keeps a clean one", () => {
  const red = [];
  const out = sanctionsPolicy({ onReject: (w) => red.push(w) })(2, [secenek(SDN), secenek(PAYTO)]);
  assert.equal(out.length, 1); assert.equal(out[0].payTo, PAYTO); assert.match(red[0], /OFAC/);
});

test("x402: a sanctioned payee is refused before anything is signed", async () => {
  const d = {};
  await assert.rejects(T(araclar(sunucu(SDN, d), d), "agi_lp_lock_check").run({ token: TOKEN }), /OFAC SDN.*Nothing was signed/);
  assert.equal(d.imzalandi, undefined); assert.equal(d.odendi, undefined); assert.equal(d.istek, 1);
});

test("x402: payee swapped to a sanctioned address after the probe is refused", async () => {
  const d = { istek: 0 };
  const f = async (input, init) => (d.istek++ === 0 ? sunucu(PAYTO, {}) : sunucu(SDN, d))(input, init);
  await assert.rejects(T(araclar(f, d), "agi_lp_lock_check").run({ token: TOKEN }), /Refused to pay/);
  assert.equal(d.imzalandi, undefined);
});

test("x402: a clean payee is still paid", async () => {
  const d = {};
  await T(araclar(sunucu(PAYTO, d), d), "agi_lp_lock_check").run({ token: TOKEN }).catch(() => {});
  assert.equal(d.imzalandi, true);
});

test("tx check: a token transfer to a listed address is a free local BLOCK, no service call", async () => {
  const d = {};
  const f = async () => { d.cagri = true; throw new Error("should not be called"); };
  const data = encodeFunctionData({ abi: ERC, functionName: "transfer", args: [SDN, 5n] });
  const r = await T(araclar(f, d), "agi_tx_check").run({ to: TOKEN, data });
  assert.equal(r.verdict, "BLOCK"); assert.equal(r.findings[0].code, "OFAC_SDN_MATCH"); assert.equal(r.paidUsdc, "0");
  const l = await T(araclar(f, d), "agi_tx_check_lite").run({ from: acct.address, to: SDN });
  assert.equal(l.verdict, "BLOCK");
  assert.equal(d.cagri, undefined);
});

test("agi_sanctions_check tool and opting out", async () => {
  const d = {};
  const t = T(araclar(async () => { throw new Error("no net"); }, d), "agi_sanctions_check");
  assert.equal((await t.run({ address: SDN })).sanctioned, true);
  const data = encodeFunctionData({ abi: ERC, functionName: "approve", args: [SDN, 1n] });
  const r = await t.run({ address: TOKEN, data });
  assert.equal(r.sanctioned, true); assert.equal(r.matches.length, 1);
  assert.equal((await t.run({ address: PAYTO })).sanctioned, false);
  const off = T(araclar(async () => { throw new Error("no net"); }, d, { sanctions: false }), "agi_sanctions_check");
  await assert.rejects(off.run({ address: SDN }), /turned off/);
});

test("custom list is honoured (e.g. a freshly loaded one)", async () => {
  const d = {};
  const list = makeList([PAYTO], { source: "test", fetchedAt: "2026-12-06" });
  await assert.rejects(T(araclar(sunucu(PAYTO, d), d, { sanctions: list }), "agi_lp_lock_check").run({ token: TOKEN }), /OFAC/);
  assert.equal(d.imzalandi, undefined);
});

test("fetchOfacEvm replaces the list (delistings apply); truncated or failing source falls back to the bundle", async () => {
  const many = Array.from({ length: 60 }, (_, i) => "0x" + (i + 1).toString(16).padStart(40, "0"));
  const ok = async (u) => u.endsWith("_ETH.txt") ? new Response(many.join("\n") + "\nbc1qnotevm\n") : new Response("", { status: 404 });
  const l = await fetchOfacEvm({ fetch: ok });
  assert.equal(l.addresses.size, 60); assert.equal(l.addresses.has(SDN), false);
  await assert.rejects(fetchOfacEvm({ fetch: async () => new Response("0x" + "1".repeat(40)) }), /truncated/);
  const fb = await loadOfacList({ fetch: async () => { throw new Error("offline"); } });
  assert.equal(fb.stale, true); assert.equal(fb.addresses.has(SDN), true); assert.match(fb.error, /offline/);
});
