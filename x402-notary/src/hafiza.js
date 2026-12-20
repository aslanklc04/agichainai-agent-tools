// Dolandırıcılık hafızası (okuyucu). Hafıza her gün GitHub Actions'ta güncellenir (x402-notary/hafiza/gunluk.mjs)
// ve repodaki hafiza/ klasöründen okunur. Okunamazsa kontrol hafızasız devam eder: hafıza yalnız risk EKLER,
// hiçbir zaman bir riski kaldırmaz.
import { keccak256 } from "viem";

const KAYNAK = "https://raw.githubusercontent.com/aslanklc04/agichainai-agent-tools/main/hafiza/";
const TAZE_MS = 60 * 60 * 1000;
let onbellek = null; // { zaman, ozet, adresler:Set }

async function getir(dosya, fetchFn) {
  const r = await fetchFn(KAYNAK + dosya, { cf: { cacheTtl: 3600, cacheEverything: true }, signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(dosya + " " + r.status);
  return r.json();
}

/** Hafızayı (önbellekten ya da kaynaktan) yükler; başarısızsa null. */
export async function hafizaYukle(fetchFn = fetch, simdi = Date.now()) {
  if (onbellek && simdi - onbellek.zaman < TAZE_MS) return onbellek;
  try {
    const [ozet, adr, sayim] = await Promise.all([getir("ozet.json", fetchFn), getir("adresler.json", fetchFn).catch(() => null), getir("hooklar-sayim.json", fetchFn).catch(() => null)]);
    // Hook istatistiği: günlük hafıza + nüfus sayımı; her hook için büyük olan sayım kullanılır
    const hooklar = { ...((sayim && sayim.hooklar) || {}) };
    for (const [h, v] of Object.entries(ozet.hooklar || {})) if (!hooklar[h] || v.havuz > hooklar[h].havuz) hooklar[h] = v;
    ozet.hooklar = hooklar;
    onbellek = { zaman: simdi, ozet, adresler: new Set(adr && Array.isArray(adr.scamsniffer) ? adr.scamsniffer : []) };
    return onbellek;
  } catch { return onbellek; } // eski hafıza varsa onu kullan
}
export function _sifirla() { onbellek = null; }

/**
 * @param h hafizaYukle sonucu (null olabilir)
 * @param kod tokenın çalışma zamanı bayt kodu
 * @param adresler kontrol edilecek ilgili adresler: { owner, token }
 * @returns {{ risks: Array<{level,code,detail}>, memory: object|null }}
 */
export function hafizaDegerlendir(h, kod, { owner = null, token = null } = {}) {
  if (!h || !h.ozet) return { risks: [], memory: null };
  const liste = h.adresler instanceof Set ? h.adresler : new Set();
  const risks = [];
  const karma = kod && kod !== "0x" ? keccak256(kod.toLowerCase()) : null;
  const tok = token ? token.toLowerCase() : null;
  const sinif = karma && h.ozet.karma ? h.ozet.karma[karma] : null;
  const tokenler = sinif ? sinif.tokenler || [] : [];
  const kendisi = !!(tok && tokenler.includes(tok));
  const digerleri = tokenler.filter((t) => t !== tok);
  const n = digerleri.length;
  if (kendisi) risks.push({ level: "danger", code: "LIQUIDITY_PULLED_AFTER_BUYS", detail: "Our scam memory recorded this token's liquidity being pulled (≥80%) after outside buyers had bought in." });
  // 20 Ara ölçümü (hafiza/dogruluk.jsonl, 19–20 Ara günleri): "≥3 benzer şablon" kuralı rug'ların hepsini yakalarken
  // temiz tokenların %41'ini de işaretliyor (aynı şablonu yasal launchpad tokenları da kullanıyor). Bekletme testini
  // geçmediği için tek başına DANGER üretemez; yalnız dikkat.
  if (n >= 3) risks.push({ level: "caution", code: "KNOWN_RUG_TEMPLATE", detail: `Same contract bytecode as ${n} other Base tokens whose liquidity was pulled after outside buys in the last 60 days (e.g. ${digerleri.slice(0, 2).join(", ")}). Many clean tokens share popular templates, so this alone is not proof.` });
  else if (n >= 1) risks.push({ level: "info", code: "RUG_TEMPLATE_SEEN", detail: `Same bytecode as ${n} token(s) whose liquidity was pulled after buys; too few to call it a pattern on its own.` });
  const o = owner ? owner.toLowerCase() : null;
  if (o && h.ozet.ceken && h.ozet.ceken[o]) risks.push({ level: "danger", code: "OWNER_PULLED_LIQUIDITY_BEFORE", detail: `The token owner ${owner} pulled liquidity from ${h.ozet.ceken[o]} other Base token pool(s) after outside buys (scam memory).` });
  if (o && liste.has(o)) risks.push({ level: "danger", code: "OWNER_ON_SCAM_LIST", detail: `The token owner ${owner} is on the ScamSniffer blacklist.` });
  if (tok && liste.has(tok)) risks.push({ level: "danger", code: "TOKEN_ON_SCAM_LIST", detail: "This contract address is on the ScamSniffer blacklist." });
  return {
    risks,
    memory: { updatedAt: h.ozet.guncelleme || null, rugEvents60d: h.ozet.rugSayisi ?? null, sameBytecodeRugs: n, blacklistSize: liste.size, source: "https://github.com/aslanklc04/agichainai-agent-tools/tree/main/hafiza" },
  };
}

/** Bir adres (alıcı, onay verilen) hafızada mı? tx-check ve guard için. */
export function adresHafizada(h, adres) {
  if (!h || !adres) return null;
  const a = adres.toLowerCase();
  if (h.adresler instanceof Set && h.adresler.has(a)) return { code: "RECIPIENT_ON_SCAM_LIST", detail: `${adres} is on the ScamSniffer blacklist (phishing/drainer address).` };
  if (h.ozet && h.ozet.ceken && h.ozet.ceken[a]) return { code: "RECIPIENT_PULLED_LIQUIDITY", detail: `${adres} pulled liquidity from ${h.ozet.ceken[a]} Base token pool(s) after outside buys.` };
  return null;
}
