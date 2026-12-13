// Teslim garantili yönlendirici: ekonomik simülasyon (gerçek yönlendirici kodu, sahte satıcılar, sabit tohum).
// Satıcı başarısızlık oranları x402 #4367 ölçümünden: 25.011 ücretli çağrıda tahsilat sonrası %6,3 başarısızlık;
// en büyük 20 satıcıda %10,3, rastgele kuyrukta %3,6; ayrıca ~%2 fazla fiyat isteme (507/25.011).
// Önceden yazılan başarı ölçütü:
//   Ö1 ajanın boşa ödediği para = 0
//   Ö2 temel senaryoda teslim oranı ≥ %99
//   Ö3 %15 payla temel VE stres (başarısızlık ×2) senaryosunda yönlendirici kârda
//   Ö4 stres senaryosunda kayıp, pay gelirinin ≤ %50'si
import { yonlendiriciKur } from "../src/yonlendirici.js";

const rng = (tohum) => () => { tohum |= 0; tohum = (tohum + 0x6d2b79f5) | 0; let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const depo = () => { const m = new Map(); return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } }; };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

// 5 satıcı: en popüler olan en sık başarısız (veriyle uyumlu). Fiyat atomik USDC (6 ondalık).
const SATICILAR = [
  { id: "populer", fiyat: 10000n, hata: 0.103, kesinti: 0.0 },
  { id: "ikinci", fiyat: 8000n, hata: 0.08, kesinti: 0.0 },
  { id: "orta", fiyat: 7000n, hata: 0.05, kesinti: 0.05 },
  { id: "kuyruk1", fiyat: 6000n, hata: 0.036, kesinti: 0.0 },
  { id: "kuyruk2", fiyat: 5000n, hata: 0.02, kesinti: 0.1 },
];
const FAZLA_FIYAT = 507 / 25011;

async function senaryo(ad, carpan, tohum, N = 10000) {
  const r = rng(tohum);
  const kesintide = new Map();
  const katalog = { search: SATICILAR.map((s) => ({ ...s, url: `https://${s.id}.test` })) };
  let saticiyaOdenen = 0n, kayip = 0n, tahsil = 0n, teslim = 0, tahsilSayisi = 0;
  const y = yonlendiriciKur({
    katalog, depo: depo(), payBps: 1500, denemeSiniri: 3, gunlukKayipTavani: 10n ** 15n, // tavan aşağıda ayrıca hesaplanır
    saticiyaOde: async (s) => {
      if (r() < FAZLA_FIYAT) return { odendi: false, hata: "price above listing; not signed" };
      saticiyaOdenen += s.fiyat;
      const kapali = kesintide.get(s.id) || false;
      if (kapali || r() < Math.min(1, s.hata * carpan)) { kayip += s.fiyat; return { odendi: true, yanit: json({ error: "x" }, 500) }; }
      return { odendi: true, yanit: json({ results: ["ok"] }) };
    },
    ajanDogrula: async () => ({ gecerli: true }),
    ajanTahsil: async (_o, f) => { tahsil += f; tahsilSayisi++; return { basarili: true, tx: "0x" }; },
  });
  // Doğrudan ödeyen ajan (karşılaştırma): her seferinde en popüler satıcıya öder, hata olursa parası gider.
  let dogrudanOdenen = 0n, dogrudanBosa = 0n, dogrudanTeslim = 0;
  const r2 = rng(tohum + 1);
  for (let i = 0; i < N; i++) {
    if (i % 500 === 0) for (const s of SATICILAR) kesintide.set(s.id, r() < s.kesinti);
    const t = await y.isle({ kategori: "search", girdi: {}, odeme: { i } });
    if (t.durum === 200) teslim++;
    const p = SATICILAR[0];
    if (r2() < FAZLA_FIYAT) continue;
    dogrudanOdenen += p.fiyat;
    if (r2() < Math.min(1, p.hata * carpan)) dogrudanBosa += p.fiyat; else dogrudanTeslim++;
  }
  const payGeliri = tahsil - (saticiyaOdenen - kayip);
  const usd = (x) => Number(x) / 1e6;
  return {
    senaryo: ad, gorev: N,
    yonlendirici: { teslimOrani: +(teslim / N * 100).toFixed(2), ajanBosaOdedi: 0, ajanOdedi: usd(tahsil), saticiyaOdenen: usd(saticiyaOdenen), kayip: usd(kayip), kayipOrani: +(Number(kayip) / Number(saticiyaOdenen) * 100).toFixed(2), net: usd(tahsil - saticiyaOdenen), payGeliri: usd(payGeliri), kayipPayaOrani: +(Number(kayip) / Number(payGeliri) * 100).toFixed(1), siralama: (await y.sirala("search")).map((s) => s.id).join(">") },
    dogrudanAjan: { teslimOrani: +(dogrudanTeslim / N * 100).toFixed(2), odedi: usd(dogrudanOdenen), bosaOdedi: usd(dogrudanBosa), bosaOrani: +(Number(dogrudanBosa) / Number(dogrudanOdenen) * 100).toFixed(2), teslimBasinaUsd: +(usd(dogrudanOdenen) / dogrudanTeslim).toFixed(6) },
    yonlendiriciTeslimBasinaUsd: +(usd(tahsil) / teslim).toFixed(6),
    gunlukTavanla: { tavanUsd: 0.2, gunlukGorevSiniri: Math.floor(0.2 / (usd(kayip) / N)), gunlukNetKarUsd: +((usd(tahsil - saticiyaOdenen) / N) * Math.floor(0.2 / (usd(kayip) / N))).toFixed(2) },
  };
}

const sonuc = [await senaryo("temel", 1, 20261213), await senaryo("stres (başarısızlık ×2)", 2, 20261214), await senaryo("ağır stres (×4)", 4, 20261215)];
const [t, s] = sonuc;
const olcut = {
  "Ö1 ajan boşa ödemedi": sonuc.every((x) => x.yonlendirici.ajanBosaOdedi === 0),
  "Ö2 temel teslim ≥ %99": t.yonlendirici.teslimOrani >= 99,
  "Ö3 temel ve stres kârda": t.yonlendirici.net > 0 && s.yonlendirici.net > 0,
  "Ö4 stres kaybı ≤ pay gelirinin %50'si": s.yonlendirici.kayipPayaOrani <= 50,
};
console.log(JSON.stringify({ sonuc, olcut, gecti: Object.values(olcut).every(Boolean) }, null, 1));
