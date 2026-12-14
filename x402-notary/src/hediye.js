// AGI tanıtım hediyesi (İSTEĞE BAĞLI; kullanıcı kararı 14 Aralık). HEDIYE_ADDRESS (HediyeDagitici) ayarlı ve kontenjan sürerken:
//  - Hiçbir istek reddedilmez. Başlık göndermeyen hizmeti aynen kullanır (standart x402 istemcileri bu başlığı bilmez).
//  - "AGI-GIFT: accept" başlığını gönderen, hizmet başarılı olursa (200) bir kez sabit miktar AGI alır.
//    Ücretli uçlarda alıcı ödeyen cüzdandır; ücretsiz lite uçlarında cüzdan başlıkta yazılır: "AGI-GIFT: accept; wallet=0x…".
//  - 402 gövdesi ve /gift teklifi duyurur. Proje cüzdanları hediye almaz.
import { isAddress, getAddress, parseAbi, formatEther } from "viem";
import { decodePaymentResponseHeader } from "@x402/core/http";

export const HEDIYE_ABI = parseAbi([
  "function gonder(address alici)",
  "function aldi(address) view returns (bool)",
  "function kalan() view returns (uint256)",
  "function miktar() view returns (uint256)",
  "function durduruldu() view returns (bool)",
]);
export const HEDIYE_YOLLARI = [/^\/tx-check(\/lite)?$/, /^\/token-check(\/lite)?$/, /^\/exit-check(\/lite)?$/, /^\/exit-guard$/, /^\/lp-lock$/, /^\/lp-watch$/, /^\/notarize$/, /^\/base\/(gas|price|balance)$/, /^\/compress$/, /^\/route\/[a-z-]+$/];
const LITE = /\/lite$/;
const ASGARI_GAS = 3_000_000_000_000n; // 0.000003 ETH: bunun altında hediye gönderilmez (hizmet yine verilir)

export function kabulOku(baslik) {
  if (!baslik) return { kabul: false };
  const s = String(baslik).toLowerCase();
  if (!/(^|[\s;,])accept([\s;,]|$)/.test(s)) return { kabul: false };
  const m = String(baslik).match(/wallet\s*=\s*(0x[0-9a-fA-F]{40})/);
  return { kabul: true, cuzdan: m && isAddress(m[1]) ? getAddress(m[1]) : null };
}

export function hediyeKur({ okur, yazar, adres, haric = [], publicUrl }) {
  const H = adres ? getAddress(adres) : null;
  const disla = new Set(haric.filter(Boolean).map((a) => a.toLowerCase()));
  let durumOnbellek = null;
  async function durum() {
    if (!H) return { aktif: false };
    if (durumOnbellek && Date.now() - durumOnbellek.t < 60_000) return durumOnbellek.v;
    try {
      const [kalan, miktar, dur] = await Promise.all([
        okur.readContract({ address: H, abi: HEDIYE_ABI, functionName: "kalan" }),
        okur.readContract({ address: H, abi: HEDIYE_ABI, functionName: "miktar" }),
        okur.readContract({ address: H, abi: HEDIYE_ABI, functionName: "durduruldu" }),
      ]);
      const v = { aktif: !dur && kalan > 0n, kalan: Number(kalan), miktar: formatEther(miktar) };
      durumOnbellek = { t: Date.now(), v }; return v;
    } catch { return durumOnbellek?.v || { aktif: false }; } // okunamazsa hizmeti engelleme
  }
  const sartlar = (d) => ({ agiGift: { optional: true, amountAgi: d.miktar, remaining: d.kalan, oncePerWallet: true, contract: H, header: "AGI-GIFT: accept", headerFree: "AGI-GIFT: accept; wallet=0x…", why: `Optional promotion: add the header and the first wallets that use AGIChainAI services receive ${d.miktar} AGI once, from a public contract. Without the header the service works exactly the same.`, docs: publicUrl + "/gift" } });

  async function gonder(cuzdan) {
    if (!cuzdan || disla.has(cuzdan.toLowerCase())) return { status: "not-eligible" };
    try {
      if (await okur.readContract({ address: H, abi: HEDIYE_ABI, functionName: "aldi", args: [cuzdan] })) return { status: "already-received" };
      const gas = await okur.getBalance({ address: yazar.account.address });
      if (gas < ASGARI_GAS) return { status: "pending", note: "gift sender is out of gas; it will not be retried automatically" };
      const { request } = await okur.simulateContract({ account: yazar.account, address: H, abi: HEDIYE_ABI, functionName: "gonder", args: [cuzdan] });
      const tx = await yazar.writeContract(request);
      durumOnbellek = null;
      return { status: "sent", tx };
    } catch (e) { return { status: "failed", error: String(e.shortMessage || e.message || e).slice(0, 160) }; }
  }

  // Hono ara katmanı
  return async (c, next) => {
    if (!H || !HEDIYE_YOLLARI.some((r) => r.test(c.req.path))) return next();
    const d = await durum();
    if (!d.aktif) return next();
    const k = kabulOku(c.req.header("AGI-GIFT"));
    await next();
    const res = c.res;
    if (res.status === 402) { // ödemesiz istek: şartları 402 gövdesine ekle
      try { const j = await res.clone().json(); c.res = new Response(JSON.stringify({ ...j, ...sartlar(d) }), { status: 402, headers: res.headers }); } catch {}
      return;
    }
    if (res.status !== 200 || !k.kabul) return;
    if (LITE.test(c.req.path) && !k.cuzdan) { // hizmet verildi; hediye için cüzdan gerekli
      try { const j0 = await res.clone().json(); if (j0 && typeof j0 === "object" && !Array.isArray(j0)) c.res = new Response(JSON.stringify({ ...j0, agiGift: { status: "need-wallet", note: "Add your wallet to receive the gift: AGI-GIFT: accept; wallet=0x…" } }), { status: 200, headers: res.headers }); } catch {}
      return;
    }
    let cuzdan = k.cuzdan, j = null;
    try { j = await res.clone().json(); } catch {}
    const pr = res.headers.get("PAYMENT-RESPONSE");
    if (pr) { try { const p = decodePaymentResponseHeader(pr); if (p?.payer && isAddress(p.payer)) cuzdan = getAddress(p.payer); } catch {} }
    if (!pr && j?.access?.address && isAddress(j.access.address)) cuzdan = getAddress(j.access.address);
    const g = await gonder(cuzdan);
    if (j && typeof j === "object" && !Array.isArray(j)) c.res = new Response(JSON.stringify({ ...j, agiGift: { ...g, wallet: cuzdan, amountAgi: d.miktar } }), { status: 200, headers: res.headers });
  };
}
