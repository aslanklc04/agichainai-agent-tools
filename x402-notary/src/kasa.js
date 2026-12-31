// Ön ödemeli bakiye (24 Aralık 2026): BTC, ETH, SOL, USDC, USDT ile yükleme. Para DOĞRUDAN kurucunun cüzdanına gider; burada anahtar ya da para tutulmaz.
// Bakiye yalnız kendi hizmetlerimizde kullanılır; başkasına aktarılamaz, geri çekilemez. Müşteri anahtarı saklanmaz, yalnız SHA-256 özeti durur.
// Ödeme eşleştirme: her faturanın tutarı benzersizdir (son haneler), bu yüzden zincirde görülen başkasına ait bir işlem sahiplenilemez.
import { HARCLIK_TABLO, HARCLIK_ISLEM } from "./harclik.js"; import { SAGLAM_TABLO, SAGLAM_ISLEM, saglamAlarm } from "./saglam.js"; import { PAKET_TABLO, PAKET_TUR_TABLO, PAKET_ISLEM } from "./paket.js";
import { formatUnits } from "viem/utils";
import { odemeIslemi, coinBul, COINLER, USDC } from "./cevir.js";
export const SURE_DK = 60, SAKLA_GUN = 7, AZAMI_USD = 100;
const S = (sembol, ondalik, kontrat, asgari, ek = {}) => ({ sembol, ondalik, kontrat, asgari, ...ek });
export const AGLAR = {
  base: { ad: "Base", onay: 5, V: { USDC: S("USDC", 6, "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", 1), USDT: S("USDT", 6, "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2", 1), ETH: S("ETH", 18, null, 1, { fiyat: "ETH" }), BTC: S("cbBTC", 8, "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", 5, { fiyat: "BTC", not: "Send cbBTC (Bitcoin on Base), not native BTC." }) } },
  ethereum: { ad: "Ethereum", onay: 6, V: { USDC: S("USDC", 6, "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", 10), USDT: S("USDT", 6, "0xdAC17F958D2ee523a2206206994597C13D831ec7", 10), ETH: S("ETH", 18, null, 10, { fiyat: "ETH" }), BTC: S("WBTC", 8, "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", 10, { fiyat: "BTC", not: "Send WBTC, not native BTC." }) } },
  solana: { ad: "Solana", V: { USDC: S("USDC", 6, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", 1), USDT: S("USDT", 6, "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", 1), SOL: S("SOL", 9, null, 1, { fiyat: "SOL" }) } },
  bitcoin: { ad: "Bitcoin", V: { BTC: S("BTC", 8, null, 10, { fiyat: "BTC" }) } },
};
const kul = (m, kod = "bad_input", durum = 400) => Object.assign(new Error(m), { kullanici: true, kod, durum }), gec = (m) => Object.assign(new Error(m), { gecici: true });
export const ozetAl = async (k) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k)))].map((x) => x.toString(16).padStart(2, "0")).join("");
export const anahtarUret = () => "agk_" + [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, "0")).join("");
export const anahtarMi = (k) => /^agk_[0-9a-f]{64}$/.test(String(k || ""));
/** İki bağımsız borsanın fiyatı; %2'den fazla ayrışırsa fatura kesilmez. */
export async function fiyatAl(k, f) {
  const j = async (u) => { try { const r = await f(u, { signal: AbortSignal.timeout(5000) }); return r.ok ? await r.json() : null; } catch { return null; } };
  const [a, b] = await Promise.all([j(`https://api.coinbase.com/v2/prices/${k}-USD/spot`), j(`https://api.kraken.com/0/public/Ticker?pair=${k === "BTC" ? "XBT" : k}USD`)]), x = Number(a?.data?.amount), y = Number(Object.values(b?.result || {})[0]?.c?.[0]);
  if (!(x > 0) || !(y > 0) || Math.abs(x - y) / y > 0.02) throw gec("The live price could not be confirmed right now."); return Math.min(x, y);
}
/** USD (mikro) → en küçük birim: yuvarlanır, sona benzersiz ek gelir. */
export function tutarlar(v, mikro, fiyat) {
  const cent = BigInt(mikro); if (!v.fiyat) return { taban: cent, birim: 1n, ekSinir: 9999 };
  const ham = (cent * 10n ** BigInt(v.ondalik) * 100n) / (BigInt(Math.round(fiyat * 100)) * 1_000_000n), birim = v.ondalik === 18 ? 10n ** 8n : 1n, ekSinir = v.ondalik === 8 ? 99 : 9999, adim = birim * (v.ondalik === 8 ? 1n : 10_000n);
  return { taban: ((ham + adim - 1n) / adim) * adim, birim, ekSinir };
}
export const degerMikro = (v, tutar, fiyat) => (v.fiyat ? Number((BigInt(tutar) * BigInt(Math.round(fiyat * 100)) * 10_000n) / 10n ** BigInt(v.ondalik)) : Number(tutar));

export class Kasa {
  constructor(durum) { this.d = durum; this.sql = durum.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS fatura(id TEXT PRIMARY KEY, sahip TEXT, ag TEXT, varlik TEXT, tutar TEXT, fiyat REAL, mikro INTEGER, acildi INTEGER, tx TEXT, UNIQUE(ag, varlik, tutar))"); this.sql.exec("CREATE TABLE IF NOT EXISTS hesap(sahip TEXT PRIMARY KEY, bakiye INTEGER, yuklenen INTEGER, son INTEGER)"); this.sql.exec("CREATE TABLE IF NOT EXISTS islem(tx TEXT PRIMARY KEY, zaman INTEGER)"); this.sql.exec("CREATE TABLE IF NOT EXISTS toplam(ay TEXT, varlik TEXT, mikro INTEGER, adet INTEGER, PRIMARY KEY(ay, varlik))"); this.sql.exec("CREATE TABLE IF NOT EXISTS " + PAKET_TABLO); this.sql.exec("CREATE TABLE IF NOT EXISTS " + PAKET_TUR_TABLO); for (const t of [...SAGLAM_TABLO, ...HARCLIK_TABLO]) this.sql.exec("CREATE TABLE IF NOT EXISTS " + t); }
  async alarm() { await saglamAlarm(this); }
  bir(q, ...a) { return [...this.sql.exec(q, ...a)][0]; }
  ac({ sahip, ag, varlik, taban, birim, ekSinir, fiyat, simdi = Date.now() }) {
    this.sql.exec("DELETE FROM fatura WHERE tx IS NULL AND acildi < ?", simdi - SAKLA_GUN * 864e5);
    const v = AGLAR[ag].V[varlik]; for (let i = 0; i < 40; i++) { const t = String(BigInt(taban) + BigInt(birim) * BigInt(1 + (crypto.getRandomValues(new Uint32Array(1))[0] % ekSinir))); if (this.bir("SELECT id FROM fatura WHERE ag=? AND varlik=? AND tutar=?", ag, varlik, t)) continue; const id = crypto.randomUUID(); this.sql.exec("INSERT INTO fatura VALUES(?,?,?,?,?,?,?,?,NULL)", id, sahip, ag, varlik, t, fiyat || 0, degerMikro(v, t, fiyat), simdi); return { id, tutar: t }; }
    return { hata: "busy" };
  }
  oku({ id, sahip }) { const f = this.bir("SELECT * FROM fatura WHERE id=? AND sahip=?", id, sahip); return f || null; }
  /** Zincirde doğrulanmış ödemeyi TEK kez bakiyeye yazar (tek iş parçacığı; işlem ve fatura ikisi de bir kez kullanılır). */
  yaz({ id, sahip, tx, mikro, simdi = Date.now() }) {
    const f = this.oku({ id, sahip }); if (!f) return { hata: "not_found" }; if (f.tx) return f.tx === tx ? { bakiye: this.bakiye({ sahip }).bakiye, tekrar: true } : { hata: "already_paid" };
    const anah = f.ag === "bitcoin" ? tx + ":" + f.tutar : f.ag + ":" + tx + ":" + f.varlik + ":" + f.tutar; if (this.bir("SELECT tx FROM islem WHERE tx=?", anah)) return { hata: "tx_used" };
    const m = Math.min(mikro, f.mikro); this.sql.exec("INSERT INTO islem VALUES(?,?)", anah, simdi); this.sql.exec("UPDATE fatura SET tx=? WHERE id=?", tx, id);
    this.sql.exec("INSERT INTO hesap VALUES(?,?,?,?) ON CONFLICT(sahip) DO UPDATE SET bakiye=bakiye+excluded.bakiye, yuklenen=yuklenen+excluded.yuklenen, son=excluded.son", sahip, m, m, simdi); const ay = new Date(simdi).toISOString().slice(0, 7); this.sql.exec("INSERT INTO toplam VALUES(?,?,?,1) ON CONFLICT(ay,varlik) DO UPDATE SET mikro=mikro+excluded.mikro, adet=adet+1", ay, f.ag + "/" + f.varlik, m);
    return { bakiye: this.bakiye({ sahip }).bakiye, eklenen: m };
  }
  bakiye({ sahip }) { return { bakiye: this.bir("SELECT bakiye FROM hesap WHERE sahip=?", sahip)?.bakiye ?? null }; }
  harca({ sahip, mikro, simdi = Date.now() }) { const b = this.bakiye({ sahip }).bakiye; if (!Number.isInteger(mikro) || mikro <= 0 || b === null || b < mikro) return { hata: "low_balance", bakiye: b }; this.sql.exec("UPDATE hesap SET bakiye=bakiye-?, son=? WHERE sahip=?", mikro, simdi, sahip); return { bakiye: b - mikro, no: crypto.randomUUID() }; }
  toplamlar() { return { aylar: [...this.sql.exec("SELECT * FROM toplam ORDER BY ay DESC")] }; }
  async fetch(ist) { const y = new URL(ist.url).pathname.slice(1), g = await ist.json().catch(() => ({})); if (Object.hasOwn(HARCLIK_ISLEM, y)) return Response.json(HARCLIK_ISLEM[y](this, g) ?? null); if (Object.hasOwn(SAGLAM_ISLEM, y)) return Response.json((await SAGLAM_ISLEM[y](this, g)) ?? null); if (Object.hasOwn(PAKET_ISLEM, y) && y !== "paketTur") return Response.json(PAKET_ISLEM[y](this, g) ?? null); if (!["ac", "oku", "yaz", "bakiye", "harca", "toplamlar"].includes(y)) return new Response(null, { status: 404 }); return Response.json(this[y](g) ?? null); }
}

const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
/** Zincirde: doğru alıcı + doğru varlık + TAM tutar + başarılı + yeterli onay. Döner: { zaman(sn) }. */
export async function zincirdeBak({ ag, varlik, tutar, tx, alici }, { okur, ethOkur, fetchFn: f, solRpc }) {
  const v = AGLAR[ag].V[varlik], t = BigInt(tutar), tutmuyor = () => kul(`this transaction does not send exactly ${formatUnits(t, v.ondalik)} ${v.sembol} to ${alici}`, "payment_mismatch", 422), bekle = (m) => Object.assign(kul(m, "not_confirmed_yet", 409), { tekrar: true });
  if (ag === "base" || ag === "ethereum") {
    if (!/^0x[0-9a-fA-F]{64}$/.test(tx)) throw kul("tx must be a 0x transaction hash"); const k = ag === "base" ? okur : ethOkur; let r; for (let i = 0; !r; i++) try { r = await k.getTransactionReceipt({ hash: tx }); } catch (e) { if (/not be found|NotFound/i.test(e.name + e.message)) throw bekle("this transaction is not on the network yet; try again in a minute"); if (i < 2) { await new Promise((z) => setTimeout(z, 300 * (i + 1))); continue; } console.error("ZINCIR", ag, String(e?.details || e?.shortMessage || e?.message || e).slice(0, 160)); throw gec("The chain could not be read right now."); }
    if (r.status !== "success") throw kul("this transaction failed on the network", "payment_mismatch", 422);
    let kimden = null; if (v.kontrat) { const lg = r.logs.find((l) => l.address.toLowerCase() === v.kontrat.toLowerCase() && l.topics[0] === TRANSFER && l.topics.length === 3 && "0x" + l.topics[2].slice(26).toLowerCase() === alici.toLowerCase() && BigInt(l.data) === t); if (!lg) throw tutmuyor(); kimden = "0x" + lg.topics[1].slice(26); }
    else { const x = await k.getTransaction({ hash: tx }).catch(() => { throw gec("The chain could not be read right now."); }); if ((x.to || "").toLowerCase() !== alici.toLowerCase() || x.value !== t) throw tutmuyor(); }
    const [son, blok] = await Promise.all([k.getBlockNumber(), k.getBlock({ blockNumber: r.blockNumber })]).catch(() => { throw gec("The chain could not be read right now."); }); if (son - r.blockNumber + 1n < BigInt(AGLAR[ag].onay)) throw bekle("waiting for a few more blocks; try again in a minute"); return { zaman: Number(blok.timestamp), kimden };
  }
  if (ag === "solana") {
    if (!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(tx)) throw kul("tx must be a Solana transaction signature"); let j = null, okundu = false; // birden çok sunucu: biri engellerse ya da işlemi henüz görmediyse diğerine sorulur
    for (const u of [].concat(solRpc)) { try { const r = await f(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: [tx, { encoding: "jsonParsed", commitment: "finalized", maxSupportedTransactionVersion: 0 }] }), signal: AbortSignal.timeout(7000) }), y = await r.json(); if (y.error?.code === -32602) throw kul("tx must be a Solana transaction signature"); if (y.error || !("result" in y)) { console.error("SOL_RPC", new URL(u).host, r.status, String(y.error?.code)); continue; } okundu = true; if (y.result) { j = y; break; } } catch (e) { if (e.kullanici) throw e; console.error("SOL_RPC", new URL(u).host, String(e.name)); } }
    if (!okundu) throw gec("Solana could not be read right now."); if (!j) throw bekle("this transaction is not final yet; try again in a minute"); const { meta, transaction, blockTime } = j.result; if (!meta || meta.err) throw kul("this transaction failed on the network", "payment_mismatch", 422);
    let gelen; if (v.kontrat) { const top = (L) => (L || []).filter((x) => x.owner === alici && x.mint === v.kontrat).reduce((a, x) => a + BigInt(x.uiTokenAmount.amount), 0n); gelen = top(meta.postTokenBalances) - top(meta.preTokenBalances); } else { const i = transaction.message.accountKeys.findIndex((x) => (x.pubkey || x) === alici); gelen = i < 0 ? 0n : BigInt(meta.postBalances[i]) - BigInt(meta.preBalances[i]); }
    if (gelen !== t) throw tutmuyor(); return { zaman: blockTime };
  }
  if (!/^[0-9a-fA-F]{64}$/.test(tx)) throw kul("tx must be a Bitcoin transaction id"); let r; try { r = await f("https://mempool.space/api/tx/" + tx.toLowerCase(), { signal: AbortSignal.timeout(9000) }); } catch { throw gec("Bitcoin could not be read right now."); }
  if (r.status === 404) throw bekle("this transaction is not on the network yet; try again in a minute"); if (!r.ok) throw gec("Bitcoin could not be read right now."); const x = await r.json(); if (!(x.vout || []).some((o) => o.scriptpubkey_address === alici && BigInt(o.value) === t)) throw tutmuyor(); if (!x.status?.confirmed) throw bekle("waiting for the first Bitcoin confirmation (about 10 minutes or more)"); return { zaman: x.status.block_time };
}

/** Uçların iş mantığı. cag(yol, gövde) → Kasa. alicilar: { evm, solana, bitcoin } */
export function kasaKur({ cag, alicilar, okur, ethOkur, fetchFn = (u, i) => fetch(u, i), solRpc = null, kok }) {
  // Solana yalnız kendi sunucu adresimiz (SOLANA_RPC_URL) varken açılır: herkese açık sunucular Worker'ı engelliyor (23 Aralık ölçümü), doğrulanamayan para kabul edilmez.
  const alici = (ag) => (ag === "solana" ? (solRpc ? alicilar.solana : null) : ag === "bitcoin" ? alicilar.bitcoin : alicilar.evm);
  const secenekler = () => Object.entries(AGLAR).filter(([a]) => alici(a)).map(([ag, x]) => ({ network: ag, assets: Object.entries(x.V).map(([k, v]) => ({ asset: k, send: v.sembol, contract: v.kontrat, minUsd: v.asgari, ...(v.not ? { note: v.not } : {}) })) }));
  return {
    secenekler,
    async basla(g, anahtar) {
      const ile = String(g.payWith || "").trim(), yerli = { ETH: "ETH", USDC: "USDC", USDT: "USDT", BTC: "BTC", CBBTC: "BTC" }[ile.toUpperCase()]; if (ile && g.network && String(g.network).toLowerCase() !== "base") throw kul("payWith works on Base; leave network out");
      if (yerli) g = { ...g, network: "base", asset: yerli }; else if (ile) { if (!coinBul(ile)) throw Object.assign(kul("payWith must be a token address on Base or a known symbol"), { ek: { known: Object.keys(COINLER) } }); g = { ...g, network: "base", asset: "USDC" }; }
      const ag = String(g.network || "base").toLowerCase(), k = String(g.asset || "USDC").toUpperCase(), v = Object.hasOwn(AGLAR, ag) && Object.hasOwn(AGLAR[ag].V, k) ? AGLAR[ag].V[k] : null; if (!v || !alici(ag)) throw Object.assign(kul("unknown network or asset"), { ek: { options: secenekler() } });
      const usd = Number(g.usd); if (!(usd >= v.asgari && usd <= AZAMI_USD) || !Number.isInteger(Math.round(usd * 1e4) / 100)) throw kul(`usd must be between ${v.asgari} and ${AZAMI_USD} for this asset, with at most two decimals`);
      if (anahtar && !anahtarMi(anahtar)) throw kul("the AGI-KEY header is not a valid key", "bad_key"); const yeni = anahtar ? null : anahtarUret(), sahip = await ozetAl(anahtar || yeni), fiyat = v.fiyat ? await fiyatAl(v.fiyat, fetchFn) : null, T = tutarlar(v, Math.round(usd * 1e6), fiyat);
      const f = await cag("ac", { sahip, ag, varlik: k, taban: String(T.taban), birim: String(T.birim), ekSinir: T.ekSinir, fiyat }); if (f?.hata || !f?.tutar) throw gec("Too many open payments for this amount.");
      const cevir = ile && !yerli ? await odemeIslemi({ coin: ile, tutar: f.tutar, alici: alici(ag), sahip: g.from }, okur).catch((e) => { throw e.kullanici ? e : gec("The swap could not be prepared right now."); }) : null;
      return { paymentId: f.id, ...(cevir ? { payWith: cevir } : {}), ...(yeni ? { key: yeni, keyNote: "Shown once and not stored by us. Anyone with this key can spend the balance. We cannot restore a lost key." } : {}), send: { network: ag, asset: v.sembol, contract: v.kontrat, to: alici(ag), amount: formatUnits(BigInt(f.tutar), v.ondalik), amountBaseUnits: f.tutar, ...(v.not ? { note: v.not } : {}) }, creditUsd: degerMikro(v, f.tutar, fiyat) / 1e6, expiresAt: new Date(Date.now() + SURE_DK * 6e4).toISOString(), rules: ["Send exactly this amount: the last digits identify your payment.", "Send it straight from your own wallet, not from an exchange that takes its fee out of the amount.", "The balance is for AGIChainAI services only. It cannot be withdrawn or moved to someone else."], next: { method: "POST", url: kok + "/pay/confirm", headers: { "AGI-KEY": "your key" }, body: { paymentId: f.id, tx: "transaction id" } } };
    },
    async onayla(g, anahtar) {
      if (!anahtarMi(anahtar)) throw kul("send your key in the AGI-KEY header", "bad_key", 401); const sahip = await ozetAl(anahtar), f = await cag("oku", { id: String(g.paymentId || ""), sahip }); if (!f) throw kul("no such payment for this key; unpaid requests are deleted after 7 days", "no_match", 404);
      const tx = String(g.tx || "").trim(), txn = f.ag === "solana" ? tx : tx.toLowerCase(); if (f.tx) { if (f.tx !== txn) throw kul("this payment was already confirmed with another transaction", "already_paid", 409); return { status: "confirmed", balanceUsd: (await cag("bakiye", { sahip })).bakiye / 1e6 }; }
      const v = AGLAR[f.ag].V[f.varlik], { zaman } = await zincirdeBak({ ag: f.ag, varlik: f.varlik, tutar: f.tutar, tx: txn, alici: alici(f.ag) }, { okur, ethOkur, fetchFn, solRpc }); if (!zaman || zaman * 1000 < f.acildi - (f.ag === "bitcoin" ? 72e5 : 12e4)) throw kul("this transaction is older than the payment request", "payment_mismatch", 422);
      let mikro = f.mikro; if (v.fiyat && zaman * 1000 > f.acildi + SURE_DK * 6e4) mikro = Math.min(mikro, degerMikro(v, f.tutar, await fiyatAl(v.fiyat, fetchFn))); // geç ödeme: o anki değer
      const r = await cag("yaz", { id: f.id, sahip, tx: txn, mikro }); if (r.hata) throw kul(r.hata === "tx_used" ? "this transaction was already used" : "this payment was already confirmed", r.hata, 409); return { status: "confirmed", creditedUsd: (r.eklenen ?? 0) / 1e6, balanceUsd: r.bakiye / 1e6, use: "Send the AGI-KEY header with any service listed in services." };
    },
    async bakiye(anahtar) { if (!anahtarMi(anahtar)) throw kul("send your key in the AGI-KEY header", "bad_key", 401); const b = (await cag("bakiye", { sahip: await ozetAl(anahtar) })).bakiye; return { balanceUsd: (b ?? 0) / 1e6, funded: b !== null }; },
  };
}
