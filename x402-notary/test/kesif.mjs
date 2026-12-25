// Keşif uyumluluğu: /openapi.json, x402scan/AgentCash keşif profili v1'e (OpenAPI-first) uyuyor mu ve
// ilan edilen fiyat, canlı 402'nin istediği tutarla aynı mı? Zincire gitmez: sahte kolaylaştırıcı, yerel istekler.
// Kaynak: @agentcash/discovery 1.7.5 docs/SPECIFICATION.md (§5 keşif sırası, §6 zorunlu alanlar, §7 ödeme bilgisi, §8 rehber).
import assert from "node:assert";
import { base } from "viem/chains";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";

const fac = {
  getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }),
  verify: async () => ({ isValid: false, invalidReason: "test" }),
  settle: async () => ({ success: false, errorReason: "test" }),
};
const KOK = "https://kesif.test";
const kur = (ek = {}) => uygulamaKur({
  chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"],
  privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  facilitator: fac, facilitatorName: "test", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001",
  txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK, ...ek,
}).app;

let gecen = 0, kalan = 0;
const k = async (ad, fn) => { try { await fn(); gecen++; console.log("  ✔ " + ad); } catch (e) { kalan++; console.log("  ✘ " + ad + "\n      " + String(e.message).split("\n")[0]); } };
const al = async (app, yol, init) => app.fetch(new Request(KOK + yol, init));

console.log("Keşif uyumluluğu (OpenAPI-first):");
const app = kur();
const oa = await (await al(app, "/openapi.json")).json();
const islemler = Object.entries(oa.paths).flatMap(([yol, m]) => Object.entries(m).map(([y, op]) => ({ yol, yontem: y.toUpperCase(), op })));
const ucretli = islemler.filter((i) => i.op["x-payment-info"]);

await k("Zorunlu üst alanlar: openapi, info.title, info.version, paths", async () => {
  assert.ok(oa.openapi && oa.info?.title && oa.info?.version && Object.keys(oa.paths).length);
});
await k("Her işlemde summary/description, responses ve açık bir security bildirimi var (§6)", async () => {
  const eksik = islemler.filter((i) => !(i.op.summary || i.op.description) || !i.op.responses || !Array.isArray(i.op.security ?? oa.security)).map((i) => i.yontem + " " + i.yol);
  assert.deepEqual(eksik, [], "security eksik: " + eksik.join(", "));
});
await k("x-payment-info yapısal biçimde: protocols = [{x402:{}}], price.mode fixed + amount (§7)", async () => {
  for (const i of ucretli) {
    const p = i.op["x-payment-info"];
    assert.ok(Array.isArray(p.protocols) && p.protocols.every((x) => x && typeof x === "object" && "x402" in x), i.yol + ": protocols " + JSON.stringify(p.protocols));
    assert.equal(p.price.currency, "USD");
    if (p.price.mode === "dynamic") { assert.match(p.price.min, /^\d+(\.\d+)?$/, i.yol); assert.match(p.price.max, /^\d+(\.\d+)?$/, i.yol); continue; } // §7: dynamic SHOULD give min/max
    assert.equal(p.price.mode, "fixed"); assert.match(p.price.amount, /^\d+(\.\d+)?$/);
  }
});
await k("Ücretli her işlemin 402 yanıtı belgelenmiş; POST'larda istek şeması var (yoksa 'non-invocable')", async () => {
  for (const i of ucretli) {
    assert.ok(i.op.responses["402"], i.yol + " 402 yok");
    if (i.yontem === "POST") assert.ok(i.op.requestBody?.content?.["application/json"]?.schema, i.yol + " şema yok");
  }
});
await k("Ücretli uçların hepsi OpenAPI'de (canlı uygulamadaki ücretli rotalar eksiksiz)", async () => {
  const ilan = new Set(ucretli.map((i) => i.yontem + " " + i.yol));
  for (const g of ["GET /lp-lock", "GET /token-check", "GET /base/gas", "GET /base/price", "GET /base/balance", "POST /tx-check", "GET /exit-check", "POST /exit-guard", "POST /lp-watch", "POST /notarize"]) assert.ok(ilan.has(g), g + " eksik");
});
await k("Canlı 402 ile ilan edilen fiyat aynı; başlık base64, x402Version 2, amount/maxTimeoutSeconds/resource doğru", async () => {
  const govde = { "/tx-check": { from: "0x0000000000000000000000000000000000000001", to: "0x0000000000000000000000000000000000000002" }, "/lp-watch": { token: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", webhook: "https://example.com/h" }, "/exit-guard": { wallet: "0x0000000000000000000000000000000000000001", webhook: "https://example.com/h" } };
  const sorgu = { "/quick/find": "?q=weather", "/quick/agent-check": "?q=example.com", "/quick/token-check": "?token=0x77c444d787400be0DCE69626ef1234ce7E0CEE80", "/lp-lock": "?token=0x77c444d787400be0DCE69626ef1234ce7E0CEE80", "/token-check": "?token=0x77c444d787400be0DCE69626ef1234ce7E0CEE80", "/base/price": "?token=0x77c444d787400be0DCE69626ef1234ce7E0CEE80", "/base/balance": "?address=0x0000000000000000000000000000000000000001", "/exit-check": "?wallet=0x0000000000000000000000000000000000000001" };
  for (const i of ucretli.filter((x) => x.op["x-payment-info"].price.mode === "fixed")) {
    const r = await al(app, i.yol + (sorgu[i.yol] || ""), i.yontem === "POST" ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde[i.yol] || {}) } : undefined);
    assert.equal(r.status, 402, i.yol);
    const b = await r.json();
    const h = JSON.parse(Buffer.from(r.headers.get("PAYMENT-REQUIRED"), "base64").toString());
    assert.equal(h.x402Version, 2); assert.equal(b.x402Version, 2);
    assert.equal(new URL(b.resource.url).pathname, i.yol);
    const a = b.accepts[0];
    assert.ok(a.amount && a.maxTimeoutSeconds > 0, i.yol);
    const ilan = Math.round(Number(i.op["x-payment-info"].price.amount) * 1e6);
    assert.equal(Number(a.amount), ilan, `${i.yol}: OpenAPI ${i.op["x-payment-info"].price.amount} $ ama 402 ${Number(a.amount) / 1e6} $`);
  }
});
await k("Fiyat ortam değişkeniyle değişince OpenAPI de değişir (sabit yazılmış fiyat yok)", async () => {
  const a2 = kur({ txCheckPrice: "$0.03", exitCheckPrice: "$0.05", exitGuardPrice: "$4" });
  const o2 = await (await al(a2, "/openapi.json")).json();
  assert.equal(o2.paths["/tx-check"].post["x-payment-info"].price.amount, "0.03");
  assert.equal(o2.paths["/exit-check"].get["x-payment-info"].price.amount, "0.05");
  assert.equal(o2.paths["/exit-guard"].post["x-payment-info"].price.amount, "4");
});
await k("Ücretsiz lite uçları security: [] ve ödeme bilgisi olmadan ilan edilir (auth hint: unprotected)", async () => {
  for (const [y, m] of [["/tx-check/lite", "post"], ["/token-check/lite", "get"], ["/exit-check/lite", "get"]]) {
    const op = oa.paths[y]?.[m]; assert.ok(op, y); assert.deepEqual(op.security, []); assert.ok(!op["x-payment-info"]);
  }
});
await k("Rehber: x-agentcash-guidance.llmsTxtUrl → /llms.txt (text/plain, kısa, fiyatlar canlı)", async () => {
  const u = oa["x-agentcash-guidance"]?.llmsTxtUrl; assert.equal(u, KOK + "/llms.txt");
  const r = await al(app, "/llms.txt"); assert.equal(r.status, 200); assert.match(r.headers.get("content-type"), /text\/plain/);
  const t = await r.text(); assert.ok(t.length < 11000, "uzun: " + t.length); // 1.28: şirket verisi ve MCP satırları eklendi
  assert.match(t, /\/tx-check/); assert.match(t, /\$0\.01/); assert.match(t, /\/openapi\.json/);
});
await k("llms.txt: VerdictBond güvencesi yalnızca BOND ayarlıysa anlatılır", async () => {
  const t0 = await (await al(app, "/llms.txt")).text();
  assert.doesNotMatch(t0, /VerdictBond/);
  const t1 = await (await al(kur({ bond: "0x19fcb6079a1bce3dad685ed26a0ac71b09d40b37" }), "/llms.txt")).text();
  assert.match(t1, /## Guarantee/); assert.match(t1, /0x19fcb6079a1bce3dad685ed26a0ac71b09d40b37/); assert.match(t1, /not insurance/);
  assert.ok(t1.length < 11200); // llms.txt 1.20–1.23 ile ~6,7 bin karaktere çıktı (yeni ürünler); bütçe 8 bin
});
await k("İletişim e-postası yalnızca ayarlanınca yayınlanır (CONTACT_EMAIL)", async () => {
  assert.equal(oa.info.contact?.email, undefined);
  const o2 = await (await al(kur({ contactEmail: "ops@example.com" }), "/openapi.json")).json();
  assert.equal(o2.info.contact.email, "ops@example.com");
});
await k("Eski /.well-known/x402: yalnızca ücretli kaynaklar, yanlış 'POST {hash}' talimatı yok, OpenAPI'ye işaret eder", async () => {
  const w = await (await al(app, "/.well-known/x402")).json();
  const ilan = new Set(ucretli.map((i) => KOK + i.yol));
  for (const r of w.resources) assert.ok(ilan.has(r), r + " OpenAPI'de ücretli değil");
  assert.ok(!/POST JSON \{hash/.test(w.instructions || ""), "talimat yalnızca noteri anlatıyor");
  assert.equal(w.openapi, KOK + "/openapi.json");
});
await k("Başlık bilgisi: info.description tüm servisi anlatır (yalnızca noter değil)", async () => {
  assert.match(oa.info.description, /tx-check|transaction/i); assert.match(oa.info.title, /AGIChainAI/);
});

await k("Huni sayacı: ödemesiz çağrının 402'si ve llms.txt sayılır, /funnel kişisel veri vermez", async () => {
  const kvm = new Map(); const env = { WATCH_KV: { get: async (x) => kvm.get(x) ?? null, put: async (x, v) => kvm.set(x, v) } };
  const r402 = await app.fetch(new Request(KOK + "/base/gas", { headers: { "user-agent": "some-agent/1.0" } }), env);
  assert.equal(r402.status, 402);
  await app.fetch(new Request(KOK + "/llms.txt"), env);
  await app.fetch(new Request(KOK + "/base/gas", { headers: { "user-agent": "agichainai-live-check/1" } }), env);
  const f = await (await app.fetch(new Request(KOK + "/funnel"), env)).json();
  assert.equal(f.days[0].steps.paywall402, 1); assert.equal(f.days[0].steps.discovery, 1); assert.equal(f.days[0].ownLiveCheck.paywall402, 1);
  assert.ok(!/some-agent/.test(JSON.stringify(f)));
});

console.log(`\n${gecen} geçti, ${kalan} kaldı`);
process.exit(kalan ? 1 : 0);
