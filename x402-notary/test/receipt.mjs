// Kanıtlı karar makbuzları: zincir gerekmez.
import assert from "node:assert";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { makbuzOlustur, makbuzDogrula, kararKaydet, kararIstatistik, kararliJson, sonucOzeti } from "../src/receipt.js";
const hesap = privateKeyToAccount(generatePrivateKey()), baska = privateKeyToAccount(generatePrivateKey());
const m = new Map(); const kv = { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
let n = 0; const k = async (ad, f) => { await f(); n++; console.log("  ✔ " + ad); };
const sonuc = { verdict: "BLOCK", findings: [{ level: "BLOCK", code: "APPROVE_TO_NON_CONTRACT", detail: "x" }], balanceChanges: [] };
const istek = { from: "0x1", to: "0x2", data: "0x095ea7b3" };
let r;
await k("kararlı JSON anahtar sırasından bağımsız", async () => { assert.equal(kararliJson({ b: 1, a: [2n, { d: 1, c: 2 }] }), kararliJson({ a: [2n, { c: 2, d: 1 }], b: 1 })); });
await k("makbuz imzalanır ve doğrulanır; sonuç özeti tutar", async () => {
  r = await makbuzOlustur(hesap, "tx-check", istek, sonuc);
  assert.equal(r.verdict, "BLOCK"); assert.deepEqual(r.codes, ["APPROVE_TO_NON_CONTRACT"]);
  const d = await makbuzDogrula(r, hesap.address); assert.equal(d.valid, true, d.reason);
  assert.equal(r.resultHash, sonucOzeti(sonuc));
});
await k("karar değiştirilirse geçersiz", async () => { const d = await makbuzDogrula({ ...r, verdict: "ALLOW" }, hesap.address); assert.equal(d.valid, false); assert.match(d.reason, /altered/); });
await k("başka bir cüzdanın imzaladığı makbuz reddedilir", async () => { const s = await makbuzOlustur(baska, "tx-check", istek, sonuc); const d = await makbuzDogrula(s, hesap.address); assert.equal(d.valid, false); assert.match(d.reason, /different address/); });
await k("imza değiştirilirse geçersiz", async () => { const d = await makbuzDogrula({ ...r, signature: r.signature.slice(0, -2) + (r.signature.endsWith("1b") ? "1c" : "1b") }, hesap.address); assert.equal(d.valid, false); });
await k("açık kayıt: sayaçlar ve günlük sayım", async () => {
  await kararKaydet(kv, r, "0xPAYER"); await kararKaydet(kv, r, "0xPAYER"); await kararKaydet(kv, await makbuzOlustur(hesap, "token-check", { token: "0x3" }, { verdict: "SAFE", risks: [] }));
  const s = await kararIstatistik(kv);
  assert.equal(s.total, 2); assert.equal(s.byService["tx-check"].BLOCK, 1); assert.equal(s.byService["token-check"].SAFE, 1); assert.equal(s.daily[0].receipts, 2);
  assert.ok(m.has("r:" + r.receiptHash)); assert.equal(JSON.parse(m.get("r:" + r.receiptHash)).paidBy, "0xPAYER");
});
console.log(`receipt: ${n}/6`);
