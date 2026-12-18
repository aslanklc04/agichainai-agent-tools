// B2 doğruluk ölçümü (18 Aralık 2026). Salt okuma; hiçbir işlem gönderilmez.
// Soru: canlı token kontrolümüz (src/tokencheck.js, DEĞİŞTİRİLMEDEN) dolandırıcılığı ne kadar yakalıyor ve
// dolandırıcılık OLMAYAN tokenlara ne sıklıkla yanlış alarm veriyor?
//
// 30 gün beklemeden: 8–40 gün önce açılmış havuzların 7 günlük sonucu bugün zaten zincirde. Kontrolümüzü
// açılıştan 1 saat sonraki zincir durumunda (arşiv RPC) çalıştırır, sonucu bağımsız zincir verisiyle etiketleriz.
//
// A) Tanınmış tokenlar (yanlış alarm): Superchain token listesi + Uniswap varsayılan listesindeki Base tokenları,
//    bugünkü blokta. Bunlar dolandırıcılık değil kabul edilir; DANGER = yanlış alarm.
// B) Yeni açılışlar (Uniswap V2, Aerodrome volatil, Uniswap V4; ETH/WETH çiftli). Etiketler dikkatle ayrılır:
//    - DOLANDIRICILIK_RUG: b1'den sonraki 7 günde likidite bilerek çekildi (V2: LP arzı −%80; V4: ModifyLiquidity
//      ile negatif likidite VE havuz likiditesi −%80) ve çekilmeden önce dışarıdan alım vardı (mağdur kanıtı).
//    - DOLANDIRICILIK_HONEYPOT (yalnız V2, likiditesi çekilmeyenler): [b1,b7] arasında ≥10 alım, ≤2 satım takası.
//    - MAGDURSUZ_CEKILIS: likidite çekildi ama dışarıdan alım kanıtı yok → dolandırıcılık sayılmaz, ölçüme girmez.
//    - BASARISIZ: likidite çekilmeden fiyat/ETH −%90 (satışlarla düştü) → DOLANDIRICILIK DEĞİL.
//    - YASIYOR: diğerleri.
//
// Önceden yazılan ölçütler (18 Aralık, sonuç görülmeden):
//   A1 tanınmış ve likiditesi ≥ $100k tokenlarda DANGER oranı ≤ %2
//   A2 tanınmış ve likiditesi ≥ $100k tokenlarda DANGER+CAUTION oranı ≤ %20
//   B1 dolandırıcılıklarda yakalama (DANGER) ≥ %70
//   B2 dolandırıcılık olmayanlarda (BASARISIZ+YASIYOR) yanlış alarm (DANGER) ≤ %20
//
// Kullanım: node backtest/geri-test-b2.mjs [N_V2=150] [N_V4=150] [tohum=20261218]
import { createPublicClient, custom, getAddress, parseAbi, keccak256, toHex, decodeAbiParameters, encodeFunctionData, decodeFunctionResult } from "viem";
import { base } from "viem/chains";
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { tokenKontrol } from "../src/tokencheck.js";
import { BASE_LP } from "../src/lplock.js";

const N_V2 = Number(process.argv[2] || 150);
const N_V4 = Number(process.argv[3] || 150);
const TOHUM = Number(process.argv[4] || process.env.TOHUM || 20261218);
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const WETH = BASE_LP.weth.toLowerCase();
const SIFIR = "0x0000000000000000000000000000000000000000";
const SAAT = 1800n, HAFTA = 302400n, GUN = 43200n;
const PM = "0x498581ff718922c3f8e6a244956af099b2652b2b";
const SV = "0xa3c0c9b65bad0b08107aa264b0f3db444b867a71";
const TOP = {
  v2Pair: keccak256(toHex("PairCreated(address,address,address,uint256)")),
  aeroPool: keccak256(toHex("PoolCreated(address,address,bool,address,uint256)")),
  v4Init: keccak256(toHex("Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)")),
  v4Mod: keccak256(toHex("ModifyLiquidity(bytes32,address,int24,int24,int256,bytes32)")),
  v4Swap: keccak256(toHex("Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)")),
  swapV2: keccak256(toHex("Swap(address,uint256,uint256,uint256,uint256,address)")),
};
const FAB = { v2: "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6", aero: BASE_LP.aerodrome.factory };
const SV_ABI = parseAbi(["function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)", "function getLiquidity(bytes32 poolId) view returns (uint128 liquidity)"]);

const t0 = Date.now();
let istek = 0, rpcI = 0;
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const hx = (b) => "0x" + b.toString(16);
const sn = () => Math.round((Date.now() - t0) / 1000);
async function ham(method, params) {
  let son;
  for (let k = 0; k < RPC.length * 3; k++) {
    const u = RPC[(rpcI + k) % RPC.length];
    istek++;
    try {
      const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(25000) });
      const j = await r.json().catch(() => null);
      if (j && j.result !== undefined) { rpcI = (rpcI + k) % RPC.length; return j.result; }
      if (j && j.error && /revert|execution reverted/i.test(j.error.message || "")) { const e = new Error(j.error.message); e.code = j.error.code; e.data = j.error.data; throw e; }
      son = new Error(`${u} ${r.status} ${JSON.stringify(j && j.error).slice(0, 160)}`);
    } catch (e) { if (e.code !== undefined) throw e; son = e; }
    await bekle(250 * (k + 1));
  }
  throw son;
}
function istemci(blok) {
  const h = blok === null ? null : hx(blok);
  const sabitle = (method, p) => {
    p = [...(p || [])];
    if (h === null) return { p };
    // Yalnız "latest" sabitlenir: kontrolün kendi geçmiş blok okumaları (token yaşı) olduğu gibi kalır
    const son = (i) => p[i] === undefined || p[i] === "latest" || p[i] === "pending";
    if ((method === "eth_call" || method === "eth_getCode" || method === "eth_getBalance") && son(1)) p[1] = h;
    else if (method === "eth_getStorageAt" && son(2)) p[2] = h;
    else if (method === "eth_getBlockByNumber" && (p[0] === "latest" || p[0] === "pending")) p[0] = h;
    else if (method === "eth_blockNumber") return { sabit: h };
    return { p };
  };
  return createPublicClient({ chain: base, transport: custom({ async request({ method, params }) { const s = sabitle(method, params); if (s.sabit) return s.sabit; return ham(method, s.p); } }), batch: { multicall: { wait: 5 } } });
}
async function loglar(filtre, bas, son, parca = 10000n) {
  const out = []; let hiz = 0;
  for (let a = bas; a <= son; ) {
    let b = a + parca - 1n; if (b > son) b = son;
    try { out.push(...(await ham("eth_getLogs", [{ ...filtre, fromBlock: hx(a), toBlock: hx(b) }]))); a = b + 1n; hiz = 0; }
    catch (e) {
      if (/429|limit reached|rate|too many/i.test(e.message) && ++hiz <= 12) { await bekle(3000 * hiz); continue; }
      if (parca <= 250n) throw e;
      parca /= 2n;
    }
  }
  return out;
}
function rastgele(t) { return () => { t |= 0; t = (t + 0x6d2b79f5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
async function paralel(dizi, n, f) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < dizi.length) { const k = i++; try { await f(dizi[k]); } catch (e) { dizi[k].hata = String(e.shortMessage || e.message).slice(0, 140); } } }));
}
const oran = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const kodlar = (k) => (k.risks || []).filter((x) => x.level !== "info").map((x) => x.code);
// İsteğe bağlı: V4 hook sayımı (yalnız hook kimliği; test edilen tokenların sonucu değil, farklı günlerden)
const HOOK_HAFIZA = process.env.HOOK_SAYIM === "1" ? (() => { try { return { ozet: { hooklar: JSON.parse(readFileSync("../hafiza/hooklar-sayim.json", "utf8")).hooklar } }; } catch { return null; } })() : null;
async function kontrolEt(token, blok) {
  const c = istemci(blok);
  const zaman = blok === null ? Math.floor(Date.now() / 1000) : Number(BigInt((await ham("eth_getBlockByNumber", [hx(blok), false])).timestamp));
  try { const k = await tokenKontrol(c, BASE_LP, token, zaman, HOOK_HAFIZA); const l = k.liquidity && k.liquidity.liquidityUsd; return { verdict: k.verdict, score: k.score, kodlar: kodlar(k), simule: !!(k.simulation && k.simulation.simulated), likiditeUsd: l ? (l.v2Style || 0) + (l.v3 || 0) : 0, lpHukum: k.liquidity ? k.liquidity.verdict : null, yasGun: k.age ? (k.age.olderThan30Days ? ">30" : k.age.days) : null, v4: k.v4Pools ? k.v4Pools.length : 0 }; }
  catch (e) { return { verdict: "ERROR", kodlar: [], hata: String(e.shortMessage || e.message).slice(0, 140) }; }
}

// ---------- A) Tanınmış tokenlar ----------
async function tanınmisListe() {
  const kaynak = [
    ["superchain", "https://raw.githubusercontent.com/ethereum-optimism/ethereum-optimism.github.io/master/optimism.tokenlist.json"],
    ["uniswap", "https://tokens.uniswap.org"],
  ];
  const m = new Map();
  for (const [ad, u] of kaynak) {
    try {
      const j = await (await fetch(u, { signal: AbortSignal.timeout(30000) })).json();
      for (const t of j.tokens || []) if (t.chainId === 8453) { const a = t.address.toLowerCase(); if (a !== WETH && !m.has(a)) m.set(a, { token: getAddress(a), sembol: t.symbol, liste: ad }); }
      console.log(`liste ${ad}: toplam ${m.size}`);
    } catch (e) { console.log(`liste ${ad} okunamadı: ${e.message}`); }
  }
  return [...m.values()];
}

// ---------- B) Yeni açılışlar ----------
async function v2Durum(pair, blok) {
  const c = async (data) => ham("eth_call", [{ to: pair, data }, hx(blok)]);
  const [ts, rz, t0x] = await Promise.all([c("0x18160ddd"), c("0x0902f1ac"), c("0x0dfe1681")]);
  const r0 = BigInt("0x" + rz.slice(2, 66)), r1 = BigInt("0x" + rz.slice(66, 130));
  const wethIlk = ("0x" + t0x.slice(26)).toLowerCase() === WETH;
  return { lpArz: BigInt(ts), weth: wethIlk ? r0 : r1, tok: wethIlk ? r1 : r0, wethIlk };
}
async function v4Durum(id, blok) {
  const c = async (functionName) => decodeFunctionResult({ abi: SV_ABI, functionName, data: await ham("eth_call", [{ to: SV, data: encodeFunctionData({ abi: SV_ABI, functionName, args: [id] }) }, hx(blok)]) });
  const [s0, liq] = await Promise.all([c("getSlot0"), c("getLiquidity")]);
  return { sqrt: s0[0], liq };
}
// currency0 = ETH (adres 0) ya da WETH token1'den küçükse; tokenın ETH fiyat oranı (b7/b1)
const v4FiyatOrani = (h, s1, s7) => {
  if (s1 === 0n || s7 === 0n) return 0;
  const r = Number((s7 * 10n ** 9n) / s1) / 1e9; // token1/token0 fiyat oranının karekökü
  return h.ethIlk ? 1 / (r * r) : r * r;
};

async function main() {
  const simdi = BigInt(await ham("eth_blockNumber", []));
  const bas = simdi - BigInt(process.env.PENCERE_BAS || 40) * GUN, son = simdi - BigInt(process.env.PENCERE_SON || 8) * GUN;
  console.log(`blok ${simdi}; pencere ${bas}..${son}`);
  await ham("eth_call", [{ to: BASE_LP.weth, data: "0x18160ddd" }, hx(bas)]).catch((e) => { throw new Error("Arşiv durumu okunamıyor: " + e.message); });
  const r = rastgele(TOHUM);
  const karistir = (d) => d.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

  // A
  const liste = await tanınmisListe();
  await paralel(liste, 4, async (t) => { t.k = await kontrolEt(t.token, null); });
  console.log(`A bitti: ${liste.length} token, ${sn()} sn, istek ${istek}`);

  // B-V2/Aerodrome: tüm pencere
  const [v2l, aerol] = await Promise.all([loglar({ address: FAB.v2, topics: [TOP.v2Pair] }, bas, son), loglar({ address: FAB.aero, topics: [TOP.aeroPool] }, bas, son)]);
  const adayV2 = [];
  for (const l of v2l) {
    const a = ("0x" + l.topics[1].slice(26)), b = ("0x" + l.topics[2].slice(26));
    if (a !== WETH && b !== WETH) continue;
    const [pair] = decodeAbiParameters([{ type: "address" }, { type: "uint256" }], l.data);
    adayV2.push({ tur: "uniswap-v2", token: getAddress(a === WETH ? b : a), pair: getAddress(pair), blok: BigInt(l.blockNumber) });
  }
  for (const l of aerol) {
    const a = ("0x" + l.topics[1].slice(26)), b = ("0x" + l.topics[2].slice(26));
    if (BigInt(l.topics[3]) === 1n || (a !== WETH && b !== WETH)) continue;
    const [pool] = decodeAbiParameters([{ type: "address" }, { type: "uint256" }], l.data);
    adayV2.push({ tur: "aerodrome-volatile", token: getAddress(a === WETH ? b : a), pair: getAddress(pool), blok: BigInt(l.blockNumber) });
  }
  const gorulen = new Set();
  const tekilV2 = adayV2.sort((a, b) => Number(a.blok - b.blok)).filter((a) => (gorulen.has(a.token) ? false : gorulen.add(a.token)));
  console.log(`V2/Aero aday ${tekilV2.length}`);
  const ornV2 = []; let v2Bos = 0, v2Hata = 0;
  const kV2 = karistir(tekilV2);
  for (let i = 0; i < kV2.length && ornV2.length < N_V2; i += 6) {
    const grup = kV2.slice(i, i + 6);
    await paralel(grup, 6, async (h) => {
      h.b1 = h.blok + SAAT; h.b7 = h.b1 + HAFTA;
      h.d0 = await v2Durum(h.pair, h.blok);
      h.d1 = await v2Durum(h.pair, h.b1);
      if (h.d1.weth < 5n * 10n ** 16n) { h.bos = true; return; }
      h.d7 = await v2Durum(h.pair, h.b7);
      h.k = await kontrolEt(h.token, h.b1);
    });
    for (const h of grup) { if (h.hata) v2Hata++; else if (h.bos) v2Bos++; else if (h.d7 && ornV2.length < N_V2) ornV2.push(h); }
    if (Date.now() - t0 > 22 * 60 * 1000) { console.log("V2 süre sınırı"); break; }
  }
  // Mağdur kanıtı (V2): açılıştan b1'e havuzdaki WETH arttıysa dışarıdan alım vardı. Likidite çekilmeyenlerde honeypot vekili için takas sayımı.
  for (const h of ornV2) {
    h.cekildi = h.d1.lpArz > 0n && h.d7.lpArz * 5n <= h.d1.lpArz;
    h.magdur = h.d1.weth * 100n > h.d0.weth * 102n;
    h.cokus = h.d7.weth * 10n < h.d1.weth;
  }
  const hayattaV2 = ornV2.filter((h) => !h.cekildi);
  await paralel(hayattaV2, 4, async (h) => {
    const ls = await loglar({ address: h.pair, topics: [TOP.swapV2] }, h.b1, h.b7, 20000n);
    let alim = 0, satim = 0;
    for (const l of ls) { const [a0, a1] = decodeAbiParameters([{ type: "uint256" }, { type: "uint256" }], l.data); const tokIn = h.d1.wethIlk ? a1 : a0; if (tokIn > 0n) satim++; else alim++; }
    h.alim = alim; h.satim = satim;
  });
  console.log(`B-V2 bitti: ${ornV2.length} (boş ${v2Bos}, hata ${v2Hata}), ${sn()} sn, istek ${istek}`);

  // B-V4: 8 rastgele günlük dilim
  const dilimler = Array.from({ length: 8 }, () => bas + BigInt(Math.floor(r() * Number(son - bas - GUN))));
  const v4 = [];
  for (const d of dilimler) {
    const ls = await loglar({ address: PM, topics: [TOP.v4Init] }, d, d + GUN - 1n, 2000n);
    for (const l of ls) {
      const c0 = ("0x" + l.topics[2].slice(26)).toLowerCase(), c1 = ("0x" + l.topics[3].slice(26)).toLowerCase();
      const [, , hooks] = decodeAbiParameters([{ type: "uint24" }, { type: "int24" }, { type: "address" }, { type: "uint160" }, { type: "int24" }], l.data);
      let token, ethIlk;
      if (c0 === SIFIR || c0 === WETH) { token = c1; ethIlk = true; } else if (c1 === WETH) { token = c0; ethIlk = false; } else continue;
      v4.push({ tur: "uniswap-v4", id: l.topics[1], token: getAddress(token), ethIlk, hooks: hooks.toLowerCase(), blok: BigInt(l.blockNumber) });
    }
  }
  const g4 = new Set();
  const tekilV4 = karistir(v4.filter((a) => (g4.has(a.token) ? false : g4.add(a.token))));
  console.log(`V4 aday ${tekilV4.length}`);
  const ornV4 = []; let v4Bos = 0, v4Hata = 0;
  for (let i = 0; i < tekilV4.length && ornV4.length < N_V4; i += 6) {
    const grup = tekilV4.slice(i, i + 6);
    await paralel(grup, 6, async (h) => {
      h.b1 = h.blok + SAAT; h.b7 = h.b1 + HAFTA;
      h.d1 = await v4Durum(h.id, h.b1);
      if (h.d1.liq === 0n) { h.bos = true; return; }
      h.d7 = await v4Durum(h.id, h.b7);
      const sw = await loglar({ address: PM, topics: [TOP.v4Swap, h.id] }, h.blok, h.b1, 2000n);
      // Alım: ETH havuza girer. ETH currency0 ise amount0 < 0 (çağıran ödedi), değilse amount1 < 0.
      h.alim1s = sw.filter((l) => { const [a0, a1] = decodeAbiParameters([{ type: "int128" }, { type: "int128" }], l.data); return h.ethIlk ? a0 < 0n : a1 < 0n; }).length;
      h.k = await kontrolEt(h.token, h.b1);
    });
    for (const h of grup) { if (h.hata) v4Hata++; else if (h.bos) v4Bos++; else if (h.d7 && ornV4.length < N_V4) ornV4.push(h); }
    if (Date.now() - t0 > 42 * 60 * 1000) { console.log("V4 süre sınırı"); break; }
  }
  // V4 çekiliş: [b1,b7] arasında negatif likidite olayı (25'lik havuz grupları, topic1 = havuz kimlikleri)
  const cekenler = new Set();
  const sV4 = [...ornV4].sort((a, b) => Number(a.b1 - b.b1));
  for (let i = 0; i < sV4.length; i += 25) {
    const grup = sV4.slice(i, i + 25);
    const a = grup[0].b1, b = grup.reduce((m, o) => (o.b7 > m ? o.b7 : m), 0n);
    const ls = await loglar({ address: PM, topics: [TOP.v4Mod, grup.map((o) => o.id)] }, a, b, 10000n).catch((e) => { console.log("ModifyLiquidity okunamadı:", e.message); return []; });
    const harita = new Map(grup.map((o) => [o.id.toLowerCase(), o]));
    for (const l of ls) {
      const o = harita.get(l.topics[1].toLowerCase()); if (!o) continue;
      const bn = BigInt(l.blockNumber); if (bn < o.b1 || bn > o.b7) continue;
      const [, , delta] = decodeAbiParameters([{ type: "int24" }, { type: "int24" }, { type: "int256" }, { type: "bytes32" }], l.data);
      if (delta < 0n) cekenler.add(o.id.toLowerCase());
    }
  }
  for (const h of ornV4) {
    h.cekildi = cekenler.has(h.id.toLowerCase()) && h.d7.liq * 5n <= h.d1.liq;
    h.magdur = h.alim1s > 0;
    h.fiyat7 = v4FiyatOrani(h, h.d1.sqrt, h.d7.sqrt);
    h.cokus = h.fiyat7 < 0.1;
  }
  console.log(`B-V4 bitti: ${ornV4.length} (boş ${v4Bos}, hata ${v4Hata}), ${sn()} sn, istek ${istek}`);

  // ---------- Etiket ve ölçüm ----------
  const etiket = (h) => {
    if (h.cekildi) return h.magdur ? "DOLANDIRICILIK_RUG" : "MAGDURSUZ_CEKILIS";
    if (h.tur !== "uniswap-v4" && h.alim >= 10 && h.satim <= 2) return "DOLANDIRICILIK_HONEYPOT";
    if (h.cokus) return "BASARISIZ";
    return "YASIYOR";
  };
  const B = [...ornV2, ...ornV4].map((h) => ({
    tur: h.tur, token: h.token, havuz: h.pair || h.id, acilis: String(h.blok), etiket: etiket(h), verdict: h.k.verdict, kodlar: h.k.kodlar, simule: h.k.simule,
    magdur: h.magdur, cekildi: h.cekildi, yas: h.k.yasGun ?? null, v4Havuz: h.k.v4 ?? 0, cokus: h.cokus, alim: h.alim ?? h.alim1s ?? null, satim: h.satim ?? null, hooks: h.hooks || null, hata: h.k.hata || null,
  }));
  const dolandirici = (s) => s.etiket.startsWith("DOLANDIRICILIK");
  const temiz = (s) => s.etiket === "BASARISIZ" || s.etiket === "YASIYOR";
  const olc = (sat) => {
    const g = sat.filter((s) => s.verdict !== "ERROR");
    const kotu = g.filter(dolandirici), iyi = g.filter(temiz);
    return {
      n: sat.length, hata: sat.length - g.length, dolandiricilik: kotu.length, temiz: iyi.length, magdursuzCekilis: g.filter((s) => s.etiket === "MAGDURSUZ_CEKILIS").length,
      etiketler: Object.fromEntries(["DOLANDIRICILIK_RUG", "DOLANDIRICILIK_HONEYPOT", "MAGDURSUZ_CEKILIS", "BASARISIZ", "YASIYOR"].map((e) => [e, g.filter((s) => s.etiket === e).length])),
      yakalamaDangerPct: oran(kotu.filter((s) => s.verdict === "DANGER").length, kotu.length),
      yakalamaIsaretPct: oran(kotu.filter((s) => s.verdict === "DANGER" || s.verdict === "CAUTION").length, kotu.length),
      yanlisAlarmDangerPct: oran(iyi.filter((s) => s.verdict === "DANGER").length, iyi.length),
      yanlisAlarmIsaretPct: oran(iyi.filter((s) => s.verdict === "DANGER" || s.verdict === "CAUTION").length, iyi.length),
      hukum: Object.fromEntries(["DANGER", "CAUTION", "SAFE", "UNVERIFIED", "ERROR"].map((v) => [v, sat.filter((s) => s.verdict === v).length])),
      kod: Object.entries(g.flatMap((s) => s.kodlar).reduce((m, k) => ((m[k] = (m[k] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]),
      temizdeKod: Object.entries(iyi.filter((s) => s.verdict === "DANGER").flatMap((s) => s.kodlar).reduce((m, k) => ((m[k] = (m[k] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]),
    };
  };
  const A = liste.map((t) => ({ token: t.token, sembol: t.sembol, liste: t.liste, ...t.k }));
  const aG = A.filter((s) => s.verdict !== "ERROR");
  const aBuyuk = aG.filter((s) => (s.likiditeUsd || 0) >= 100000);
  const aOlc = (d) => ({ n: d.length, dangerPct: oran(d.filter((s) => s.verdict === "DANGER").length, d.length), isaretPct: oran(d.filter((s) => s.verdict === "DANGER" || s.verdict === "CAUTION").length, d.length), hukum: Object.fromEntries(["DANGER", "CAUTION", "SAFE", "UNVERIFIED"].map((v) => [v, d.filter((s) => s.verdict === v).length])), dangerKod: Object.entries(d.filter((s) => s.verdict === "DANGER").flatMap((s) => s.kodlar).reduce((m, k) => ((m[k] = (m[k] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]) });
  const m = {
    A: { tum: aOlc(aG), likidite100k: aOlc(aBuyuk), hata: A.length - aG.length },
    B: { tum: olc(B), v2: olc(B.filter((s) => s.tur !== "uniswap-v4")), v4: olc(B.filter((s) => s.tur === "uniswap-v4")) },
    kapsam: { v2AeroAday: tekilV2.length, v4Aday: tekilV4.length, v4DilimGun: dilimler.length },
  };
  m.olcut = {
    A1: m.A.likidite100k.dangerPct !== null && m.A.likidite100k.dangerPct <= 2,
    A2: m.A.likidite100k.isaretPct !== null && m.A.likidite100k.isaretPct <= 20,
    B1: m.B.tum.yakalamaDangerPct !== null && m.B.tum.yakalamaDangerPct >= 70,
    B2: m.B.tum.yanlisAlarmDangerPct !== null && m.B.tum.yanlisAlarmDangerPct <= 20,
  };
  m.olcut.V4 = m.B.v4.yanlisAlarmDangerPct !== null && m.B.v4.yanlisAlarmDangerPct <= 10;
  m.sonuc = Object.values(m.olcut).every(Boolean) ? "GEÇTİ" : "GEÇMEDİ";

  const gun = new Date().toISOString().slice(0, 10);
  const rapor = { calisma: new Date().toISOString(), tohum: TOHUM, pencere: [String(bas), String(son)], rpcIstek: istek, sureSn: sn(), metrikler: m, A, B };
  mkdirSync("../backtest-results", { recursive: true });
  const ek = process.env.ETIKET ? "-" + process.env.ETIKET : "";
  writeFileSync(`../backtest-results/b2${ek}-${gun}.json`, JSON.stringify(rapor, (k, v) => (typeof v === "bigint" ? String(v) : v), 1));
  const satirB = (ad, o) => `| ${ad} | ${o.n} | ${o.dolandiricilik} | ${o.temiz} | %${o.yakalamaDangerPct} | %${o.yakalamaIsaretPct} | %${o.yanlisAlarmDangerPct} | %${o.yanlisAlarmIsaretPct} |`;
  const md = [
    `# B2 doğruluk ölçümü${ek} — ${rapor.calisma}`, "", `Pencere: ${process.env.PENCERE_BAS || 40}–${process.env.PENCERE_SON || 8} gün önce açılan havuzlar; tohum ${TOHUM}.`, "",
    `## A) Tanınmış Base tokenları (bugünkü blok)`, "",
    `| grup | n | DANGER | DANGER+CAUTION | hükümler | DANGER kodları |`, `|---|---|---|---|---|---|`,
    `| tümü | ${m.A.tum.n} | %${m.A.tum.dangerPct} | %${m.A.tum.isaretPct} | ${JSON.stringify(m.A.tum.hukum)} | ${m.A.tum.dangerKod.map(([k, v]) => `${k} ${v}`).join(", ")} |`,
    `| likidite ≥ $100k | ${m.A.likidite100k.n} | %${m.A.likidite100k.dangerPct} | %${m.A.likidite100k.isaretPct} | ${JSON.stringify(m.A.likidite100k.hukum)} | ${m.A.likidite100k.dangerKod.map(([k, v]) => `${k} ${v}`).join(", ")} |`, "",
    `## B) Yeni açılışlar (açılıştan 1 saat sonra kontrol, 7 gün sonra sonuç)`, "",
    `| grup | n | dolandırıcılık | temiz | yakalama DANGER | yakalama işaret | yanlış alarm DANGER | yanlış alarm işaret |`, `|---|---|---|---|---|---|---|---|`,
    satirB("tümü", m.B.tum), satirB("V2 + Aerodrome", m.B.v2), satirB("V4", m.B.v4), "",
    `Etiketler: tümü ${JSON.stringify(m.B.tum.etiketler)}; V2 ${JSON.stringify(m.B.v2.etiketler)}; V4 ${JSON.stringify(m.B.v4.etiketler)}.`,
    `Hükümler: V2 ${JSON.stringify(m.B.v2.hukum)}; V4 ${JSON.stringify(m.B.v4.hukum)}.`,
    `Temizlere DANGER veren kodlar: ${m.B.tum.temizdeKod.map(([k, v]) => `${k} ${v}`).join(", ")}.`,
    `Aday: V2/Aero ${m.kapsam.v2AeroAday}, V4 (${m.kapsam.v4DilimGun} günlük dilim) ${m.kapsam.v4Aday}.`, "",
    `## Önceden yazılan ölçütler`, "",
    `A1 (tanınmış ≥$100k DANGER ≤%2): ${m.olcut.A1 ? "geçti" : "geçmedi"} · A2 (işaret ≤%20): ${m.olcut.A2 ? "geçti" : "geçmedi"} · B1 (yakalama ≥%70): ${m.olcut.B1 ? "geçti" : "geçmedi"} · B2 (yanlış alarm ≤%20): ${m.olcut.B2 ? "geçti" : "geçmedi"} · V4 (V4 temizde yanlış alarm ≤%10): ${m.olcut.V4 ? "geçti" : "geçmedi"}`, "",
    `**Sonuç: ${m.sonuc}** · RPC istek ${istek}, süre ${sn()} sn.`, "",
  ].join("\n");
  writeFileSync(`../backtest-results/b2${ek}-${gun}.md`, md);
  console.log(md);
}
main().catch((e) => { console.error(e); mkdirSync("../backtest-results", { recursive: true }); writeFileSync(`../backtest-results/b2-${new Date().toISOString().slice(0, 10)}.md`, `# B2 BAŞARISIZ\n\n${String(e.stack || e)}\n`); process.exit(1); });
