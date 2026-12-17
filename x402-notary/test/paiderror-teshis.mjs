// paidError teşhisi: 1.11.0 sayacında "paidError" hangi isteklerden doğar? Her ücretli yol için tipik istek
// türlerini (yanlış yöntem, boş gövde, bozuk/v1/v2 ödeme başlığı, RPC çökmesi, facilitator çökmesi) yerelde dener
// ve huniSinifi sonucunu yazar. Zincire ve ağa gitmez: RPC 127.0.0.1:1 (her okuma hata verir), sahte facilitator.
import assert from "node:assert";
import { base } from "viem/chains";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";
import { huniSinifi } from "../src/huni.js";

const KOK = "https://t.test";
const fac = (bozuk = false) => ({
  getSupported: async () => { if (bozuk) throw new Error("facilitator down"); return { kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }; },
  verify: async () => ({ isValid: false, invalidReason: "invalid_exact_evm_payload_signature" }),
  settle: async () => ({ success: false, errorReason: "test" }),
});
const kur = (f) => uygulamaKur({
  chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"],
  privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  facilitator: f, facilitatorName: "test", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001",
  txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK,
}).app;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64");
const T = "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", W = "0x0000000000000000000000000000000000000001";
const v2 = b64({ x402Version: 2, accepted: { scheme: "exact", network: "eip155:8453" }, payload: { signature: "0x00", authorization: { from: W, to: W, value: "10000", validAfter: "0", validBefore: "9999999999", nonce: "0x" + "0".repeat(64) } } });
const v1 = b64({ x402Version: 1, scheme: "exact", network: "base", payload: { signature: "0x00", authorization: { from: W, to: W, value: "10000", validAfter: "0", validBefore: "9999999999", nonce: "0x" + "0".repeat(64) } } });

const durumlar = [
  ["GET /tx-check (crawler)", "GET", "/tx-check"],
  ["HEAD /notarize", "HEAD", "/notarize"],
  ["GET /lp-watch", "GET", "/lp-watch"],
  ["GET /exit-guard", "GET", "/exit-guard"],
  ["POST /tx-check boş (402 beklenir)", "POST", "/tx-check", {}],
  ["GET /lp-lock token yok", "GET", "/lp-lock"],
  ["GET /lp-lock + çöp başlık", "GET", "/lp-lock?token=" + T, null, { "PAYMENT-SIGNATURE": "garbage" }],
  ["GET /lp-lock + v2 başlık, RPC çökük", "GET", "/lp-lock?token=" + T, null, { "PAYMENT-SIGNATURE": v2 }],
  ["GET /lp-lock + v1 X-PAYMENT, RPC çökük", "GET", "/lp-lock?token=" + T, null, { "X-PAYMENT": v1 }],
  ["POST /tx-check + v2 başlık, RPC çökük", "POST", "/tx-check", { from: W, to: T, data: "0x", value: "0" }, { "PAYMENT-SIGNATURE": v2 }],
  ["GET /token-check + v2, RPC çökük", "GET", "/token-check?token=" + T, null, { "PAYMENT-SIGNATURE": v2 }],
  ["GET /base/gas + v2, RPC çökük", "GET", "/base/gas", null, { "PAYMENT-SIGNATURE": v2 }],
  ["POST /notarize + v2 geçerli hash, RPC çökük", "POST", "/notarize", { hash: "0x" + "ab".repeat(32) }, { "PAYMENT-SIGNATURE": v2 }],
  ["GET /base/gas başlıksız, facilitator çökük", "GET", "/base/gas", null, {}, true],
  ["GET /lp-lock + v2, facilitator çökük", "GET", "/lp-lock?token=" + T, null, { "PAYMENT-SIGNATURE": v2 }, true],
];

const sonuc = [];
for (const [ad, yontem, yol, govde, basliklar = {}, facBozuk] of durumlar) {
  const app = kur(fac(!!facBozuk));
  const init = { method: yontem, headers: { "user-agent": "teshis/1", ...(govde ? { "content-type": "application/json" } : {}), ...basliklar } };
  if (govde && yontem !== "GET" && yontem !== "HEAD") init.body = JSON.stringify(govde);
  const r = await app.fetch(new Request(KOK + yol, init), {});
  let g = ""; try { const j = await r.clone().json(); g = j.error || j.detail || ""; } catch {}
  const p = yol.split("?")[0];
  const odemeli = !!(basliklar["PAYMENT-SIGNATURE"] || basliklar["X-PAYMENT"]);
  sonuc.push({ ad, durum: r.status, asama: r.headers.get("X-Error-Stage") || "", sinif: huniSinifi({ path: p, status: r.status, odemeli }), not: String(g).slice(0, 70) });
}
if (process.env.TABLO) console.table(sonuc);
const bul = (ad) => sonuc.find((x) => x.ad === ad);
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
// 1.11.0'da paidError ödeme başlığına bakmadan sayılıyordu: GET/HEAD'e 404 alan tarayıcılar "ödeme hatası" görünüyordu.
for (const a of ["HEAD /notarize", "GET /lp-watch", "GET /exit-guard"]) assert.equal(bul(a).sinif, "wrongMethod", a);
ok("POST'a özel ücretli yollara GET/HEAD: 405 wrongMethod (paidError değil)");
for (const a of ["POST /tx-check boş (402 beklenir)", "GET /tx-check (crawler)", "GET /lp-lock token yok"]) assert.equal(bul(a).sinif, "paywall402", a);
ok("ödemesiz yoklamalar 402 paywall402");
for (const a of ["GET /lp-lock + v2 başlık, RPC çökük", "POST /tx-check + v2 başlık, RPC çökük", "GET /token-check + v2, RPC çökük", "GET /base/gas + v2, RPC çökük", "POST /notarize + v2 geçerli hash, RPC çökük"]) { assert.equal(bul(a).durum, 503, a); assert.equal(bul(a).asama, "chain", a); }
ok("RPC çöküşü: 503 + X-Error-Stage chain, 'nothing was charged' (noter artık 500 vermiyor)");
for (const a of ["GET /base/gas başlıksız, facilitator çökük", "GET /lp-lock + v2, facilitator çökük"]) { assert.equal(bul(a).durum, 503, a); assert.equal(bul(a).asama, "facilitator", a); assert.match(bul(a).not, /nothing was charged/); }
ok("facilitator çöküşü: 500 yerine 503 + X-Error-Stage facilitator + lite önerisi");
console.log(`paidError teşhisi: ${n}/4`);
