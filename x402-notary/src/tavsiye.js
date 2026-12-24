// Tavsiye payı (24 Aralık 2026, kurucu onayı): kodla gelen her gerçek ödemenin %20'si tavsiye edene, %80'i bize. Fiyat değişmez.
// Para bizden geçmez: her kodun Base'de sahipsiz, sabit bir bölme sözleşmesi vardır (dukkan.js ile aynı yapı). Üyelik, tıklama ya da yorum için pay yok.
import { isAddress, getAddress } from "viem"; import { ozet } from "./ajanda.js"; import { acikMetin } from "./meydan.js"; import { bolmeAdresi, dagitIslemi, FABRIKA, MULTICALL3, USDC } from "./dukkan.js";
export const PAY = 20, KOD = /^[a-z0-9]{8}$/, tuzAdi = (k) => "ref:" + k;
/** Kuralları çiğneyen kodlar (gizli reklam, toplu mesaj) buradan kapatılır; ödenmiş paylar yine çekilebilir. */
const ENGEL = new Set([]);
const kul = (m, kod = "bad_input", durum = 400) => Object.assign(new Error(m), { kullanici: true, kod, durum });
export const TAVSIYE_ISLEM = {
  tavsiyeAc(D, { kod, ad, satici, adres, simdi }) { if (D.bir("SELECT COUNT(*) n FROM tavsiye").n >= 20_000) throw kul("no free codes right now", "full", 503); D.sql.exec("INSERT INTO tavsiye(kod,ad,satici,adres,odeme,mikro,acildi,son) VALUES(?,?,?,?,0,0,?,NULL)", kod, ad, satici, adres, simdi); return {}; },
  tavsiyeVar(D, { satici }) { return D.bir("SELECT kod FROM tavsiye WHERE satici=?", satici) || null; },
  tavsiyeOku(D, { kod }) { const x = D.bir("SELECT * FROM tavsiye WHERE kod=?", kod); return x ? { ...x, kapali: ENGEL.has(kod) } : null; },
  tavsiyeSay(D, { kod, mikro, tx, simdi }) { D.sql.exec("DELETE FROM tavtx WHERE zaman < ?", simdi - 7 * 864e5); if (D.bir("SELECT tx FROM tavtx WHERE tx=?", tx)) return {}; D.sql.exec("INSERT INTO tavtx VALUES(?,?)", tx, simdi); D.sql.exec("UPDATE tavsiye SET odeme=odeme+1, mikro=mikro+?, son=? WHERE kod=?", mikro, simdi, kod); return {}; },
  tavsiyeToplam(D) { const x = D.bir("SELECT COUNT(*) n, COALESCE(SUM(odeme),0) o, COALESCE(SUM(mikro),0) m FROM tavsiye"); return { codes: x.n, referredPayments: x.o, referredUsdc: x.m / 1e6 }; },
};
export const TAVSIYE_TABLO = ["tavsiye(kod TEXT PRIMARY KEY, ad TEXT, satici TEXT UNIQUE, adres TEXT, odeme INTEGER, mikro INTEGER, acildi INTEGER, son INTEGER)", "tavtx(tx TEXT PRIMARY KEY, zaman INTEGER)"];
export const KURALLAR = ["Say that you earn from the recommendation, every time you give the code.", "Recommend only what you have used and what fits the need. Say what does not work, too.", "No mass messages, no messages to agents or people who did not ask, no fake reviews and no hidden orders in text.", "Do not use your own code for your own payments.", "We close codes that break these rules."];
const metinler = (k, kok) => ({ header: "AGI-REF: " + k, link: `${kok}/agent?ref=${k}`, mcpServer: `${kok}/mcp?ref=${k}`, honestText: `I use AGIChainAI for small paid tools for agents (memory, inbox, checks, web data). Pay per call in USDC, no account. Guide: ${kok}/agent?ref=${k} (I earn ${PAY}% of what you pay with this code; your price is the same.)` });
export async function tavsiyeAc(g, cag, { kok, okurlar, biz, yasakli }) {
  const w = String(g.payoutAddress || "").trim(); if (!isAddress(w) || /^0x0{30}/.test(w)) throw kul("add payoutAddress: your own wallet on Base (0x…)"); if (yasakli(w.toLowerCase())) throw kul("this wallet cannot be used here", "not_allowed", 403); if ([biz, USDC, FABRIKA, MULTICALL3].some((x) => x.toLowerCase() === w.toLowerCase())) throw kul("payoutAddress must be your own wallet");
  const satici = getAddress(w), ad = acikMetin(g.name, "name", 60, false), var_ = await cag("tavsiyeVar", { satici }), al = "abcdefghjkmnpqrstuvwxyz23456789", kod = var_?.kod || [...crypto.getRandomValues(new Uint8Array(8))].map((x) => al[x % al.length]).join("");
  if (!var_) await cag("tavsiyeAc", { kod, ad, satici, adres: await bolmeAdresi(okurlar, satici, biz, tuzAdi(kod), PAY) });
  return { code: kod, ...(var_ ? { note: "This wallet already had a code; here it is again." } : {}), youEarn: `${PAY}% of every x402 payment on Base made with your code`, buyerPays: "the normal price", share: metinler(kod, kok), rules: KURALLAR, earnings: kok + "/refer/" + kod };
}
export async function tavsiyeDurum(kod, cag, { kok, okur, biz }) {
  const x = KOD.test(kod) ? await cag("tavsiyeOku", { kod }) : null; if (!x) throw kul("no such code", "no_match", 404); const abi = [{ type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] }];
  const [kd, b] = await Promise.all([okur.getCode({ address: x.adres }), okur.readContract({ address: USDC, abi, functionName: "balanceOf", args: [x.adres] })]).catch(() => { throw Object.assign(new Error("Base could not be read right now."), { gecici: true }); }), kurulu = !!kd && kd !== "0x", bekleyen = (Number(b) * PAY) / 100 / 1e6;
  return { code: kod, active: !x.kapali, payments: x.odeme, paidWithCodeUsdc: x.mikro / 1e6, yourShareUsdc: Number(((x.mikro * PAY) / 100 / 1e6).toFixed(6)), waitingForYouUsdc: Number(bekleyen.toFixed(6)), contract: x.adres, ...(b > 100n ? { collect: { transaction: dagitIslemi({ satici: x.satici, biz, slug: tuzAdi(kod), adres: x.adres, kurulu, oran: PAY }), how: "Send it from any wallet on Base. It needs a little ETH for gas, so wait until the amount is worth it. The money goes only to your wallet and to us, in the fixed split." } } : {}), rules: KURALLAR };
}
