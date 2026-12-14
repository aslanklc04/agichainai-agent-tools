// Liquidation alerts for the Borrow page (agichainai.com/borrow).
// Anyone can turn alerts on for a Morpho position (positions are public on-chain); each subscription
// gets its own random ntfy.sh topic, so only the person holding the topic receives the alerts.
// Nothing here can touch funds: the worker only reads the position and posts a phone notification.
import { getAddress } from "viem";
import { pozisyonOku, WAD, PIYASALAR } from "../borc/borc.js";

export const ALARM_GUN = 365;
export const AZAMI_KAYIT = 300; // positions scanned per cron run
const ADRES_BASINA = 3; // topics per address
const NTFY = "https://ntfy.sh/";

// Levels by loan-to-value. The market liquidates at 86%; the page never opens above 70%.
export const SEVIYELER = [
  { ad: "acil", ltv: 82n * 10n ** 16n, oncelik: "urgent", tekrarSn: 3600 },
  { ad: "yuksek", ltv: 78n * 10n ** 16n, oncelik: "high", tekrarSn: 4 * 3600 },
  { ad: "dikkat", ltv: 72n * 10n ** 16n, oncelik: "default", tekrarSn: 24 * 3600 },
];

export function seviye(ltv) {
  for (const s of SEVIYELER) if (ltv >= s.ltv) return s;
  return null;
}

const yuzde = (w) => (Number((w * 10000n) / WAD) / 100).toFixed(1) + "%";
const fiyatUsd = (p, ondalik = 8) => Math.round(Number((p * 10n ** BigInt(ondalik)) / 10n ** 36n) / 1e6).toLocaleString("en-US");

/** Decides whether to notify. `son` = { ad, t } of the last alert sent. Returns the level or null. */
export function bildirilsinMi(ltv, son, simdi) {
  const s = seviye(ltv);
  if (!s) return null;
  if (!son || !son.ad) return s;
  const onceki = SEVIYELER.findIndex((x) => x.ad === son.ad);
  const yeni = SEVIYELER.findIndex((x) => x.ad === s.ad);
  if (yeni < onceki) return s; // got worse (lower index = more severe)
  return simdi - (son.t || 0) >= s.tekrarSn ? s : null;
}

export function mesaj(p, s, piyasa = "base-cbbtc") {
  const baslik = s.ad === "acil" ? "Liquidation is close" : s.ad === "yuksek" ? "Position at risk" : "Loan-to-value rising";
  const govde = `${PIYASALAR[piyasa]?.etiket || piyasa}: LTV ${yuzde(p.ltv)} (liquidation at 86%). ${PIYASALAR[piyasa]?.varlik || "BTC"} $${fiyatUsd(p.fiyat, PIYASALAR[piyasa]?.ondalik)}, liquidation price $${fiyatUsd(p.tasfiyeFiyati, PIYASALAR[piyasa]?.ondalik)}. ` +
    `Add ${PIYASALAR[piyasa]?.teminatSembol || "collateral"} or repay part of the loan on agichainai.com/borrow to lower it.`;
  return { baslik, govde };
}

export async function ntfyGonder(topic, { baslik, govde, oncelik = "default", etiket = "warning" }) {
  const r = await fetch(NTFY + topic, {
    method: "POST",
    headers: { Title: baslik, Priority: oncelik, Tags: etiket, Click: "https://www.agichainai.com/borrow/" },
    body: govde,
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error("ntfy " + r.status + " " + (await r.text().catch(() => "")).slice(0, 160));
}

function yeniTopic() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return "agichainai-" + [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function alarmEkle(kv, adresHam, simdi, piyasa = "base-cbbtc") {
  const adres = getAddress(adresHam);
  if (!PIYASALAR[piyasa]) throw new Error("unknown market");
  const onek = `ba:${adres.toLowerCase()}:`;
  const mevcut = await kv.list({ prefix: onek });
  if (mevcut.keys.length >= ADRES_BASINA) throw new Error(`At most ${ADRES_BASINA} alert channels per address. Turn one off first.`);
  const topic = yeniTopic();
  const kayit = { adres, piyasa, topic, t: simdi, bitis: simdi + ALARM_GUN * 86400, son: null };
  await kv.put(onek + topic, JSON.stringify(kayit), { expiration: kayit.bitis });
  return kayit;
}

export async function alarmSil(kv, adresHam, topic) {
  const adres = getAddress(adresHam);
  if (!/^agichainai-[0-9a-f]{24}$/.test(String(topic))) throw new Error("bad topic");
  const k = `ba:${adres.toLowerCase()}:${topic}`;
  const v = await kv.get(k);
  if (!v) return false;
  await kv.delete(k);
  return true;
}

async function tumAlarmlar(kv) {
  const out = [];
  let cursor;
  do {
    const r = await kv.list({ prefix: "ba:", cursor });
    out.push(...r.keys.map((k) => k.name));
    cursor = r.list_complete ? undefined : r.cursor;
  } while (cursor && out.length < AZAMI_KAYIT * ADRES_BASINA);
  return out;
}

/**
 * Cron: read each subscribed position once and notify every channel that needs it.
 * `okurAl(piyasa)` returns a viem public client for that market's network (or one client for all, in tests).
 */
export async function alarmlariTara(kv, okurAl, simdi, { gonder = ntfyGonder } = {}) {
  const al = typeof okurAl === "function" ? okurAl : () => okurAl;
  const anahtarlar = await tumAlarmlar(kv);
  const gruplar = new Map(); // "address|market" → [{ k, w }]
  for (const k of anahtarlar) {
    const v = await kv.get(k);
    if (!v) continue;
    const w = JSON.parse(v);
    const g = `${k.split(":")[1]}|${w.piyasa || "base-cbbtc"}`;
    if (!gruplar.has(g)) gruplar.set(g, []);
    gruplar.get(g).push({ k, w });
  }
  const ozet = { adres: 0, gonderilen: 0, hata: 0 };
  for (const [g, kl] of [...gruplar].slice(0, AZAMI_KAYIT)) {
    ozet.adres++;
    const [a, piyasa] = g.split("|");
    const P = PIYASALAR[piyasa];
    let p;
    try { p = await pozisyonOku(al(piyasa), { morpho: P.morpho, marketId: P.marketId, kullanici: getAddress(a) }); } catch { ozet.hata++; continue; }
    for (const { k, w } of kl) {
      if (p.borc === 0n) {
        if (w.son) { w.son = null; await kv.put(k, JSON.stringify(w), { expiration: w.bitis }); }
        continue;
      }
      const s = bildirilsinMi(p.ltv, w.son, simdi);
      if (!s) {
        if (w.son && !seviye(p.ltv)) { w.son = null; await kv.put(k, JSON.stringify(w), { expiration: w.bitis }); }
        continue;
      }
      const m = mesaj(p, s, piyasa);
      try {
        await gonder(w.topic, { baslik: m.baslik, govde: m.govde, oncelik: s.oncelik });
        w.son = { ad: s.ad, t: simdi };
        await kv.put(k, JSON.stringify(w), { expiration: w.bitis });
        ozet.gonderilen++;
      } catch { ozet.hata++; }
    }
  }
  return ozet;
}

export { yuzde as alarmYuzde, fiyatUsd as alarmFiyat };
