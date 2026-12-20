// Solana Token Check geri testi (ölçütler: backtest/SOLANA-OLCUTLER.md; sonuç görülmeden yazıldı).
// Mod "kayit": Jupiter'in yeni tokenlarını (tokens/v2/recent) bugünkü kontrolle kaydeder.
// Mod "sonuc": 7–10 gün önce kaydedilenleri yeniden ölçer, K1/K2/SAĞLAM/BAŞARISIZ sınıflar, kohort raporu yazar.
// Salt okuma: yalnız Jupiter teklif/arama ve genel Solana RPC. Kayıtta hiçbir cüzdan adresi yoktur.
// Kullanım: VERI=<klasör> node backtest/sol-geri-test.mjs kayit|sonuc
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { solTokenKontrol, jupiterTeklif, SOL_MINT } from "../solana/kontrol.js";

export const KURAL_SURUMU = "sol-1.20.0";
const VERI = process.env.VERI || "../sol-geri-test";
const JUP = "https://lite-api.jup.ag";
const AZAMI = Number(process.env.AZAMI || 150);
const uyu = (ms) => new Promise((r) => setTimeout(r, ms));
const gun = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);

/** T7 ölçümünden sonuç sınıfı (saf fonksiyon; testlenir). */
export function sonucSinifi({ t0Likidite, t7Likidite, alimVar, satimVar, kayip }) {
  if (!alimVar) return "BELIRSIZ";
  if (!satimVar || (kayip !== null && kayip >= 0.5)) return "K1";
  const l0 = Number(t0Likidite), l7 = Number(t7Likidite);
  if (Number.isFinite(l0) && l0 >= 1000 && Number.isFinite(l7) && l7 <= l0 * 0.1) return "K2";
  if (kayip !== null && kayip < 0.1 && Number.isFinite(l0) && Number.isFinite(l7) && l7 >= l0 * 0.5) return "SAGLAM";
  return "BASARISIZ";
}

/** Wilson %95 aralığı. */
export function wilson(k, n) {
  if (!n) return null;
  const z = 1.96, p = k / n, d = 1 + (z * z) / n;
  const m = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, m - h), Math.min(1, m + h)].map((x) => Math.round(x * 1000) / 1000);
}

/** Kohort özeti ve önceden yazılmış ölçütler (saf fonksiyon; testlenir). */
export function kohortRaporu(kayitlar) {
  const s = kayitlar.filter((k) => k.sonuc && k.sonuc !== "BELIRSIZ");
  const kotu = s.filter((k) => k.sonuc === "K1" || k.sonuc === "K2");
  const saglam = s.filter((k) => k.sonuc === "SAGLAM");
  const oran = (a, b) => (b.length ? a.length / b.length : null);
  const danger = (x) => x.filter((k) => k.t0.verdict === "DANGER");
  const sinifOran = (v) => { const g = s.filter((k) => k.t0.verdict === v); return { n: g.length, kotu: g.filter((k) => k.sonuc === "K1" || k.sonuc === "K2").length }; };
  const D = sinifOran("DANGER"), S = sinifOran("SAFE");
  const yakalama = oran(danger(kotu), kotu), yanlis = oran(danger(saglam), saglam);
  const dOran = D.n ? D.kotu / D.n : null, sOran = S.n ? S.kotu / S.n : null;
  const yeterli = kotu.length >= 30 && saglam.length >= 30;
  return {
    n: kayitlar.length, olculen: s.length, belirsiz: kayitlar.filter((k) => k.sonuc === "BELIRSIZ").length,
    sayilar: Object.fromEntries(["K1", "K2", "SAGLAM", "BASARISIZ"].map((x) => [x, s.filter((k) => k.sonuc === x).length])),
    yakalama: { oran: yakalama, aralik: wilson(danger(kotu).length, kotu.length), k1: oran(danger(kotu.filter((k) => k.sonuc === "K1")), kotu.filter((k) => k.sonuc === "K1")) },
    yanlisDanger: { oran: yanlis, aralik: wilson(danger(saglam).length, saglam.length) },
    ayrim: { danger: D, safe: S, kat: dOran !== null && sOran ? dOran / sOran : null },
    hepsiDangerTaban: { yakalama: kotu.length ? 1 : null, yanlisDanger: saglam.length ? 1 : null },
    olcutler: yeterli ? { yakalama60: yakalama >= 0.6, yanlis10: yanlis <= 0.1, ayrim2x: dOran !== null && sOran !== null && (sOran === 0 ? dOran > 0 : dOran / sOran >= 2) } : "yetersiz veri",
  };
}

async function jget(u) {
  const r = await fetch(u, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  return r.ok ? r.json() : null;
}

async function kayit() {
  mkdirSync(VERI, { recursive: true });
  const liste = (await jget(`${JUP}/tokens/v2/recent`)) || [];
  const dosya = `${VERI}/kayit-${gun()}.jsonl`;
  const var_ = new Set(existsSync(dosya) ? readFileSync(dosya, "utf8").trim().split("\n").filter(Boolean).map((s) => JSON.parse(s).mint) : []);
  let n = 0, hata = 0;
  for (const t of liste.slice(0, AZAMI)) {
    if (!t?.id || var_.has(t.id)) continue;
    try {
      const k = await solTokenKontrol(t.id);
      appendFileSync(dosya, JSON.stringify({ mint: t.id, at: new Date().toISOString(), kural: KURAL_SURUMU, t0: { verdict: k.verdict, score: k.score, codes: k.risks.map((r) => r.level[0] + ":" + r.code), roundTripLoss: k.roundTripLoss, ageDays: k.ageDays, verified: k.verified, liquidityUsd: k.token?.liquidityUsd ?? null, holders: k.token?.holders ?? null, mcapUsd: k.token?.mcapUsd ?? null, organicScore: k.token?.organicScore ?? null } }) + "\n");
      n++;
    } catch { hata++; }
    await uyu(1500);
  }
  console.log(`SOL-KAYIT ${JSON.stringify({ gun: gun(), liste: liste.length, kaydedilen: n, hata })}`);
}

async function olc(mint) {
  const ara = await jget(`${JUP}/tokens/v2/search?query=${mint}`).catch(() => null);
  const j = Array.isArray(ara) ? ara.find((x) => x.id === mint) : null;
  const gidis = await jupiterTeklif(fetch, SOL_MINT, mint, 100_000_000, 300);
  const donus = gidis && !gidis.yok ? await jupiterTeklif(fetch, mint, SOL_MINT, gidis.outAmount, 300) : null;
  return { likidite: j?.liquidity ?? null, alimVar: !!(gidis && !gidis.yok), satimVar: !!(donus && !donus.yok), kayip: donus && !donus.yok ? 1 - Number(donus.outAmount) / Number(gidis.inAmount) : null };
}

async function sonuc() {
  if (!existsSync(VERI)) return console.log("SOL-SONUC kayıt yok");
  const simdi = Date.now();
  const dosyalar = readdirSync(VERI).filter((f) => /^kayit-\d{4}-\d{2}-\d{2}\.jsonl$/.test(f));
  let olculen = 0;
  for (const f of dosyalar) {
    const yas = (simdi - Date.parse(f.slice(6, 16) + "T00:00:00Z")) / 86400000;
    if (yas < 7) continue;
    const yol = `${VERI}/${f}`;
    const satirlar = readFileSync(yol, "utf8").trim().split("\n").filter(Boolean).map((s) => JSON.parse(s));
    let degisti = false;
    for (const k of satirlar) {
      if (k.sonuc && k.sonuc !== "K1_ADAY") continue;
      if (yas > 10 && k.sonuc !== "K1_ADAY") { k.sonuc = "BELIRSIZ"; k.not = "7-10 gün penceresi kaçtı"; degisti = true; continue; }
      try {
        const m = await olc(k.mint);
        const s = sonucSinifi({ t0Likidite: k.t0.liquidityUsd, t7Likidite: m.likidite, ...m });
        if (s === "K1" && k.sonuc !== "K1_ADAY") { k.sonuc = "K1_ADAY"; k.k1Ilk = new Date().toISOString(); }
        else if (k.sonuc === "K1_ADAY" && s !== "K1") { k.sonuc = sonucSinifi({ t0Likidite: k.t0.liquidityUsd, t7Likidite: m.likidite, ...m, satimVar: true, kayip: m.kayip }); }
        else k.sonuc = s;
        k.t7 = { at: new Date().toISOString(), ...m };
        degisti = true; olculen++;
      } catch {}
      await uyu(1200);
    }
    if (degisti) writeFileSync(yol, satirlar.map((s) => JSON.stringify(s)).join("\n") + "\n");
  }
  // Haftalık kohort raporları (yalnız toplu sayılar).
  const kohort = {};
  for (const f of dosyalar) {
    const d = new Date(f.slice(6, 16) + "T00:00:00Z"); const pzt = new Date(d - ((d.getUTCDay() + 6) % 7) * 86400000);
    const ad = gun(pzt.getTime());
    (kohort[ad] = kohort[ad] || []).push(...readFileSync(`${VERI}/${f}`, "utf8").trim().split("\n").filter(Boolean).map((s) => JSON.parse(s)).filter((k) => k.sonuc && k.sonuc !== "K1_ADAY"));
  }
  const rapor = Object.fromEntries(Object.entries(kohort).map(([a, v]) => [a, kohortRaporu(v)]));
  writeFileSync(`${VERI}/rapor.json`, JSON.stringify({ guncellendi: new Date().toISOString(), kural: KURAL_SURUMU, olcutler: "backtest/SOLANA-OLCUTLER.md", kohortlar: rapor }, null, 2));
  console.log(`SOL-SONUC ${JSON.stringify({ olculen, kohortlar: Object.keys(rapor).length })}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const mod = process.argv[2] || "kayit";
  if (mod === "kayit") await kayit(); else if (mod === "sonuc") await sonuc(); else { await sonuc(); await kayit(); }
}
