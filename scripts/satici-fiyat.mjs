// Yönlendiricinin satın aldığı satıcılar hâlâ katalogdaki fiyatı ve alıcıyı mı istiyor? Ödeme yapmaz, yalnız 402 cevabını okur.
// Fark varsa çıkış kodu 1: GitHub depo sahibine e-posta atar. Erişilemeyen satıcı yalnız yazılır.
import { KATALOG } from "../x402-notary/src/yonlendirici-katalog.js";
const ORNEK = { "web-search": { query: "x402 payment protocol" }, "web-extract": { url: "https://example.com" }, "token-price": { symbol: "ETH" } }, USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"; let kotu = 0;
for (const [gorev, girdi] of Object.entries(ORNEK)) for (const s of KATALOG[gorev]) {
  let sonuc = "ulaşılamadı";
  for (let i = 0; i < 3; i++) {
    try {
      const [u, o] = s.istek(girdi), r = await fetch(u, { ...o, signal: AbortSignal.timeout(15000) }), t = await r.text(), h = r.headers.get("payment-required"); if (r.status !== 402) { sonuc = "402 yerine " + r.status; } else {
        const a = (JSON.parse(h ? Buffer.from(h, "base64").toString() : t).accepts || []).filter((x) => x.scheme === "exact" && /^(eip155:8453|base)$/.test(x.network) && String(x.asset).toLowerCase() === USDC), f = a.map((x) => Number(x.amount ?? x.maxAmountRequired));
        const uyan = a.some((x) => Number(x.amount ?? x.maxAmountRequired) <= Number(s.fiyat) && String(x.payTo).toLowerCase() === s.payTo.toLowerCase()); sonuc = uyan ? "tamam" : "FARKLI: istediği " + f.join("/") + ", katalog " + s.fiyat + (a.some((x) => String(x.payTo).toLowerCase() === s.payTo.toLowerCase()) ? "" : ", alıcı adresi de değişmiş"); break;
      }
    } catch (e) { sonuc = "ulaşılamadı " + String(e.message).slice(0, 60); }
    await new Promise((r) => setTimeout(r, 4000));
  }
  if (sonuc.startsWith("FARKLI")) kotu++; console.log("####", gorev, s.id, sonuc);
}
if (kotu) { console.error(kotu + " satıcı artık katalogdaki koşulları istemiyor: x402-notary/src/yonlendirici-katalog.js güncellenmeli"); process.exitCode = 1; }
