// B1 son test (11 Aralık 2026) — BYTECODE_TWIN saf hesapları (RPC yok; test/b1ikiz.mjs yerelde sınar).
//
// BYTECODE_TWIN: kontrol edilen tokenın bayt kodu, kontrol anından (b1) ÖNCE likiditesi çekildiği görülmüş başka bir
// tokenınkiyle aynıysa işaretlenir. Yalnız b1'den önce bilinen olaylar kullanılır: geleceğe bakış yok.
// Birincil ölçüt tam bayt kodu karmasıdır; "maskeli" karma (uzun PUSH sabitleri ve Solidity meta verisi sıfırlanmış)
// yalnız keşif amaçlı raporlanır, ölçütü belirlemez.

import { keccak256 } from "viem";

/** Tam bayt kodu karması; boş kod (EOA ya da yok edilmiş) için null. */
export function kodKarma(kod) {
  if (!kod || kod === "0x" || kod.length < 4) return null;
  return keccak256(kod.toLowerCase());
}

/**
 * Maskeli karma: PUSH20..PUSH32 sabitlerini (adresler, immutable değerler, karmalar) sıfırlar ve sondaki CBOR meta
 * verisini atar. Aynı şablondan, farklı kurucu argümanlarıyla dağıtılan tokenlar aynı maskeli karmayı verir.
 */
export function maskeliKarma(kod) {
  if (!kod || kod === "0x" || kod.length < 4) return null;
  let b = Buffer.from(kod.slice(2), "hex");
  // Solidity meta verisi: son 2 bayt CBOR uzunluğu. Makul aralıktaysa at.
  if (b.length > 2) {
    const L = b.readUInt16BE(b.length - 2);
    if (L > 0 && L < 120 && L + 2 < b.length && b[b.length - 2 - L] >= 0xa1 && b[b.length - 2 - L] <= 0xa5) b = b.subarray(0, b.length - 2 - L);
  }
  const out = Buffer.from(b);
  for (let i = 0; i < out.length; i++) {
    const op = out[i];
    if (op >= 0x60 && op <= 0x7f) {
      const n = op - 0x5f;
      if (n >= 20) out.fill(0, i + 1, Math.min(out.length, i + 1 + n));
      i += n;
    }
  }
  return keccak256("0x" + out.toString("hex"));
}

/**
 * @param {Array<{id:string, token:string, karma:string|null, b1:bigint}>} testler
 * @param {Array<{token:string, karma:string|null, acilis:bigint, rugBlok:bigint|null}>} referanslar
 *   rugBlok: likiditenin çekildiğinin GÖZLENDİĞİ blok (çekim bu bloktan önce olmuştur); çekilmediyse null.
 * @returns {Map<string,{sinif:number, oncekiRug:number}>}
 *   sinif: b1'den önce açılmış, aynı karmalı başka token sayısı; oncekiRug: bunlardan b1'den önce çekildiği görülenler.
 */
export function ikizOzellik(testler, referanslar) {
  const gruplar = new Map();
  for (const r of referanslar) {
    if (!r.karma) continue;
    if (!gruplar.has(r.karma)) gruplar.set(r.karma, []);
    gruplar.get(r.karma).push(r);
  }
  const out = new Map();
  for (const t of testler) {
    let sinif = 0, oncekiRug = 0;
    const tok = t.token.toLowerCase();
    const goruldu = new Set();
    for (const r of gruplar.get(t.karma) || []) {
      const rt = r.token.toLowerCase();
      if (rt === tok || goruldu.has(rt)) continue;
      goruldu.add(rt);
      if (r.acilis < t.b1) sinif++;
      if (r.rugBlok !== null && r.rugBlok !== undefined && r.rugBlok < t.b1) oncekiRug++;
    }
    out.set(t.id, { sinif, oncekiRug });
  }
  return out;
}

const oran = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);

/**
 * Önceden yazılan ölçüt: yakalama ≥%50 (tüm çöküşler içinde) VE aktif (ilk saatte ≥6 takas) hayatta kalanlarda
 * yanlış alarm ≤%20. Geçerlilik: aktif hayatta kalan ≥20 ve çöküş ≥20; yoksa "YETERSİZ ÖRNEK".
 */
export function olcutDegerlendir(satirlar, isaretliMi, { aktifEsik = 6 } = {}) {
  const cokus = satirlar.filter((s) => s.cokus);
  const aktifHayatta = satirlar.filter((s) => !s.cokus && s.takas1s >= aktifEsik);
  const hayatta = satirlar.filter((s) => !s.cokus);
  const yakalamaPct = oran(cokus.filter(isaretliMi).length, cokus.length);
  const yanlisAktifPct = oran(aktifHayatta.filter(isaretliMi).length, aktifHayatta.length);
  const yanlisTumPct = oran(hayatta.filter(isaretliMi).length, hayatta.length);
  const isaretli = satirlar.filter(isaretliMi);
  const kesinlikPct = oran(isaretli.filter((s) => s.cokus).length, isaretli.length);
  let sonuc;
  if (aktifHayatta.length < 20 || cokus.length < 20) sonuc = "YETERSİZ ÖRNEK";
  else sonuc = yakalamaPct >= 50 && yanlisAktifPct <= 20 ? "GEÇTİ" : "GEÇMEDİ";
  return { cokus: cokus.length, aktifHayatta: aktifHayatta.length, hayatta: hayatta.length, isaretli: isaretli.length,
    yakalamaPct, yanlisAktifPct, yanlisTumPct, kesinlikPct, sonuc };
}

/**
 * Tokenın ETH karşısındaki fiyat oranı (sonra/önce), sqrtPriceX96 değerlerinden.
 * ethSifir: ETH/WETH currency0 ise token currency1'dir ve token fiyatı 1/P; değilse P.
 */
export function tokenFiyatOrani(sqrtOnce, sqrtSonra, ethSifir) {
  const r = (a, b) => (b > 0n ? Number((a * 10n ** 9n) / b) ** 2 / 1e18 : 0);
  return ethSifir ? r(sqrtOnce, sqrtSonra) : r(sqrtSonra, sqrtOnce);
}
