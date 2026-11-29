// Kanıtlı karar makbuzları: her ücretli kararın özeti servis cüzdanıyla imzalanır (EIP-191). Herkes imzayı
// servis adresine karşı doğrulayabilir; karar sonradan değiştirilemez ve inkâr edilemez. Teminatlı kararın temeli.
import { keccak256, toBytes, verifyMessage, getAddress } from "viem";

/** Anahtarları sıralı, bigint'leri metin olan kararlı JSON. */
export function kararliJson(x) {
  if (typeof x === "bigint") return JSON.stringify(x.toString());
  if (x === null || typeof x !== "object") return JSON.stringify(x ?? null);
  if (Array.isArray(x)) return "[" + x.map(kararliJson).join(",") + "]";
  return "{" + Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + kararliJson(x[k])).join(",") + "}";
}
const ozetle = (x) => keccak256(toBytes(kararliJson(x)));
export const MAKBUZ_ONEK = "AGIChainAI verdict receipt\n";

/** Sonuçtan kararı ve bulgu kodlarını çıkarır (servise göre). */
function kararAl(servis, sonuc) {
  if (servis === "tx-check") return { verdict: sonuc.verdict, codes: (sonuc.findings || []).map((f) => f.code) };
  if (servis === "token-check") return { verdict: sonuc.verdict, codes: (sonuc.risks || []).map((r) => (typeof r === "string" ? r : r.code)) };
  if (servis === "exit-check") return { verdict: (sonuc.summary?.blocked ?? 0) > 0 ? "BLOCKED_POSITIONS" : (sonuc.summary?.tokenRisk ?? 0) > 0 ? "TOKEN_RISK" : "CLEAR", codes: (sonuc.positions || []).flatMap((p) => (p.flags || []).map((f) => `${p.symbol || p.token}:${f}`)) };
  return { verdict: sonuc.verdict ?? null, codes: [] };
}

/**
 * @param hesap viem yerel hesabı (servis cüzdanı)
 * @param servis "tx-check" | "token-check" | "exit-check"
 * @param istek karar verilen girdi (kararlı biçimde özetlenir)
 * @param sonuc yanıt gövdesi (makbuz alanı olmadan)
 */
export async function makbuzOlustur(hesap, servis, istek, sonuc, simdi = new Date()) {
  const { verdict, codes } = kararAl(servis, sonuc);
  const govde = { v: 1, service: servis, requestHash: ozetle(istek), resultHash: ozetle(sonuc), verdict, codes: codes.slice(0, 40), issuedAt: simdi.toISOString(), signer: getAddress(hesap.address) };
  const receiptHash = ozetle(govde);
  const signature = await hesap.signMessage({ message: MAKBUZ_ONEK + receiptHash });
  return { ...govde, receiptHash, signature };
}

/** Makbuzu doğrular: özet tutuyor mu, imza beklenen imzacıya mı ait? */
export async function makbuzDogrula(makbuz, beklenenImzaci) {
  if (!makbuz || typeof makbuz !== "object") return { valid: false, reason: "receipt object required" };
  const { receiptHash, signature, ...govde } = makbuz;
  const hesaplanan = ozetle(govde);
  if (hesaplanan !== receiptHash) return { valid: false, reason: "receipt fields do not match receiptHash (altered)" };
  let imzaOk = false;
  try { imzaOk = await verifyMessage({ address: getAddress(govde.signer), message: MAKBUZ_ONEK + receiptHash, signature }); } catch { imzaOk = false; }
  if (!imzaOk) return { valid: false, reason: "signature does not match the signer" };
  if (beklenenImzaci && getAddress(govde.signer) !== getAddress(beklenenImzaci)) return { valid: false, reason: "signed by a different address than the AGIChainAI service wallet" };
  return { valid: true, signer: getAddress(govde.signer), receiptHash, verdict: govde.verdict, service: govde.service, issuedAt: govde.issuedAt };
}

/** Sonucun makbuzla eşleştiğini doğrular (yanıt gövdesi değiştirilmiş mi?). */
export const sonucOzeti = ozetle;
export const istekOzeti = ozetle;

/** Açık doğruluk kaydı: makbuzu ve sayaçları KV'ye yazar (180 gün). */
export async function kararKaydet(kv, makbuz) {
  if (!kv) return;
  const gun = makbuz.issuedAt.slice(0, 10);
  await kv.put("v:" + makbuz.receiptHash, JSON.stringify({ service: makbuz.service, verdict: makbuz.verdict, codes: makbuz.codes, issuedAt: makbuz.issuedAt, requestHash: makbuz.requestHash, resultHash: makbuz.resultHash }), { expirationTtl: 180 * 86400 });
  const k = `vs:${makbuz.service}:${makbuz.verdict}`;
  const n = Number((await kv.get(k)) || 0) + 1;
  await kv.put(k, String(n));
  const kg = `vd:${gun}`;
  const g = Number((await kv.get(kg)) || 0) + 1;
  await kv.put(kg, String(g), { expirationTtl: 400 * 86400 });
}

export async function kararIstatistik(kv) {
  if (!kv) return null;
  const sayac = {};
  for (const onek of ["vs:", "vd:"]) {
    let cursor;
    do {
      const r = await kv.list({ prefix: onek, cursor });
      for (const x of r.keys) sayac[x.name] = Number((await kv.get(x.name)) || 0);
      cursor = r.list_complete ? undefined : r.cursor;
    } while (cursor);
  }
  const hizmet = {};
  for (const [k, v] of Object.entries(sayac)) if (k.startsWith("vs:")) { const [, s, karar] = k.split(":"); (hizmet[s] ||= {})[karar] = v; }
  const gunluk = Object.entries(sayac).filter(([k]) => k.startsWith("vd:")).map(([k, v]) => ({ day: k.slice(3), receipts: v })).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 60);
  return { byService: hizmet, daily: gunluk, total: Object.entries(sayac).filter(([k]) => k.startsWith("vs:")).reduce((a, [, v]) => a + v, 0) };
}
