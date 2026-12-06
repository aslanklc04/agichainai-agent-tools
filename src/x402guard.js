// x402 ödeme koruması: ajan, yalnızca önceden gördüğü (ilan edilen) fiyatı, alıcıyı ve varlığı öder.
//
// Sorun: @x402/fetch, ikinci isteğe gelen 402 yanıtında sunucu ne isterse onu imzalar (varsayılan tavan $1).
// Bir istemci fiyatı ilk "yoklama" isteğinde kontrol edip ödemeyi ikinci istekte yaparsa, sunucu (ya da araya
// giren biri) ikinci 402'de daha yüksek bir tutar ya da başka bir alıcı adresi isteyebilir.
// Bkz. coinbase/x402 #3866 ve coinbase/agentkit #1667 (maxPaymentUsdc yok sayılıyordu).
//
// pinnedPaymentPolicy, wrapFetchWithPaymentFromConfig({ policies: [...] }) ile kullanılan bir PaymentPolicy döndürür:
// gelen seçeneklerden yalnızca ağı, varlığı ve alıcısı sabitlenmiş, tutarı tavanın altında olanları bırakır.
// Hiçbiri kalmazsa SDK ödeme oluşturmaz ve hata verir; imza atılmaz.

import { getAddress } from "viem";
export { sanctionsPolicy, screenAddress, loadOfacList } from "./sanctions.js";

/**
 * @param {object} p
 * @param {string} p.network   ör. "eip155:8453"
 * @param {string} p.asset     ödeme varlığı (ör. Base USDC)
 * @param {bigint|string} p.maxAmount  atomik birimde en yüksek tutar (USDC için 6 ondalık)
 * @param {string} [p.payTo]   beklenen alıcı; verilirse başka alıcıya ödeme yapılmaz
 * @param {(reason: string, req: any) => void} [p.onReject] reddedilen her seçenek için çağrılır
 */
export function pinnedPaymentPolicy({ network, asset, maxAmount, payTo, onReject }) {
  const max = BigInt(maxAmount);
  const a = getAddress(asset);
  const to = payTo ? getAddress(payTo) : null;
  return (_version, reqs) => reqs.filter((r) => {
    const why = rejectReason(r, { network, asset: a, max, payTo: to });
    if (why && onReject) onReject(why, r);
    return !why;
  });
}

function rejectReason(r, { network, asset, max, payTo }) {
  if (r.scheme !== "exact") return `scheme ${r.scheme} not allowed`;
  if (r.network !== network) return `network ${r.network} not allowed`;
  let ra, rp;
  try { ra = getAddress(r.asset); } catch { return "invalid asset"; }
  if (ra !== asset) return `asset ${r.asset} not allowed`;
  const amt = r.amount ?? r.maxAmountRequired;
  if (!/^\d+$/.test(String(amt ?? ""))) return "invalid amount";
  if (BigInt(amt) > max) return `amount ${amt} above cap ${max}`;
  if (payTo) {
    try { rp = getAddress(r.payTo); } catch { return "invalid payTo"; }
    if (rp !== payTo) return `payTo ${r.payTo} differs from the advertised ${payTo}`;
  }
  return null;
}

/**
 * Yoklamada görülen 402 seçeneğini sabitleyen hazır ayar: aynı ağ, aynı varlık, aynı alıcı ve
 * en fazla yoklamadaki tutar (ve hiçbir durumda capAmount'tan fazla değil).
 */
export function pinFromProbe(probeReq, capAmount, onReject) {
  const seen = BigInt(probeReq.amount ?? probeReq.maxAmountRequired);
  const cap = BigInt(capAmount);
  return pinnedPaymentPolicy({
    network: probeReq.network,
    asset: probeReq.asset,
    payTo: probeReq.payTo,
    maxAmount: seen < cap ? seen : cap,
    onReject,
  });
}
