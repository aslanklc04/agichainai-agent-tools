// Ajan sicili geri testi (salt okuma): puan geleceği öngörüyor mu?
// Yöntem: Bazaar satıcılarının son 28 günlük Base USDC ödemeleri. Puan, YALNIZ ilk 14 günün verisiyle hesaplanır
// (ödeme kısmı; o günlere ait yoklama ölçümü olmadığı için performans/hız bileşenleri yok). Sonuç, sonraki 14 günde
// satıcının hâlâ gerçek müşterisi var mı (≥1 / ≥3 müşteri, tarayıcılar hariç; tarayıcı sınıfı da yalnız o 14 günün
// verisiyle).
// Önceden yazılan ölçütler (19 Aralık, sonuç görülmeden):
//   G1 sıra: sonraki dönemde müşterisi olan oranı TRUSTED ≥ OK ≥ WEAK ≥ UNPROVEN
//   G2 TRUSTED satıcıların ≥ %80'inin sonraki dönemde müşterisi var
//   G3 UNPROVEN satıcıların ≤ %20'sinin sonraki dönemde müşterisi var
//   G4 "TRUSTED veya OK" denenlerin ≥ %70'i sonraki dönemde ≥3 müşteriye sahip
// Sınırlar: katalog bugünkü; arada ilandan çıkan satıcılar örneklemde yok (hayatta kalan yanlılığı).
import { writeFileSync, mkdirSync } from "node:fs";
import { katalog, odemeHam, odemeIstatistik, puanla } from "./gunluk.mjs";

const oran = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
const { saticilar, toplam } = await katalog();
const ham = await odemeHam(saticilar, { gun: 28, sureDk: 48 });
const A = odemeIstatistik(ham, 0, 14), B = odemeIstatistik(ham, 14, 28);
const kararlar = ["TRUSTED", "OK", "WEAK", "UNPROVEN"];
const satir = [];
for (const a of saticilar.keys()) {
  const x = A.sonuc.get(a) || {}, y = B.sonuc.get(a) || {};
  const p = puanla({ ...x, risk: [], erisilebilir: null, hizMs: null, fiyatAyni: null, payToAyni: null });
  satir.push({ karar: p.karar, puan: p.puan, sonraMusteri: y.musteri || 0, sonraGeriGelen: y.geriGelen || 0, sonraUsd: y.usd || 0 });
}
const tablo = kararlar.map((k) => { const d = satir.filter((s) => s.karar === k); return { karar: k, n: d.length, aktif: oran(d.filter((s) => s.sonraMusteri >= 1).length, d.length), uc: oran(d.filter((s) => s.sonraMusteri >= 3).length, d.length), geriGelen: oran(d.filter((s) => s.sonraGeriGelen >= 1).length, d.length), medMusteri: med(d.map((s) => s.sonraMusteri)), toplamUsd: Math.round(d.reduce((t, s) => t + s.sonraUsd, 0)) }; });
const T = Object.fromEntries(tablo.map((t) => [t.karar, t]));
const iyi = satir.filter((s) => s.karar === "TRUSTED" || s.karar === "OK");
const olcut = {
  G1: kararlar.slice(1).every((k, i) => (T[kararlar[i]].aktif ?? 0) >= (T[k].aktif ?? 0)),
  G2: (T.TRUSTED.aktif ?? 0) >= 80,
  G3: T.UNPROVEN.aktif !== null && T.UNPROVEN.aktif <= 20,
  G4: oran(iyi.filter((s) => s.sonraMusteri >= 3).length, iyi.length) >= 70,
};
const gun = new Date().toISOString().slice(0, 10);
const md = [
  `# Ajan sicili geri testi — ${gun}`, "",
  `Bazaar: ${toplam} ilan, Base USDC ile ödenen ${saticilar.size} satıcı. Puan ilk 14 günün ödeme verisiyle (yalnız ödeme bileşenleri), sonuç sonraki 14 gün. Log aralık hatası ${ham.hataToplam}. Ödeyen: ilk dönem ${A.odeyenSayisi} (${A.tarayiciSayisi} tarayıcı), sonraki dönem ${B.odeyenSayisi} (${B.tarayiciSayisi} tarayıcı).`, "",
  `| ilk dönem kararı | satıcı | sonraki dönemde ≥1 müşteri | ≥3 müşteri | geri gelen müşteri | medyan müşteri | sonraki dönem geliri ($) |`, `|---|---|---|---|---|---|---|`,
  ...tablo.map((t) => `| ${t.karar} | ${t.n} | %${t.aktif} | %${t.uc} | %${t.geriGelen} | ${t.medMusteri} | ${t.toplamUsd} |`), "",
  `"TRUSTED veya OK" denenlerin sonraki dönemde ≥3 müşterisi olan oranı: %${oran(iyi.filter((s) => s.sonraMusteri >= 3).length, iyi.length)} (${iyi.length} satıcı).`, "",
  `Ölçütler: G1 sıra ${olcut.G1 ? "geçti" : "geçmedi"} · G2 TRUSTED ≥%80 ${olcut.G2 ? "geçti" : "geçmedi"} · G3 UNPROVEN ≤%20 ${olcut.G3 ? "geçti" : "geçmedi"} · G4 TRUSTED/OK ≥%70 ${olcut.G4 ? "geçti" : "geçmedi"}`, "",
  `**Sonuç: ${Object.values(olcut).every(Boolean) ? "GEÇTİ" : "GEÇMEDİ"}**`, "",
  `Sınırlar: katalog bugünkü (arada ilandan çıkanlar yok); performans ve hız bileşenleri geçmişe dönük ölçülemediği için puana girmedi; bu test dolandırıcılığı değil, "gerçek müşteriye hizmet etmeye devam etme"yi ölçer.`, "",
].join("\n");
mkdirSync("../backtest-results", { recursive: true });
writeFileSync(`../backtest-results/sicil-geri-test-${gun}.md`, md);
writeFileSync(`../backtest-results/sicil-geri-test-${gun}.json`, JSON.stringify({ tablo, olcut, satici: saticilar.size, hata: ham.hataToplam }, null, 1));
console.log(md);
