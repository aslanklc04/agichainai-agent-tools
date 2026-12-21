// Rakip analizi (tek seferlik, salt okuma): token kontrolü satan sellerların müşterileri kim?
// Soru (21 Aralık): ax1 Token Verdict 14 günde 349 müşteri, bizim Token Check 30 günde 1. Müşteriler nereden geliyor:
// Bazaar'da gezinen bağımsız ajanlar mı, yoksa satıcının kendi uygulamasının/tek bir kaynağın fonladığı cüzdanlar mı?
// ÇIKTI YALNIZ TOPLU SAYILAR: ödeyen/fonlayan adresleri yazdırılmaz, dosyaya yazılmaz.
import { readFileSync } from "node:fs";
import { odemeHam } from "./gunluk.mjs";

const HEDEF = {
  ax1: "0x7284d41b5b852f2bd4c99bdf95043d84452d299c",
  keyring: "0x17cd53c04d707ef0dd615ef56c633f02915a7905",
  biz: "0x36fbcbb32e384f147919ffbaa918314d9b0c04b6",
};
const ozet = JSON.parse(readFileSync("../sicil/ozet.json", "utf8"));
const saticilar = new Map(Object.keys(ozet.kayitlar).map((a) => [a.toLowerCase(), {}]));
for (const a of Object.values(HEDEF)) saticilar.set(a, {});
const ham = await odemeHam(saticilar, { gun: 14, sureDk: 40 });

// ödeyen → kaç farklı satıcıya ödedi
const odeyenSatici = new Map();
for (const [s, m] of ham.kayit) for (const o of m.keys()) { const x = odeyenSatici.get(o) || new Set(); x.add(s); odeyenSatici.set(o, x); }
const kova = (n) => (n === 1 ? "yalnız bu" : n <= 5 ? "2-5" : n <= 49 ? "6-49" : "50+ (tarayıcı)");
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };

// Fonlama: ödeyenlere gelen USDC (14 gün) — kaynak sayısı ve en büyük ortak fonlayıcının payı
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", TR = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const hx = (n) => "0x" + n.toString(16), pad = (a) => "0x" + a.slice(2).padStart(64, "0");
async function rpc(method, params) { for (let k = 0; k < 9; k++) { try { const r = await fetch(RPC[k % RPC.length], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(30000) }); const j = await r.json(); if (j.result !== undefined) return j.result; } catch {} await new Promise((r) => setTimeout(r, 400 * (k + 1))); } throw new Error("rpc"); }
async function gelenler(adresler) {
  const N = parseInt(await rpc("eth_blockNumber", []), 16), bas = N - 14 * 43200; const out = [];
  for (let i = 0; i < adresler.length; i += 40) { const g = adresler.slice(i, i + 40); let parca = 9000;
    for (let a = bas; a <= N; ) { const b = Math.min(N, a + parca - 1); try { out.push(...(await rpc("eth_getLogs", [{ address: USDC, topics: [TR, null, g.map(pad)], fromBlock: hx(a), toBlock: hx(b) }]))); a = b + 1; } catch { if (parca > 500) parca = Math.floor(parca / 2); else a = b + 1; } } }
  return out;
}

for (const [ad, s] of Object.entries(HEDEF)) {
  const m = ham.kayit.get(s) || new Map();
  const musteri = [...m.entries()].filter(([o]) => (odeyenSatici.get(o)?.size || 0) < 50);
  const dag = {}; for (const [o] of musteri) { const k = kova(odeyenSatici.get(o).size); dag[k] = (dag[k] || 0) + 1; }
  const gunSay = musteri.map(([, g]) => g.size), usd = musteri.map(([, g]) => [...g.values()].reduce((t, x) => t + x, 0));
  const satici = new Set(Object.keys(HEDEF).map((k) => HEDEF[k]));
  console.log(`\n== ${ad}: müşteri ${musteri.length} (tarayıcılar hariç), toplam ${usd.reduce((t, x) => t + x, 0).toFixed(2)} $`);
  console.log(`  başka kaç satıcıya da ödüyor: ${JSON.stringify(dag)}`);
  console.log(`  aktif gün medyanı ${med(gunSay)}, ≥7 gün ödeyen ${gunSay.filter((x) => x >= 7).length}, müşteri başı $ medyanı ${med(usd)?.toFixed(2)}`);
  if (!musteri.length || musteri.length > 2000) continue;
  const L = await gelenler(musteri.map(([o]) => o));
  const fon = new Map(), fonlanan = new Map();
  for (const l of L) { const kimden = "0x" + l.topics[1].slice(26), kime = "0x" + l.topics[2].slice(26); if (satici.has(kimden)) continue; const x = fonlanan.get(kimden) || new Set(); x.add(kime); fonlanan.set(kimden, x); fon.set(kime, (fon.get(kime) || 0) + 1); }
  const sirali = [...fonlanan.values()].map((x) => x.size).sort((a, b) => b - a);
  console.log(`  14 günde USDC alan müşteri ${fon.size}/${musteri.length}; farklı fonlayıcı ${fonlanan.size}; en büyük fonlayıcının fonladığı müşteri ${sirali[0] || 0}, ilk 3: ${sirali.slice(0, 3).join(",")}`);
}
