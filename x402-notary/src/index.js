import { GUNLUK, GUNLUK_DENEME } from "./zeka.js";
import { TOOL_MANIFESTS } from "./manifests.js";
// Cloudflare Workers girişi. Gizli değişken: SERVICE_PRIVATE_KEY (yalnızca küçük bakiyeli hizmet cüzdanı).
import { base } from "viem/chains";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { createFacilitatorConfig } from "@coinbase/x402";
import { uygulamaKur } from "./app.js"; import { destekSakla } from "./odeme-liste.js";
import { BASE_LP } from "./lplock.js";
export { Ziyaret } from "./ziyaret.js";
export { Kasa } from "./kasa.js";
export { Ajanda } from "./ajanda.js";
export { Meydan } from "./meydan.js";
export { Ev } from "./ev.js";
export { Depo } from "./depo.js";
export { Dukkan } from "./dukkan.js";
export { Aile } from "./evlilik.js";
export { Mac } from "./mac.js"; export { Giris } from "./giris.js"; import { girisYol } from "./giris.js"; import { macYol } from "./mac.js"; import { artikIzle, izle } from "./bosalt.js"; export { Ring } from "./ring.js"; import { ringYol, ringSaat } from "./ring.js";
import { depoKv } from "./depo.js"; import { yonlendir, Sure } from "./islemci.js";

/** WATCH_KV yerine Durable Object deposu: KV'nin günlük 1.000 yazma sınırı hizmetleri durduruyordu. */
const ortam = (env) => (env.DEPO && env.WATCH_KV ? Object.create(env, { WATCH_KV: { value: depoKv(env.DEPO, env.WATCH_KV), enumerable: true } }) : env);

const BASE = {
  noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc",
  noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514",
  usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80",
  quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a",
  router02: "0x2626664c2603336E57B271c5C0b26F421741e481",
};

// Her istek kendi istemcilerini kurar: Workers'ta istekler arası paylaşılan bekleyen G/Ç takılmaya yol açar.
function kur(env, url) {
  let onbellek;
  if (!env.SERVICE_PRIVATE_KEY) throw new Error("SERVICE_PRIVATE_KEY secret is not set");
  onbellek = uygulamaKur({
    // Cloudflare Workers AI (src/zeka.js): ücretsiz günlük kota; ayrıca kendi günlük üst sınırımız var, böylece ücretli plana geçilse bile gider sınırlı kalır.
    yapay: env.AI ? { run: (m, g) => env.AI.run(m, g), hak: async (deneme) => { if (!env.ZIYARET) return false; const r = await env.ZIYARET.get(env.ZIYARET.idFromName("hepsi")).fetch("https://z/sinir", { method: "POST", body: JSON.stringify({ L: [["yapay", null, GUNLUK], ...(deneme ? [["yapay-deneme", null, GUNLUK_DENEME]] : [])] }) }); return (await r.json()).ok; } } : null,
    chain: base,
    network: "eip155:8453",
    rpcUrl: (env.RPC_URL ? [env.RPC_URL] : []).concat([
      "https://base-rpc.publicnode.com",
      "https://base.drpc.org",
      "https://mainnet.base.org",
      "https://1rpc.io/base",
      "https://base.llamarpc.com",
    ]),
    privateKey: env.SERVICE_PRIVATE_KEY.startsWith("0x") ? env.SERVICE_PRIVATE_KEY : "0x" + env.SERVICE_PRIVATE_KEY,
    // Coinbase (CDP) anahtarları girilmişse Coinbase'in ödeme onayı kullanılır (Bazaar kataloğuna giriş bunu ister); yoksa PayAI.
    // Kabul edilen ödemelerin listesi saklanır: onaylayıcı bir an cevap vermezse müşteri geri çevrilmez (src/odeme-liste.js).
    facilitator: env.CDP_API_KEY_ID && env.CDP_API_KEY_SECRET
      ? destekSakla(new HTTPFacilitatorClient(createFacilitatorConfig(env.CDP_API_KEY_ID, env.CDP_API_KEY_SECRET)), env.WATCH_KV, { ad: "cdp" })
      : destekSakla(new HTTPFacilitatorClient({ url: env.FACILITATOR_URL || "https://facilitator.payai.network" }), env.WATCH_KV, { ad: "payai" }),
    facilitatorName: env.CDP_API_KEY_ID && env.CDP_API_KEY_SECRET ? "coinbase-cdp" : "payai",
    price: env.PRICE || "$0.02",
    adres: BASE,
    lp: BASE_LP,
    lpPrice: env.LP_PRICE || "$0.01",
    watchPrice: env.WATCH_PRICE || "$0.05",
    tokenCheckPrice: env.TOKEN_CHECK_PRICE || "$0.01",
    holderMinAgi: env.HOLDER_MIN_AGI || "1000000",
    holderDaily: env.HOLDER_DAILY || "200",
    holdMinAgi: env.HOLD_MIN_AGI || "100000",
    holdShare: env.HOLD_SHARE || "10",
    liteDaily: env.LITE_DAILY || "20",
    dataPrice: env.DATA_PRICE || "$0.001",
    holderDataDaily: env.HOLDER_DATA_DAILY || "2000",
    txCheckPrice: env.TX_CHECK_PRICE || "$0.01",
    exitCheckPrice: env.EXIT_CHECK_PRICE || "$0.02",
    exitGuardPrice: env.EXIT_GUARD_PRICE || "$3",
    contactEmail: env.CONTACT_EMAIL || "hello@agichainai.com",
    hediye: env.HEDIYE_ADDRESS || null, // HediyeDagitici (AGI promotional gift); unset = gift off
    projeCuzdanlari: ["0x0F3A5d0f1977c2b3863a6903eD18568C55700426", "0xd92c9311941e486a1cE7Ef7f33e5Eb6ae67159d7", "0x3FdF54A1D7379Ab484AFdc1Fb3574F67BcC7CaAD", "0xB4D2dBa940336B131a067c4093B1e7Bc845106CD"],
    gelirCuzdani: env.PAY_TO || null, // founder wallet: x402 payments on Base go straight there (services that spend first keep the service wallet)
    yukleme: env.TOPUP === "on", bitcoinPayTo: env.BTC_PAY_TO || null, // prepaid balance in BTC/ETH/SOL/USDC/USDT (src/kasa.js)
    solanaRpc: /^https:\/\//.test(env.SOLANA_RPC_URL || "") ? env.SOLANA_RPC_URL : null, // secret: our own Solana server; opens Solana top-ups
    solanaPayTo: env.SOLANA_PAY_TO || null, // Solana address for USDC x402 payments; unset = Base only
    duelloFabrika: env.DUEL_FACTORY || null, // DuelFactory on Base (duel-contracts/); unset until it is deployed
    bond: env.BOND_ADDRESS || null, // VerdictBond contract on Base; unset until it is deployed
    bondMaxAgi: env.BOND_MAX_AGI || "50000",
    toolManifests: TOOL_MANIFESTS,
    publicUrl: env.PUBLIC_URL || new URL(url).origin,
    erc8004AgentId: env.ERC8004_AGENT_ID || "1240547",
  });
  return onbellek;
}

/** Ağır isteklerin çalıştığı nesne: aynı uygulama, daha uzun işlemci süresi. Veri saklamaz (src/islemci.js). */
artikIzle();
export class Islemci {
  constructor(state, env) { this.state = state; this.env = ortam(env); this.sure = new Sure(state.storage); }
  async fetch(request) {
    const y = new URL(request.url).pathname; if (y === "/__sure") return Response.json(await this.sure.oku());
    return this.sure.say(y.split("/").slice(0, 3).join("/").slice(0, 40), () => this.isle(request));
  }
  async isle(request) {
    try { return await izle(async (arka) => { const r = await kur(this.env, request.url).app.fetch(request, this.env, { waitUntil: arka, passThroughOnException() {} }); return !r.body || /event-stream/.test(r.headers.get("content-type") || "") ? r : new Response(await r.arrayBuffer(), r); }, (p) => this.state.waitUntil(p), (x) => this.sure.birak(x)); }
    catch (e) { console.error("ISLEMCI_IC", String(e?.message || e).slice(0, 160)); return Response.json({ error: "temporarily unavailable", code: "temporarily_unavailable", retryable: true }, { status: 503 }); }
  }
}

export default {
  async fetch(request, env, ctx) {
    env = ortam(env);
    try {
      const mac = (await macYol(request, env)) || (await girisYol(request, env)) || (await ringYol(request, env)); if (mac) return mac;
      return await yonlendir(request, env, (r) => kur(env, r.url).app.fetch(r, env, ctx));
    } catch (e) {
      return new Response(JSON.stringify({ error: "service not configured" }), { status: 503, headers: { "content-type": "application/json" } });
    }
  },
  // Cron (10 dakikada bir): Exit Guard her seferinde, LP izlemeleri yarım saatte bir taranır.
  async scheduled(_event, env, ctx) {
    env = ortam(env);
    if (!env.WATCH_KV) return;
    const u = env.PUBLIC_URL || "https://agichainai-notary.aslanklc04.workers.dev";
    const dk = new Date(_event.scheduledTime || Date.now()).getUTCMinutes();
    ctx.waitUntil(kur(env, u).tara(env.WATCH_KV, { lp: dk < 10 || (dk >= 30 && dk < 40) }).then((r) => console.log("WATCH_SCAN", JSON.stringify(r))));
    if (env.RING) ctx.waitUntil(ringSaat(env, _event.scheduledTime || Date.now()).then((r) => r && console.log("RING", JSON.stringify(r))).catch((e) => console.log("RING_ERR", String(e).slice(0, 200))));
    // Verified Seller: certificates due for their ~weekly delivery re-test (at most 5 per hourly run).
    if (dk < 10) ctx.waitUntil(kur(env, u).dogYenile(env.WATCH_KV).then((r) => console.log("VERIFY_RETEST", JSON.stringify(r).slice(0, 500))).catch((e) => console.log("VERIFY_RETEST_ERR", String(e))));
    if (env.MEYDAN) ctx.waitUntil(kur(env, u).sosyalTara(env, { gunluk: dk < 30 && new Date(_event.scheduledTime || Date.now()).getUTCHours() >= 15 }).then((r) => console.log("SOCIAL", JSON.stringify(r).slice(0, 300))).catch((e) => console.log("SOCIAL_ERR", String(e).slice(0, 200))));
    // One-time live self-test of the delivery-guaranteed router (runs once, then a KV marker stops it).
    ctx.waitUntil(kur(env, u).rotaOzTest(env.WATCH_KV).then((r) => console.log("ROUTE_SELFTEST_RUN", JSON.stringify(r).slice(0, 500))).catch((e) => console.log("ROUTE_SELFTEST_ERR", String(e))));
  },
};
