// Ödeme uyumu (24 Aralık 2026): imzası geçerli ama paketi farklı yazılmış ödemeleri kabul eder. İmza, alıcı, tutar ve süre yine ödeme aracısında
// doğrulanır; burada yalnız zarf düzeltilir. İki alıcı kabul edilir (ikisi de kurucunun): yeni PAY_TO ve dizinlerde kayıtlı eski hizmet cüzdanı.
import { decodePaymentSignatureHeader } from "@x402/core/http";
import { yerelDenetim, baslikCoz } from "./istemcitest.js";
const AG = { base: "eip155:8453", "8453": "eip155:8453", solana: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", "solana-mainnet": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp" };
const agAdi = (x) => AG[String(x || "").toLowerCase()] || x;
export function odemeCoz(h) {
  const s = String(h || "").trim().replace(/^(x402|bearer)\s+/i, "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, ""), y = decodePaymentSignatureHeader(s + "=".repeat((4 - (s.length % 4)) % 4));
  if (!y || typeof y !== "object" || Array.isArray(y)) throw new Error("invalid payment header");
  if (["1", "2", 1].includes(y.x402Version)) y.x402Version = 2;
  const net = agAdi(y.accepted?.network ?? y.network ?? (typeof y.payload?.transaction === "string" ? "solana" : "base"));
  y.accepted = { ...(y.accepted && typeof y.accepted === "object" ? y.accepted : {}), scheme: y.accepted?.scheme || y.scheme || "exact", network: net }; return sade(y);
}
/** Ödeme aracısı tanımadığı tek bir alanda paketi reddediyor (25 Aralık: bütün v1 ödemeler böyle düşüyordu). Zarf yalnız bilinen alanlarla kurulur; imzalı değerler değişmez, sayılar yazıya çevrilir. */
const nesne = (x) => !!x && typeof x === "object" && !Array.isArray(x), ALAN = ["from", "to", "value", "validAfter", "validBefore", "nonce"];
function sade(y) {
  const p = y.payload, z = p?.authorization, r = nesne(y.resource) ? y.resource : typeof y.resource === "string" ? { url: y.resource } : null;
  const payload = nesne(p) && nesne(z) && p.prepaid === undefined ? { signature: p.signature, authorization: Object.fromEntries(ALAN.filter((k) => z[k] !== undefined).map((k) => [k, ["number", "bigint"].includes(typeof z[k]) ? String(z[k]) : z[k]])) } : p;
  return { x402Version: y.x402Version, accepted: y.accepted, payload, ...(r && /^https?:\/\//.test(String(r.url)) ? { resource: r } : {}), ...(nesne(y.extensions) ? { extensions: y.extensions } : {}) };
}
/** Seçilen teklif s ile paketi eşitler. Alıcı eski hizmet cüzdanıysa teklif de ona çevrilir (s yerinde değişir: tahsilat aynı nesneyi kullanır). */
export function odemeEsle(y, s, { gelir, hizmet, tavsiye }) {
  if (!y?.accepted || y.accepted.network !== s.network || y.accepted.scheme !== s.scheme) return;
  const to = String(y.payload?.authorization?.to || "").toLowerCase(); if (s.payTo === gelir && gelir !== hizmet && to === hizmet.toLowerCase()) s.payTo = hizmet;
  if (tavsiye && s.payTo === tavsiye && to === gelir.toLowerCase()) s.payTo = gelir; // kodsuz fiyatla imzalanmış: ödeme geçerli, pay yok
  y.accepted = JSON.parse(JSON.stringify(s));
}
/** Reddin nedeni ve düzeltmesi: yalnız paketin kendisine bakılır, zincire sorulmaz, hiçbir şey saklanmaz. */
export function redAcikla(baslik, sart, hata) {
  const son = (cause, fix, detail) => ({ charged: false, cause, ...(detail ? { detail } : {}), fix });
  if (/insufficient|funds/i.test(hata || "")) return son("balance", `Fund the paying wallet with USDC on ${/^solana/.test(sart?.network) ? "Solana" : "Base (native USDC, not USDbC)"}, then sign again.`);
  if (/^allowance/.test(hata || "")) return son("allowance", "This limit was set by the owner of the key. See yours: GET /pay/balance. Only the owner can change it: POST /pay/allowance.", hata.replace(/^allowance: /, ""));
  if (/prepaid/i.test(hata || "")) return son("prepaidBalance", "Top up at /pay/start with the same AGI-KEY header.", hata);
  let y; try { y = odemeCoz(baslik); } catch { return son("header", "PAYMENT-SIGNATURE = base64(JSON.stringify(paymentPayload))", baslikCoz(baslik).hata); }
  if (!sart || y.accepted.network !== sart.network) return son("network", "Choose one of the offers in accepts and sign for its network.", "signed for " + String(y.accepted.network).slice(0, 60));
  if (/^solana/.test(sart.network)) return son("transaction", "Build a fresh transaction from the Solana offer in accepts, including extra.feePayer, and send it at once.");
  const ilk = yerelDenetim({ ...y, accepted: sart }, sart).checks.find((x) => !x.ok); if (ilk) return son(ilk.id, ilk.fix, ilk.detail);
  if (/signature|parity/i.test(hata || "")) return son("signature", `Sign EIP-712 TransferWithAuthorization with domain name "${sart.extra?.name}", version "${sart.extra?.version}", chainId 8453, verifyingContract ${sart.asset}.`);
  if (/must match one of|invalid.request|\(400\)/i.test(hata || "")) return son("format", "The payment service could not read this package. Send x402Version 2 with accepted copied from our offer, and payload with only signature and authorization.");
  return son("refused", "Sign a new payment with a new random nonce. If it fails again, send the same header to /x402-test/check (free).", String(hata || "").slice(0, 120));
}
