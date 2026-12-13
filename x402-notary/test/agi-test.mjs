// POST /compress (Süzgeç, barındırılan) uçtan uca, Worker uygulaması içinde: sahte facilitator. Zincire/ağa gitmez, para harcamaz.
import assert from "node:assert";
import { base } from "viem/chains";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";
import { GOREVLER } from "../src/yonlendirici-katalog.js";

const KOK = "https://route.test";
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

const kur = (davranis) => {
  const sayac = { verify: 0, settle: 0, saticiImza: {} };
  const fac = {
    getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: [], signers: {} }),
    verify: async () => { sayac.verify++; return { isValid: true, payer: "0x0000000000000000000000000000000000000abc" }; },
    settle: async (p) => { sayac.settle++; sayac.sonSettleExt = p?.extensions; return { success: true, transaction: "0x" + "cd".repeat(32), network: "eip155:8453", payer: "0x0000000000000000000000000000000000000abc" }; },
  };
  const saticilar = Object.values(GOREVLER).flatMap((g) => g.saticilar);
  const saticiFetch = async (istek) => {
    const u = new URL(istek.url);
    const s = saticilar.find((x) => { const [url] = x.istek({ query: "q", url: "https://example.com", symbol: "ETH" }); return new URL(url).origin + new URL(url).pathname === u.origin + u.pathname; });
    if (!s) return json({ error: "unknown" }, 404);
    const d = davranis[s.id] || "ok";
    if (istek.headers.get("PAYMENT-SIGNATURE")) {
      sayac.saticiImza[s.id] = (sayac.saticiImza[s.id] || 0) + 1;
      if (d === "hata") return json({ error: "upstream down" }, 500);
      if (d === "bos") return json({ results: [] });
      return json({ usd: 3120.5, symbol: "ETH", results: [{ title: "t", url: "https://x.org", snippet: "s" }], markdown: "# Example Domain\n\nThis domain is for use in examples." });
    }
    const amount = d === "sisir" ? String(s.fiyat * 10n) : String(s.fiyat);
    const pr = { x402Version: 2, resource: { url: istek.url, description: "", mimeType: "application/json" }, accepts: [{ scheme: "exact", network: "eip155:8453", amount, asset: USDC, payTo: s.payTo, maxTimeoutSeconds: 60, extra: { name: "USD Coin", version: "2" } }] };
    return new Response("{}", { status: 402, headers: { "PAYMENT-REQUIRED": Buffer.from(JSON.stringify(pr)).toString("base64") } });
  };
  const app = uygulamaKur({
    chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"],
    privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
    facilitator: fac, facilitatorName: "test", price: "$0.02",
    adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: USDC, agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
    lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001",
    txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK, saticiFetch,
  }).app;
  const m = new Map(); const env = { WATCH_KV: { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } } };
  const al = (yol, govde, odeme) => app.fetch(new Request(KOK + yol, { method: govde ? "POST" : "GET", headers: { "content-type": "application/json", ...(odeme ? { "PAYMENT-SIGNATURE": odeme } : {}) }, body: govde ? JSON.stringify(govde) : undefined }), env);
  return { al, sayac, kv: m, raw: (q) => app.fetch(q, env) };
};
const ODEME = Buffer.from(JSON.stringify({ x402Version: 2, accepted: { scheme: "exact", network: "eip155:8453" }, payload: { signature: "0x00", authorization: { from: "0x0000000000000000000000000000000000000abc" } } })).toString("base64");



import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme as IstemciSemasi } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";
{
  const { al, sayac, raw } = kur({});
  const r = await al("/x402/agi-test");
  assert.equal(r.status, 402);
  const pr = JSON.parse(Buffer.from(r.headers.get("PAYMENT-REQUIRED"), "base64").toString());
  const a = pr.accepts[0];
  assert.equal(a.asset.toLowerCase(), "0x77c444d787400be0dce69626ef1234ce7e0cee80"); assert.equal(a.amount, "100000000000000000000"); assert.equal(a.extra.assetTransferMethod, "permit2");
  ok("GET /x402/agi-test → 402: 100 AGI, Permit2");
  const hesap = privateKeyToAccount("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
  const signer = { address: hesap.address, signTypedData: (m) => hesap.signTypedData(m) };
  const f = wrapFetchWithPaymentFromConfig((input, init) => raw(new Request(input, init)), { schemes: [{ network: "eip155:8453", client: new IstemciSemasi(signer) }], spendControls: { allowedAssets: [{ network: "eip155:8453", asset: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", maxAmountPerPayment: "100000000000000000000" }] } });
  let g, st;
  try { const res = await f("https://route.test/x402/agi-test", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }); st = res.status; g = await res.json(); } catch (e) { g = { clientError: e.message }; }
  console.log("  client result:", st, JSON.stringify(g).slice(0, 200));
  assert.equal(sayac.settle, 0, "settle must never be called");
  if (!g.clientError) { assert.equal(g.settled, false); assert.equal(g.stage, "verify"); assert.equal(sayac.verify, 1); }
  ok("imzalı deneme: yalnızca verify, settle hiç çağrılmadı");
}
console.log(`agi-test: ${n}/${n} ok`);
