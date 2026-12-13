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
  return { al, sayac, kv: m };
};
const ODEME = Buffer.from(JSON.stringify({ x402Version: 2, accepted: { scheme: "exact", network: "eip155:8453" }, payload: { signature: "0x00", authorization: { from: "0x0000000000000000000000000000000000000abc" } } })).toString("base64");


const SAYFA = "<html><head><title>Acme pricing</title><style>.x{color:red}</style><script>var t=1</script></head><body><nav>Home | Docs | Blog</nav>"
  + Array.from({ length: 120 }, (_, i) => `<h2>Section ${i}</h2><p>Lorem ipsum dolor sit amet ${i}, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore.</p>`).join("")
  + "<h2>Pricing</h2><p>The Pro plan costs 49 dollars per month and includes 10 seats.</p><footer>© Acme</footer></body></html>";
const SATIRLAR = Array.from({ length: 400 }, (_, i) => ({ id: i, status: i % 4 === 0 ? "open" : "closed", amount: i }));

{
  const { al, sayac } = kur({});
  const r = await al("/compress", { content: SAYFA });
  assert.equal(r.status, 402);
  const pr = JSON.parse(Buffer.from(r.headers.get("PAYMENT-REQUIRED"), "base64").toString());
  assert.equal(pr.accepts[0].amount, "10000");
  assert.ok(pr.extensions?.bazaar?.info?.input, "402 Bazaar bilgisi taşımalı");
  const g = await r.json(); assert.equal(g.holderAccess.header, "AGI-HOLDER"); assert.equal(g.holderAccess.dailyLimit, 25);
  assert.equal(sayac.verify, 0);
  ok("ödemesiz POST /compress → 402, 10000 = 0,01 $, Bazaar bilgisi ve AGI geçişi yolu (günde 25)");
}
{
  const { al, sayac, kv } = kur({});
  const r = await al("/compress", { content: SAYFA, focus: "pro plan price" }, ODEME);
  const g = await r.json();
  assert.equal(r.status, 200, JSON.stringify(g));
  assert.match(g.content, /49 dollars per month/); assert.ok(!/<script|var t=1/.test(g.content));
  assert.ok(g.tokens.delivered < g.tokens.raw / 5, JSON.stringify(g.tokens));
  assert.ok(!/h_[A-Za-z0-9_-]{20,}/.test(g.content), "barındırılan modda saklanmayan handle gösterilmemeli");
  assert.equal(sayac.verify, 1); assert.equal(sayac.settle, 1); assert.equal(g.payment.transaction, "0x" + "cd".repeat(32));
  assert.ok(![...kv.values()].some((v) => String(v).includes("Lorem ipsum")), "içerik KV'ye yazılmamalı");
  ok("ödemeli çağrı: odak cevabı korur (49 $), script/nav atılır, token 5x+ azalır, 1 doğrulama + 1 tahsilat, içerik saklanmaz");
}
{
  const { al, sayac } = kur({});
  const r = await al("/compress", { content: JSON.stringify(SATIRLAR), query: { op: "table", where: [{ field: "status", op: "eq", value: "open" }], aggs: [{ fn: "count" }, { fn: "sum", field: "amount" }] } }, ODEME);
  const g = await r.json();
  assert.equal(r.status, 200, JSON.stringify(g));
  const beklenen = SATIRLAR.filter((x) => x.status === "open");
  const q = JSON.parse(g.content);
  assert.equal(q.rows[0].count, beklenen.length); assert.equal(q.rows[0].sum_amount, beklenen.reduce((s, x) => s + x.amount, 0));
  assert.equal(g.engine, "query:table"); assert.equal(sayac.settle, 1);
  ok("query table: 400 kayıtta open sayısı ve toplamı düz JS ile aynı (" + beklenen.length + ")");
}
{
  const { al, sayac } = kur({});
  for (const [govde, desen] of [[{}, /content/], [{ content: "x".repeat(200_001) }, /limit is 200000/], [{ content: "a b c", budget: 50 }, /budget/], [{ content: "[1,2]", query: { op: "rm" } }, /query.op/], [{ content: JSON.stringify(SATIRLAR), query: { op: "table", groupBy: 5 } }, /wrong shape/], [{ content: "abc", query: { op: "grep", pattern: "(", regex: true } }, /bad regex/]]) {
    const r = await al("/compress", govde, ODEME); const g = await r.json();
    assert.equal(r.status, 400, JSON.stringify(g)); assert.match(g.error, desen); assert.match(g.error, /nothing was charged/);
  }
  const buyuk = await al("/compress", { content: "y".repeat(900_000) }, ODEME); assert.equal(buyuk.status, 413);
  assert.equal(sayac.settle, 0);
  ok("çok büyük gövde ayrıştırılmadan 413; geçersiz girdi (boş, 200k üstü, bütçe, bilinmeyen op, bozuk tablo/regex) → 400, hiç tahsilat yok");
}
{
  const { al } = kur({});
  assert.equal((await al("/compress")).status, 405);
  const oa = await (await al("/openapi.json")).json(); assert.ok(oa.paths["/compress"]?.post, "openapi /compress");
  const llms = await (await al("/llms.txt")).text(); assert.match(llms, /\/compress/);
  const wk = await (await al("/.well-known/x402")).json(); assert.ok(wk.resources.some((u) => u.endsWith("/compress")));
  const sup = await (await al("/x402/supported")).json(); assert.equal(sup.kinds[0].scheme, "exact");
  const fav = await al("/favicon.ico"); assert.equal(fav.status, 301); assert.match(fav.headers.get("location"), /agi-token-256\.png$/);
  ok("GET /compress → 405; openapi, llms.txt ve .well-known/x402 /compress'i listeler; /favicon.ico simgeye yönlendirir");
}
console.log(`suzgec-worker: ${n}/${n} ok`);
