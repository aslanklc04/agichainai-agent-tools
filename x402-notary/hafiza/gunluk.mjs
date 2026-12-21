// Dolandırıcılık hafızası — günlük güncelleme (GitHub Actions, salt okuma; hiçbir işlem gönderilmez).
//
// Her gün:
//  1) Base'de 8 gün önce açılmış ETH/WETH havuzlarını (Uniswap V2, Aerodrome volatil, Uniswap V4) tarar ve dikkatle
//     etiketler. Hafızaya YALNIZ şu kanıtlı olaylar girer:
//       RUG = havuz likiditesinin ≥%80'i bilerek çekildi (V2: LP arzı; V4: negatif ModifyLiquidity + likidite) VE
//             çekilmeden önce en az 1 dış alım vardı (mağdur kanıtı).
//     Likidite çekilmeden fiyatı düşen token "başarısız" sayılır, dolandırıcılık sayılmaz ve hafızaya girmez.
//     Kayıt: token, havuz, bayt kodu karması (aynı şablonun tekrarını tanımak için), çeken adres, çekiliş işlemi.
//  2) Aynı günün tokenlarından bir örneklemde canlı kontrolümüzü açılıştan 1 saat sonraki durumda çalıştırıp sonuçla
//     karşılaştırır: günlük doğruluk (hafıza kuralı "aynı şablondan ≥3 önceki rug" dahil, geleceğe bakmadan).
//  3) Dış kaynaklar: ScamSniffer kara listesi (adresler), DefiLlama saldırı listesi (son 45 gün).
//  4) hafiza/ altına yazar: rugler.jsonl (olay kaydı), ozet.json (Worker'ın okuduğu sıkıştırılmış hafıza),
//     dogruluk.jsonl (günlük ölçüm), olaylar.json (dış olaylar), OZET.md (insan ve Ar-Ge için özet).
//
// Kullanım: node hafiza/gunluk.mjs [gerideKalanGun=1]   (ilk kurulumda örn. 21 ile geriye doldurur)
import { createPublicClient, custom, getAddress, parseAbi, keccak256, toHex, decodeAbiParameters, encodeFunctionData, decodeFunctionResult } from "viem";
import { dogrulukSec } from "./dogruluk-sec.mjs";
import { base } from "viem/chains";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { tokenKontrol } from "../src/tokencheck.js";
import { BASE_LP } from "../src/lplock.js";

const GERI = Number(process.argv[2] || 1);
const DIZIN = "../hafiza";
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const WETH = BASE_LP.weth.toLowerCase();
const SIFIR = "0x0000000000000000000000000000000000000000";
const SAAT = 1800n, GUN = 43200n, BEKLEME = 8n * GUN;
const SAKLAMA_GUN = 60;
const ORNEK_GUN = Number(process.env.ORNEK_GUN || 24); // günlük doğruluk örneklemi
const SURE = 50 * 60 * 1000;
const PM = "0x498581ff718922c3f8e6a244956af099b2652b2b";
const SV = "0xa3c0c9b65bad0b08107aa264b0f3db444b867a71";
const FAB = { v2: "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6", aero: BASE_LP.aerodrome.factory };
const TOP = {
  v2Pair: keccak256(toHex("PairCreated(address,address,address,uint256)")),
  aeroPool: keccak256(toHex("PoolCreated(address,address,bool,address,uint256)")),
  v4Init: keccak256(toHex("Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)")),
  v4Mod: keccak256(toHex("ModifyLiquidity(bytes32,address,int24,int24,int256,bytes32)")),
  v4Swap: keccak256(toHex("Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)")),
  v2Swap: keccak256(toHex("Swap(address,uint256,uint256,uint256,uint256,address)")),
  v2Burn: keccak256(toHex("Burn(address,uint256,uint256,address)")),
  aeroBurn: keccak256(toHex("Burn(address,address,uint256,uint256)")),
  aeroSwap: keccak256(toHex("Swap(address,address,uint256,uint256,uint256,uint256)")),
};
const SV_ABI = parseAbi(["function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)", "function getLiquidity(bytes32 poolId) view returns (uint128 liquidity)"]);

const t0 = Date.now();
let istek = 0, rpcI = 0;
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const hx = (b) => "0x" + b.toString(16);
const sn = () => Math.round((Date.now() - t0) / 1000);
const oran = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
async function ham(method, params) {
  let son;
  for (let k = 0; k < RPC.length * 3; k++) {
    const u = RPC[(rpcI + k) % RPC.length];
    istek++;
    try {
      const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(25000) });
      const j = await r.json().catch(() => null);
      if (j && j.result !== undefined) { rpcI = (rpcI + k) % RPC.length; return j.result; }
      if (j && j.error && /revert|execution reverted/i.test(j.error.message || "")) { const e = new Error(j.error.message); e.code = j.error.code; throw e; }
      son = new Error(`${u} ${r.status} ${JSON.stringify(j && j.error).slice(0, 160)}`);
    } catch (e) { if (e.code !== undefined) throw e; son = e; }
    await bekle(250 * (k + 1));
  }
  throw son;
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
async function paralel(dizi, n, f) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < dizi.length) { const k = i++; try { await f(dizi[k]); } catch (e) { dizi[k].hata = String(e.shortMessage || e.message).slice(0, 140); } } }));
}
// Canlı Worker gibi launchpad hook'larını tanımak için 30 günlük hook sayımı (geri-test-b2 ile aynı; bayt kodu hafızası
// burada verilmez, o ayrı satırlarda ölçülür)
const HOOK_HAFIZA = (() => { try { return { ozet: { hooklar: JSON.parse(readFileSync(new URL("../../hafiza/hooklar-sayim.json", import.meta.url), "utf8")).hooklar } }; } catch { return null; } })();
function istemci(blok) {
  const h = hx(blok);
  const sabitle = (method, p) => {
    p = [...(p || [])];
    // Yalnız "latest" sabitlenir (19 Ara düzeltmesi): önceden açık blok numaralı okumalar da b1'e sabitleniyordu; token yaşı
    // araması 30 gün önceki kodu b1'de okuyup her tokenı "30 günden eski" sanıyordu → V4 araması atlanıyor, sonuç UNVERIFIED.
    const son = (i) => p[i] === undefined || p[i] === "latest" || p[i] === "pending";
    if ((method === "eth_call" || method === "eth_getCode" || method === "eth_getBalance") && son(1)) p[1] = h;
    else if (method === "eth_getStorageAt" && son(2)) p[2] = h;
    else if (method === "eth_getBlockByNumber" && (p[0] === "latest" || p[0] === "pending")) p[0] = h;
    else if (method === "eth_blockNumber") return { sabit: h };
    return { p };
  };
  return createPublicClient({ chain: base, transport: custom({ async request({ method, params }) { const s = sabitle(method, params); if (s.sabit) return s.sabit; return ham(method, s.p); } }), batch: { multicall: { wait: 5 } } });
}
function rastgele(t) { return () => { t |= 0; t = (t + 0x6d2b79f5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const kodKarma = (kod) => (!kod || kod === "0x" ? null : keccak256(kod.toLowerCase()));

async function v2Durum(pair, blok) {
  const c = async (data) => ham("eth_call", [{ to: pair, data }, hx(blok)]);
  const [ts, rz, t0x] = await Promise.all([c("0x18160ddd"), c("0x0902f1ac"), c("0x0dfe1681")]);
  const r0 = BigInt("0x" + rz.slice(2, 66)), r1 = BigInt("0x" + rz.slice(66, 130));
  const wethIlk = ("0x" + t0x.slice(26)).toLowerCase() === WETH;
  return { lpArz: BigInt(ts), weth: wethIlk ? r0 : r1, wethIlk };
}
async function v4Durum(id, blok) {
  const c = async (functionName) => decodeFunctionResult({ abi: SV_ABI, functionName, data: await ham("eth_call", [{ to: SV, data: encodeFunctionData({ abi: SV_ABI, functionName, args: [id] }) }, hx(blok)]) });
  const [s0, liq] = await Promise.all([c("getSlot0"), c("getLiquidity")]);
  return { sqrt: s0[0], liq };
}
const v4FiyatOrani = (ethIlk, s1, s7) => { if (s1 === 0n || s7 === 0n) return 0; const r = Number((s7 * 10n ** 9n) / s1) / 1e9; return ethIlk ? 1 / (r * r) : r * r; };

// ---------- 1) Bir günün havuzlarını tara ----------
async function gunTara(gunNo, simdi, onceki) {
  const bas = BigInt(gunNo) * GUN, son = bas + GUN - 1n;
  const [v2l, aerol, v4l] = await Promise.all([
    loglar({ address: FAB.v2, topics: [TOP.v2Pair] }, bas, son),
    loglar({ address: FAB.aero, topics: [TOP.aeroPool] }, bas, son),
    loglar({ address: PM, topics: [TOP.v4Init] }, bas, son, 2000n),
  ]);
  const havuzlar = [];
  for (const l of v2l) {
    const a = "0x" + l.topics[1].slice(26), b = "0x" + l.topics[2].slice(26);
    if (a !== WETH && b !== WETH) continue;
    const [pair] = decodeAbiParameters([{ type: "address" }, { type: "uint256" }], l.data);
    havuzlar.push({ tur: "uniswap-v2", token: getAddress(a === WETH ? b : a), havuz: getAddress(pair), blok: BigInt(l.blockNumber) });
  }
  for (const l of aerol) {
    const a = "0x" + l.topics[1].slice(26), b = "0x" + l.topics[2].slice(26);
    if (BigInt(l.topics[3]) === 1n || (a !== WETH && b !== WETH)) continue;
    const [pool] = decodeAbiParameters([{ type: "address" }, { type: "uint256" }], l.data);
    havuzlar.push({ tur: "aerodrome", token: getAddress(a === WETH ? b : a), havuz: getAddress(pool), blok: BigInt(l.blockNumber) });
  }
  for (const l of v4l) {
    const c0 = ("0x" + l.topics[2].slice(26)).toLowerCase(), c1 = ("0x" + l.topics[3].slice(26)).toLowerCase();
    let token, ethIlk;
    if (c0 === SIFIR || c0 === WETH) { token = c1; ethIlk = true; } else if (c1 === WETH) { token = c0; ethIlk = false; } else continue;
    const [, , hooks] = decodeAbiParameters([{ type: "uint24" }, { type: "int24" }, { type: "address" }, { type: "uint160" }, { type: "int24" }], l.data);
    havuzlar.push({ tur: "uniswap-v4", token: getAddress(token), havuz: l.topics[1], ethIlk, hooks: hooks.toLowerCase(), blok: BigInt(l.blockNumber) });
  }
  console.log(`gün ${gunNo}: V2 ${havuzlar.filter((h) => h.tur === "uniswap-v2").length}, Aero ${havuzlar.filter((h) => h.tur === "aerodrome").length}, V4 ${havuzlar.filter((h) => h.tur === "uniswap-v4").length} (${sn()} sn)`);

  // V2/Aero: açılış sonu ve bugün LP arzı
  const v2 = havuzlar.filter((h) => h.tur !== "uniswap-v4");
  await paralel(v2, 6, async (h) => {
    h.d0 = await v2Durum(h.havuz, h.blok);
    if (h.d0.weth < 5n * 10n ** 16n) { h.bos = true; return; }
    h.dN = await v2Durum(h.havuz, simdi);
    h.cekildi = h.d0.lpArz > 0n && h.dN.lpArz * 5n <= h.d0.lpArz;
  });
  // Çekilenler: ilk Burn (çekiliş bloğu ve işlemi), öncesindeki alım takası sayısı
  await paralel(v2.filter((h) => h.cekildi), 4, async (h) => {
    const burnTop = h.tur === "aerodrome" ? TOP.aeroBurn : TOP.v2Burn;
    const swapTop = h.tur === "aerodrome" ? TOP.aeroSwap : TOP.v2Swap;
    const bl = await loglar({ address: h.havuz, topics: [burnTop] }, h.blok, simdi, 50000n);
    if (!bl.length) { h.cekildi = false; return; }
    h.cekilisBlok = BigInt(bl[0].blockNumber); h.cekilisTx = bl[0].transactionHash;
    const sw = await loglar({ address: h.havuz, topics: [swapTop] }, h.blok, h.cekilisBlok, 50000n);
    h.alim = sw.filter((l) => { const v = decodeAbiParameters([{ type: "uint256" }, { type: "uint256" }, { type: "uint256" }, { type: "uint256" }], l.data); const wethIn = h.d0.wethIlk ? v[0] : v[1]; return wethIn > 0n; }).length;
  });

  // V4: negatif ModifyLiquidity (25'lik gruplar)
  const v4 = havuzlar.filter((h) => h.tur === "uniswap-v4");
  const ilkCekilis = new Map();
  for (let i = 0; i < v4.length; i += 25) {
    const grup = v4.slice(i, i + 25);
    const ls = await loglar({ address: PM, topics: [TOP.v4Mod, grup.map((o) => o.havuz)] }, bas, simdi, 20000n);
    for (const l of ls) {
      const [, , delta] = decodeAbiParameters([{ type: "int24" }, { type: "int24" }, { type: "int256" }, { type: "bytes32" }], l.data);
      const id = l.topics[1].toLowerCase();
      if (delta < 0n && !ilkCekilis.has(id)) ilkCekilis.set(id, { blok: BigInt(l.blockNumber), tx: l.transactionHash });
    }
    if (Date.now() - t0 > SURE) break;
  }
  const v4Aday = v4.filter((h) => ilkCekilis.has(h.havuz.toLowerCase()));
  await paralel(v4Aday, 6, async (h) => {
    const c = ilkCekilis.get(h.havuz.toLowerCase());
    const once = c.blok - 1n > h.blok ? c.blok - 1n : h.blok;
    const [dOnce, dN] = await Promise.all([v4Durum(h.havuz, once), v4Durum(h.havuz, simdi)]);
    h.cekildi = dOnce.liq > 0n && dN.liq * 5n <= dOnce.liq;
    if (!h.cekildi) return;
    h.cekilisBlok = c.blok; h.cekilisTx = c.tx;
    const sw = await loglar({ address: PM, topics: [TOP.v4Swap, h.havuz] }, h.blok, c.blok, 10000n);
    h.alim = sw.filter((l) => { const [a0, a1] = decodeAbiParameters([{ type: "int128" }, { type: "int128" }], l.data); return h.ethIlk ? a0 < 0n : a1 < 0n; }).length;
  });

  // Hafıza kayıtları: yalnız mağduru olan çekilişler
  const rugler = havuzlar.filter((h) => h.cekildi && h.alim > 0);
  await paralel(rugler, 6, async (h) => {
    const [kod, tx] = await Promise.all([ham("eth_getCode", [h.token, "latest"]), ham("eth_getTransactionByHash", [h.cekilisTx])]);
    h.karma = kodKarma(kod); h.ceken = tx && tx.from ? tx.from.toLowerCase() : null;
  });
  const kayitlar = rugler.filter((h) => h.karma).map((h) => ({ gun: gunNo, tur: h.tur, token: h.token, havuz: h.havuz, hooks: h.hooks || null, acilisBlok: String(h.blok), cekilisBlok: String(h.cekilisBlok), cekilisTx: h.cekilisTx, ceken: h.ceken, magdurAlim: h.alim, karma: h.karma }));

  // ---------- 2) Günlük doğruluk: örneklemde canlı kontrol (b1) + hafıza kuralı ----------
  const r = rastgele(gunNo);
  const adaylar = havuzlar.filter((h) => !h.bos).map((h) => [r(), h]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const ornek = [];
  for (let i = 0; i < adaylar.length && ornek.length < ORNEK_GUN && Date.now() - t0 < SURE; i += 6) {
    const grup = adaylar.slice(i, i + 6);
    await paralel(grup, 6, async (h) => {
      h.b1 = h.blok + SAAT;
      if (h.tur === "uniswap-v4") {
        h.e1 = await v4Durum(h.havuz, h.b1);
        if (h.e1.liq === 0n) { h.bos1 = true; return; }
        h.eN = await v4Durum(h.havuz, simdi);
        h.fiyat = v4FiyatOrani(h.ethIlk, h.e1.sqrt, h.eN.sqrt);
        if (h.cekildi === undefined) h.cekildi = false;
      } else {
        h.e1 = await v2Durum(h.havuz, h.b1);
        if (h.e1.weth < 5n * 10n ** 16n) { h.bos1 = true; return; }
        h.fiyat = h.dN ? Number(h.dN.weth) / Number(h.e1.weth) : 1;
      }
      const blk = await ham("eth_getBlockByNumber", [hx(h.b1), false]);
      const k = await tokenKontrol(istemci(h.b1), BASE_LP, h.token, Number(BigInt(blk.timestamp)), HOOK_HAFIZA).catch((e) => ({ verdict: "ERROR", risks: [] }));
      h.verdict = k.verdict; h.kodlar = (k.risks || []).filter((x) => x.level !== "info").map((x) => x.code);
      h.karma1 = kodKarma(await ham("eth_getCode", [h.token, hx(h.b1)]));
    });
    for (const h of grup) if (!h.hata && !h.bos1 && h.verdict && ornek.length < ORNEK_GUN) ornek.push(h);
  }
  // Etiket: dolandırıcılık = b1'den sonra çekildi ve mağdur vardı; başarısız = çekilmedi ve fiyat/ETH −%90; yaşıyor
  const satirlar = ornek.map((h) => {
    const sonraCekildi = h.cekildi && h.cekilisBlok !== undefined && h.cekilisBlok > h.b1 && h.alim > 0;
    const etiket = sonraCekildi ? "DOLANDIRICILIK" : h.cekildi ? "B1_ONCESI_YA_DA_MAGDURSUZ" : h.fiyat < 0.1 ? "BASARISIZ" : "YASIYOR";
    // Hafıza kuralı: aynı tam bayt kodlu, b1'den ÖNCE çekildiği görülmüş farklı token sayısı (önceki günlerin kaydından)
    const ikiz = h.karma1 ? (onceki.get(h.karma1) || []).filter((x) => BigInt(x.cekilisBlok) < h.b1 && x.token.toLowerCase() !== h.token.toLowerCase()).length : 0;
    return { tur: h.tur, etiket, verdict: h.verdict, kodlar: h.kodlar, ikiz };
  });
  // Hook istatistiği (V4): her hook için havuz ve kanıtlı rug sayısı; Worker launchpad hook'larını buna göre tanır
  const hooklar = {};
  for (const h of v4) { const e = (hooklar[h.hooks] = hooklar[h.hooks] || [0, 0]); e[0]++; if (h.cekildi && h.alim > 0) e[1]++; }
  return { gunNo, hooklar, havuzSayisi: { v2: v2.filter((h) => h.tur === "uniswap-v2").length, aero: v2.filter((h) => h.tur === "aerodrome").length, v4: v4.length }, cekilen: havuzlar.filter((h) => h.cekildi).length, kayitlar, satirlar };
}

// ---------- 3) Dış kaynaklar ----------
async function disKaynaklar() {
  const out = { scamsniffer: null, defillama: null };
  try {
    const a = await (await fetch("https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/address.json", { signal: AbortSignal.timeout(30000) })).json();
    out.scamsniffer = [...new Set(a.map((x) => String(x).toLowerCase()).filter((x) => /^0x[0-9a-f]{40}$/.test(x)))].sort();
  } catch (e) { console.log("ScamSniffer okunamadı:", e.message); }
  try {
    const h = await (await fetch("https://api.llama.fi/hacks", { signal: AbortSignal.timeout(30000) })).json();
    const sinir = Date.now() / 1000 - 45 * 86400;
    out.defillama = (Array.isArray(h) ? h : []).filter((x) => Number(x.date) >= sinir).map((x) => ({ tarih: new Date(Number(x.date) * 1000).toISOString().slice(0, 10), ad: x.name, tutarUsd: x.amount ?? null, zincir: x.chain ?? null, sinif: x.classification ?? null, teknik: x.technique ?? null, kaynak: x.source ?? x.link ?? null })).sort((a, b) => (a.tarih < b.tarih ? 1 : -1));
  } catch (e) { console.log("DefiLlama okunamadı:", e.message); }
  return out;
}

// ---------- Ana akış ----------
const okuJson = (p, v) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return v; } };
const okuJsonl = (p) => (existsSync(p) ? readFileSync(p, "utf8").split("\n").filter(Boolean).map((s) => JSON.parse(s)) : []);

async function main() {
  mkdirSync(DIZIN, { recursive: true });
  const simdi = BigInt(await ham("eth_blockNumber", []));
  const ozetEski = okuJson(`${DIZIN}/ozet.json`, { islenenGunler: [] });
  const islenen = new Set(ozetEski.islenenGunler || []);
  const sonGun = Number((simdi - BEKLEME) / GUN) - 1; // tamamı ≥8 gün önce bitmiş en yeni gün
  const gunler = [];
  const yeniden = process.env.YENIDEN === "1";
  for (let g = sonGun - GERI + 1; g <= sonGun; g++) if (yeniden || !islenen.has(g)) gunler.push(g);
  let rugler = okuJsonl(`${DIZIN}/rugler.jsonl`);
  let hookGun = okuJsonl(`${DIZIN}/hooklar-gunluk.jsonl`);
  console.log(`blok ${simdi}; işlenecek günler ${gunler.join(",") || "yok"}; hafızada ${rugler.length} kayıt`);

  const dogruluk = [];
  for (const g of gunler) {
    if (Date.now() - t0 > SURE) { console.log("süre sınırı: kalan günler yarın"); break; }
    const onceki = new Map();
    for (const k of rugler) { if (!onceki.has(k.karma)) onceki.set(k.karma, []); onceki.get(k.karma).push(k); }
    const s = await gunTara(g, simdi, onceki);
    // Aynı gün yeniden işlenirse eski kayıtların yerine geçer
    rugler = rugler.filter((k) => k.gun !== g).concat(s.kayitlar);
    hookGun = hookGun.filter((x) => x.gun !== g).concat([{ gun: g, hooklar: s.hooklar }]);
    writeFileSync(`${DIZIN}/rugler.jsonl`, rugler.map((k) => JSON.stringify(k)).join("\n") + (rugler.length ? "\n" : ""));
    writeFileSync(`${DIZIN}/hooklar-gunluk.jsonl`, hookGun.map((k) => JSON.stringify(k)).join("\n") + "\n");
    islenen.add(g);
    const st = s.satirlar, kotu = st.filter((x) => x.etiket === "DOLANDIRICILIK"), iyi = st.filter((x) => x.etiket === "BASARISIZ" || x.etiket === "YASIYOR");
    const say = (d, f) => d.filter(f).length;
    const satir = {
      gun: g, olcum: new Date().toISOString(), havuz: s.havuzSayisi, cekilen: s.cekilen, hafizayaEklenen: s.kayitlar.length,
      ornek: st.length, dolandiricilik: kotu.length, temiz: iyi.length, basarisiz: say(st, (x) => x.etiket === "BASARISIZ"),
      kontrol: { yakalamaDanger: say(kotu, (x) => x.verdict === "DANGER"), yanlisAlarmDanger: say(iyi, (x) => x.verdict === "DANGER"), unverified: say(st, (x) => x.verdict === "UNVERIFIED") },
      hafizaIkiz3: { yakalama: say(kotu, (x) => x.ikiz >= 3), yanlisAlarm: say(iyi, (x) => x.ikiz >= 3) },
      hafizaIkiz1: { yakalama: say(kotu, (x) => x.ikiz >= 1), yanlisAlarm: say(iyi, (x) => x.ikiz >= 1) },
      temizdeDangerKod: Object.entries(iyi.filter((x) => x.verdict === "DANGER").flatMap((x) => x.kodlar).reduce((m, k) => ((m[k] = (m[k] || 0) + 1), m), {})),
    };
    const dEski = okuJsonl(`${DIZIN}/dogruluk.jsonl`).filter((x) => x.gun !== g).concat([satir]).sort((a, b) => a.gun - b.gun);
    writeFileSync(`${DIZIN}/dogruluk.jsonl`, dEski.map((x) => JSON.stringify(x)).join("\n") + "\n");
    dogruluk.push(satir);
    console.log(`gün ${g} bitti: +${s.kayitlar.length} rug, örnek ${st.length}, ${sn()} sn, istek ${istek}`);
  }

  // Saklama: son 60 gün
  const enEski = sonGun - SAKLAMA_GUN;
  rugler = rugler.filter((k) => k.gun > enEski);
  writeFileSync(`${DIZIN}/rugler.jsonl`, rugler.map((k) => JSON.stringify(k)).join("\n") + (rugler.length ? "\n" : ""));
  hookGun = hookGun.filter((x) => x.gun > enEski);
  if (hookGun.length) writeFileSync(`${DIZIN}/hooklar-gunluk.jsonl`, hookGun.map((k) => JSON.stringify(k)).join("\n") + "\n");
  const hooklar = {};
  for (const x of hookGun) for (const [h, [n, r]] of Object.entries(x.hooklar)) { const e = (hooklar[h] = hooklar[h] || { havuz: 0, rug: 0 }); e.havuz += n; e.rug += r; }

  const dis = await disKaynaklar();
  const olaylarEski = okuJson(`${DIZIN}/olaylar.json`, {});
  const ssOnceki = okuJson(`${DIZIN}/adresler.json`, null);
  const ssEski = new Set(ssOnceki ? ssOnceki.scamsniffer : []);
  const ssYeni = dis.scamsniffer && ssOnceki ? dis.scamsniffer.filter((a) => !ssEski.has(a)).length : null;

  // Worker için sıkıştırılmış hafıza: karma → {n, son örnekler}; çeken adresler → kaç rug
  const karma = {}, ceken = {};
  for (const k of rugler) {
    const e = (karma[k.karma] = karma[k.karma] || { n: 0, tokenler: [], tx: [] });
    const t = k.token.toLowerCase();
    if (!e.tokenler.includes(t)) { e.n++; e.tokenler.push(t); e.tx.push(k.cekilisTx); if (e.tx.length > 2) e.tx.shift(); }
    if (k.ceken) ceken[k.ceken] = (ceken[k.ceken] || 0) + 1;
  }
  const ozet = {
    surum: 1, guncelleme: new Date().toISOString(), islenenGunler: [...islenen].filter((g) => g > enEski).sort((a, b) => a - b),
    aciklama: "Base'de likiditesi dış alımlardan sonra bilerek çekilmiş (≥%80) token olayları. karma = token bayt kodunun keccak256 karması.",
    rugSayisi: rugler.length, karma, ceken, hooklar,
  };
  writeFileSync(`${DIZIN}/ozet.json`, JSON.stringify(ozet));
  if (dis.scamsniffer) writeFileSync(`${DIZIN}/adresler.json`, JSON.stringify({ guncelleme: ozet.guncelleme, kaynak: "github.com/scamsniffer/scam-database (blacklist/address.json)", scamsniffer: dis.scamsniffer }));
  writeFileSync(`${DIZIN}/olaylar.json`, JSON.stringify({ guncelleme: ozet.guncelleme, scamsnifferAdresSayisi: dis.scamsniffer ? dis.scamsniffer.length : olaylarEski.scamsnifferAdresSayisi ?? null, scamsnifferYeni: ssYeni, defillama: dis.defillama ?? olaylarEski.defillama ?? [] }, null, 1));

  // İnsan / Ar-Ge özeti
  const { tum, dislanan } = dogrulukSec(okuJsonl(`${DIZIN}/dogruluk.jsonl`));
  const top = (f) => tum.reduce((t, x) => t + f(x), 0);
  const D = top((x) => x.dolandiricilik), T = top((x) => x.temiz);
  const tekrarlar = Object.entries(karma).filter(([, v]) => v.n >= 3).sort((a, b) => b[1].n - a[1].n);
  const seriCeken = Object.entries(ceken).filter(([, n]) => n >= 2).length;
  const md = [
    `# Dolandırıcılık hafızası — ${ozet.guncelleme.slice(0, 10)}`, "",
    `Hafızada son ${SAKLAMA_GUN} günün ${rugler.length} kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış ${tekrarlar.length} şablon; birden fazla rug çekmiş ${seriCeken} adres.`,
    dogruluk.length ? `Bugün işlenen günler: ${dogruluk.map((d) => `${d.gun} (havuz ${d.havuz.v2 + d.havuz.aero + d.havuz.v4}, çekilen ${d.cekilen}, hafızaya +${d.hafizayaEklenen})`).join("; ")}.` : "Bugün işlenecek yeni gün yoktu.", "",
    `## Son ${tum.length} günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)`, "",
    `| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |`, `|---|---|---|`,
    `| Token Check DANGER | ${top((x) => x.kontrol.yakalamaDanger)}/${D} (%${oran(top((x) => x.kontrol.yakalamaDanger), D)}) | ${top((x) => x.kontrol.yanlisAlarmDanger)}/${T} (%${oran(top((x) => x.kontrol.yanlisAlarmDanger), T)}) |`,
    `| Hafıza: aynı şablondan ≥3 önceki rug | ${top((x) => x.hafizaIkiz3.yakalama)}/${D} (%${oran(top((x) => x.hafizaIkiz3.yakalama), D)}) | ${top((x) => x.hafizaIkiz3.yanlisAlarm)}/${T} (%${oran(top((x) => x.hafizaIkiz3.yanlisAlarm), T)}) |`,
    `| Hafıza: aynı şablondan ≥1 önceki rug | ${top((x) => x.hafizaIkiz1.yakalama)}/${D} (%${oran(top((x) => x.hafizaIkiz1.yakalama), D)}) | ${top((x) => x.hafizaIkiz1.yanlisAlarm)}/${T} (%${oran(top((x) => x.hafizaIkiz1.yanlisAlarm), T)}) |`, "",
    `"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz).${dislanan.length ? ` Ölçüm hatası nedeniyle dışarıda bırakılan günler: ${dislanan.join(", ")} (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).` : ""}`, "",
    `## Dış kaynaklar`, "",
    `ScamSniffer kara listesi: ${dis.scamsniffer ? dis.scamsniffer.length : "okunamadı"} adres${ssYeni !== null ? ` (dünden bu yana yeni ${ssYeni})` : ""}.`,
    dis.defillama ? `DefiLlama, son 45 gün: ${dis.defillama.length} saldırı. En büyükler: ${[...dis.defillama].sort((a, b) => (b.tutarUsd || 0) - (a.tutarUsd || 0)).slice(0, 6).map((x) => `${x.tarih} ${x.ad} $${Math.round((x.tutarUsd || 0) / 1e3)}k (${x.teknik || x.sinif || "?"})`).join("; ")}.` : "DefiLlama okunamadı.", "",
    `RPC istek ${istek}, süre ${sn()} sn.`, "",
  ].join("\n");
  writeFileSync(`${DIZIN}/OZET.md`, md);
  console.log(md);
}
main().catch((e) => { console.error(e); process.exit(1); });

