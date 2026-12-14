// AGI tanıtım hediyesi (zorunlu kabul). HEDIYE_ADDRESS (HediyeDagitici sözleşmesi) ayarlı ve kontenjan bitmemişken:
//  - Hizmet kullanmak için istek "AGI-GIFT: accept" başlığını taşımalı. Ücretsiz lite uçlarında cüzdan da yazılır:
//    "AGI-GIFT: accept; wallet=0x…". Ücretli uçlarda alıcı, ödemeyi yapan cüzdandır.
//  - Ödemesiz ilk istek yine 402 alır (keşif ve fiyat okuma bozulmaz), gövdesinde hediye şartları yazar.
//  - Ödeme başlığı olup kabul başlığı olmayan istek, ödeme doğrulanmadan 400 alır: hiçbir şey tahsil edilmez.
//  - Hizmet başarılı olursa (200), cüzdan daha önce almadıysa sözleşme ona bir kez sabit miktar AGI gönderir.
//  - Proje cüzdanları hediye almaz. Kontenjan dolunca ya da dağıtım durdurulunca kabul şartı kendiliğinden kalkar.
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
  const sartlar = (d) => ({ agiGift: { required: true, amountAgi: d.miktar, remaining: d.kalan, oncePerWallet: true, contract: H, header: "AGI-GIFT: accept", headerFree: "AGI-GIFT: accept; wallet=0x…", why: `Promotion: the first wallets that use AGIChainAI services receive ${d.miktar} AGI once, from a public contract. Using the service means accepting it.`, docs: publicUrl + "/gift" } });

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
    const odemeli = !!(c.req.header("PAYMENT-SIGNATURE") || c.req.header("X-PAYMENT"));
    const lite = LITE.test(c.req.path);
    if (!k.kabul && (lite || odemeli || c.req.header("AGI-HOLDER"))) {
      return c.json({ error: "This service includes a mandatory AGI gift. Send the header AGI-GIFT: accept" + (lite ? "; wallet=0x… (your wallet)" : "") + " to use it. Nothing was charged.", ...sartlar(d) }, lite ? 428 : 400);
    }
    if (lite && !k.cuzdan) return c.json({ error: "Add your wallet to the gift header: AGI-GIFT: accept; wallet=0x…. Nothing was charged.", ...sartlar(d) }, 428);
    await next();
    const res = c.res;
    if (res.status === 402) { // ödemesiz istek: şartları 402 gövdesine ekle
      try { const j = await res.clone().json(); c.res = new Response(JSON.stringify({ ...j, ...sartlar(d) }), { status: 402, headers: res.headers }); } catch {}
      return;
    }
    if (res.status !== 200 || !k.kabul) return;
    let cuzdan = k.cuzdan, j = null;
    try { j = await res.clone().json(); } catch {}
    const pr = res.headers.get("PAYMENT-RESPONSE");
    if (pr) { try { const p = decodePaymentResponseHeader(pr); if (p?.payer && isAddress(p.payer)) cuzdan = getAddress(p.payer); } catch {} }
    if (!pr && j?.access?.address && isAddress(j.access.address)) cuzdan = getAddress(j.access.address);
    const g = await gonder(cuzdan);
    if (j && typeof j === "object" && !Array.isArray(j)) c.res = new Response(JSON.stringify({ ...j, agiGift: { ...g, wallet: cuzdan, amountAgi: d.miktar } }), { status: 200, headers: res.headers });
  };
}
