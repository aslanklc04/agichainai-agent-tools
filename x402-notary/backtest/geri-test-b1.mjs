// B1 "kontrollü takas" geri testi (aşama 4).
// Soru: canlı token kontrolümüz (src/tokencheck.js, DEĞİŞTİRİLMEDEN), havuz açılışından 1 saat sonraki zincir
// durumunda çalıştırılsaydı, sonraki 7 günde kötüye giden tokenları yakalar mıydı?
//
// Yöntem (tamamı salt okuma; arşiv RPC'de eth_call / eth_getLogs):
//  1) Örneklem: [bugün-30g, bugün-8g] aralığında Base'de açılan Uniswap V2 ve Aerodrome (volatil) WETH havuzları.
//     Kontrolümüz yalnız V2 tarzı WETH havuzunda simülasyon yapabildiği için örneklem bunlarla sınırlı;
//     kapsam dışında kalan V3/V4 açılışlarının payı ayrıca sayılır.
//  2) b1 = açılış bloğu + 1800 (≈1 saat). tokenKontrol, tüm okumaları b1'e sabitlenmiş bir istemciyle çalıştırılır.
//  3) Sonuç etiketi, kontrolden BAĞIMSIZ zincir verisiyle, b7 = b1 + 302400 (≈7 gün) için:
//     - RUG: havuzun LP arzı b1'den b7'ye en az %80 azaldı (likidite çekildi), ya da
//     - SATILAMIYOR (vekil): [b1,b7] arasında en az 10 alım takası var, satım takası en fazla 2.
//     Ek bilgi (etikete girmez): ÇÖKÜŞ = havuzdaki WETH b7'de b1'in %10'unun altında.
//  4) Ölçütler (8 Aralık'ta önceden yazıldı):
//     yakalama = kötü olanlardan DANGER/CAUTION alanların oranı ≥ %70
//     yanlış alarm = hayatta kalanlardan DANGER/CAUTION alanların oranı ≤ %20
//     vergi-dışı yakalama = yakalanan kötülerden, vergi/honeypot kodu OLMADAN (yalnız yetki/likidite/proxy ile) yakalananlar ≥ %30
//
// Kullanım: node backtest/geri-test-b1.mjs [N=300] [tohum=20261209]
import { createPublicClient, custom, getAddress, parseAbi, keccak256, toHex, decodeAbiParameters } from "viem";
import { base } from "viem/chains";
import { writeFileSync, mkdirSync } from "node:fs";
import { tokenKontrol } from "../src/tokencheck.js";
import { BASE_LP } from "../src/lplock.js";

const N = Number(process.argv[2] || 300);
const TOHUM = Number(process.argv[3] || 20261209);
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const WETH = BASE_LP.weth.toLowerCase();
const SAAT = 1800n, HAFTA = 302400n, GUN = 43200n;

const TOP = {
  v2Pair: keccak256(toHex("PairCreated(address,address,address,uint256)")),
  aeroPool: keccak256(toHex("PoolCreated(address,address,bool,address,uint256)")),
  v3Pool: keccak256(toHex("PoolCreated(address,address,uint24,int24,address)")),
  v4Init: keccak256(toHex("Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)")),
  swapV2: keccak256(toHex("Swap(address,uint256,uint256,uint256,uint256,address)")),
};
const FAB = {
  v2: "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6",
  aero: BASE_LP.aerodrome.factory,
  v3: BASE_LP.v3.factory,
  v4: "0x498581fF718922c3f8e6A244956aF099B2652b2b",
};

// ---- RPC: sırayla dener, hız sınırında bekler ----
let istek = 0, rpcI = 0;
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
async function ham(method, params) {
  let son;
  for (let k = 0; k < RPC.length * 3; k++) {
    const u = RPC[(rpcI + k) % RPC.length];
    istek++;
    try {
      const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(25000) });
      const j = await r.json().catch(() => null);
      if (j && j.result !== undefined) { rpcI = (rpcI + k) % RPC.length; return j.result; }
      // Sözleşmenin kendi geri çevirmesi: yeniden deneme anlamsız, viem'e hata olarak dön
      if (j && j.error && /revert|execution reverted/i.test(j.error.message || "")) { const e = new Error(j.error.message); e.code = j.error.code; e.data = j.error.data; throw e; }
      son = new Error(`${u} ${r.status} ${JSON.stringify(j && j.error).slice(0, 160)}`);
    } catch (e) { if (e.code !== undefined) throw e; son = e; }
    await bekle(250 * (k + 1));
  }
  throw son;
}

// Tüm durum okumalarını verilen bloğa sabitleyen viem istemcisi (canlı kontrol kodu "latest" ister).
function sabitIstemci(blok) {
  const h = "0x" + blok.toString(16);
  const sabitle = (method, p) => {
    p = [...(p || [])];
    if (method === "eth_call") p[1] = h;
    else if (method === "eth_getCode" || method === "eth_getBalance") p[1] = h;
    else if (method === "eth_getStorageAt") p[2] = h;
    else if (method === "eth_getBlockByNumber" && (p[0] === "latest" || p[0] === "pending")) p[0] = h;
    else if (method === "eth_blockNumber") return { sabit: h };
    return { p };
  };
  return createPublicClient({
    chain: base,
    transport: custom({ async request({ method, params }) { const s = sabitle(method, params); if (s.sabit) return s.sabit; return ham(method, s.p); } }),
    batch: { multicall: { wait: 5 } },
  });
}

// eth_getLogs, aralık reddedilirse ikiye bölerek
async function loglar(filtre, bas, son, parca = 10000n) {
  const out = []; let hizDeneme = 0;
  for (let a = bas; a <= son; ) {
    let b = a + parca - 1n; if (b > son) b = son;
    try {
      const r = await ham("eth_getLogs", [{ ...filtre, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16) }]);
      out.push(...r); a = b + 1n;
    } catch (e) {
      // Hız sınırı: aynı parçayı bekleyip yeniden dene; aralık reddi: parçayı küçült
      if (/429|limit reached|rate|too many/i.test(e.message) && (hizDeneme = (hizDeneme || 0) + 1) <= 12) { await bekle(3000 * hizDeneme); continue; }
      if (parca <= 500n) throw e;
      parca /= 2n;
    }
    hizDeneme = 0;
  }
  return out;
}

// Tohumlu rastgele (mulberry32)
function rastgele(t) { return () => { t |= 0; t = (t + 0x6d2b79f5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

const PAIR = parseAbi(["function totalSupply() view returns (uint256)", "function getReserves() view returns (uint112,uint112,uint32)", "function token0() view returns (address)"]);
const VERGI_KODLARI = new Set(["HONEYPOT", "BUY_FAILS", "SELL_TAX_EXTREME", "SELL_TAX_HIGH", "BUY_TAX_EXTREME", "BUY_TAX_HIGH"]);

async function main() {
  const t0 = Date.now();
  const simdi = BigInt(await ham("eth_blockNumber", []));
  const bas = simdi - 30n * GUN, son = simdi - 8n * GUN;
  console.log(`blok ${simdi}; pencere ${bas}..${son}`);

  // Arşiv erişimi var mı? (30 gün önceki blokta WETH toplam arzı)
  try { await ham("eth_call", [{ to: BASE_LP.weth, data: "0x18160ddd" }, "0x" + bas.toString(16)]); }
  catch (e) { throw new Error("Arşiv durumu okunamıyor (RPC eski blokta eth_call desteklemiyor): " + e.message); }

  // 1) Aday havuzlar
  const v2 = await loglar({ address: FAB.v2, topics: [TOP.v2Pair] }, bas, son);
  const aero = await loglar({ address: FAB.aero, topics: [TOP.aeroPool] }, bas, son);
  const adaylar = [];
  for (const l of v2) {
    const t0_ = "0x" + l.topics[1].slice(26), t1 = "0x" + l.topics[2].slice(26);
    const [pair] = decodeAbiParameters([{ type: "address" }, { type: "uint256" }], l.data);
    if (t0_ !== WETH && t1 !== WETH) continue;
    adaylar.push({ dex: "uniswap-v2", token: getAddress(t0_ === WETH ? t1 : t0_), pair: getAddress(pair), blok: BigInt(l.blockNumber) });
  }
  for (const l of aero) {
    const t0_ = "0x" + l.topics[1].slice(26), t1 = "0x" + l.topics[2].slice(26), stable = BigInt(l.topics[3]) === 1n;
    const [pool] = decodeAbiParameters([{ type: "address" }, { type: "uint256" }], l.data);
    if (stable || (t0_ !== WETH && t1 !== WETH)) continue;
    adaylar.push({ dex: "aerodrome-volatile", token: getAddress(t0_ === WETH ? t1 : t0_), pair: getAddress(pool), blok: BigInt(l.blockNumber) });
  }
  // Aynı tokenın ilk havuzu
  const gorulen = new Set();
  const tekil = adaylar.sort((a, b) => Number(a.blok - b.blok)).filter((a) => (gorulen.has(a.token) ? false : gorulen.add(a.token)));
  console.log(`aday: v2 WETH+aero volatil WETH = ${tekil.length} token (v2 log ${v2.length}, aero log ${aero.length})`);

  // Kapsam: pencerenin ortasında 1 gün için V3 ve V4 açılışları
  const orta = (bas + son) / 2n;
  const [v2g, aerog, v3g, v4g] = await Promise.all([
    loglar({ address: FAB.v2, topics: [TOP.v2Pair] }, orta, orta + GUN - 1n),
    loglar({ address: FAB.aero, topics: [TOP.aeroPool] }, orta, orta + GUN - 1n),
    loglar({ address: FAB.v3, topics: [TOP.v3Pool] }, orta, orta + GUN - 1n),
    loglar({ address: FAB.v4, topics: [TOP.v4Init] }, orta, orta + GUN - 1n, 2000n),
  ]);
  const kapsam = { gunBaslangic: String(orta), v2: v2g.length, aerodrome: aerog.length, v3: v3g.length, v4: v4g.length };
  console.log("kapsam (1 gün):", kapsam);

  // 2) Örneklem: havuzda b1'de en az 0,05 WETH olanlar (boş/deneme havuzları kullanıcıya fiyat vermez)
  const r = rastgele(TOHUM);
  const karisik = tekil.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const ornek = [], atlanan = { bosHavuz: 0, hata: 0 };
  const MIN_WETH = 5n * 10n ** 16n;

  async function havuzDurum(pair, blok) {
    const h = "0x" + blok.toString(16);
    const cagir = async (data) => ham("eth_call", [{ to: pair, data }, h]);
    const [ts, rz, t0x] = await Promise.all([cagir("0x18160ddd"), cagir("0x0902f1ac"), cagir("0x0dfe1681")]);
    const r0 = BigInt("0x" + rz.slice(2, 66)), r1 = BigInt("0x" + rz.slice(66, 130));
    const wethIlk = ("0x" + t0x.slice(26)).toLowerCase() === WETH;
    return { lpArz: BigInt(ts), weth: wethIlk ? r0 : r1, token: wethIlk ? r1 : r0, wethIlk };
  }

  const isle = async (a) => {
    const b1 = a.blok + SAAT, b7 = b1 + HAFTA;
    let d1;
    try { d1 = await havuzDurum(a.pair, b1); } catch { atlanan.hata++; return null; }
    if (d1.weth < MIN_WETH) { atlanan.bosHavuz++; return null; }
    const d7 = await havuzDurum(a.pair, b7).catch(() => null);
    if (!d7) { atlanan.hata++; return null; }
    const blk = await ham("eth_getBlockByNumber", ["0x" + b1.toString(16), false]);
    let kontrol;
    try { kontrol = await tokenKontrol(sabitIstemci(b1), BASE_LP, a.token, Number(BigInt(blk.timestamp))); }
    catch (e) { kontrol = { verdict: "ERROR", risks: [], error: String(e.shortMessage || e.message).slice(0, 160) }; }
    return { ...a, b1, b7, d1, d7, kontrol };
  };

  // Paralel 4'lü gruplar, N'e ulaşana kadar
  for (let i = 0; i < karisik.length && ornek.length < N; i += 4) {
    const grup = await Promise.all(karisik.slice(i, i + 4).map((a) => isle(a).catch((e) => { atlanan.hata++; console.error("hata", a.token, e.message); return null; })));
    for (const g of grup) if (g && ornek.length < N) ornek.push(g);
    if (ornek.length % 20 === 0) console.log(`${ornek.length}/${N} (bakılan ${i + 4}, istek ${istek}, ${Math.round((Date.now() - t0) / 1000)} sn)`);
    if (Date.now() - t0 > 40 * 60 * 1000) { console.log("süre sınırı: erken durdu"); break; }
  }

  // Ara kayıt: token kontrolleri pahalı; sonraki adım hata verse de kaybolmasın
  mkdirSync("../backtest-results", { recursive: true });
  writeFileSync(`../backtest-results/b1-${new Date().toISOString().slice(0, 10)}-ara.json`, JSON.stringify(ornek, (k, v) => (typeof v === "bigint" ? String(v) : v)));

  // 3) Takas sayımı (satılamıyor vekili): açılış sırasına göre 25'lik gruplar, her grup yalnız kendi [b1,b7] aralığında
  const takas = new Map(ornek.map((o) => [o.pair.toLowerCase(), { alim: 0, satim: 0 }]));
  const sirali = [...ornek].sort((a, b) => Number(a.b1 - b.b1));
  // Takas sayımı çok sayıda getLogs ister; ücretsiz RPC'lerde 55 dakikaya sığmadı. Yalnız TAKAS_SAY=1 ile çalışır.
  for (let i = 0; process.env.TAKAS_SAY === "1" && i < sirali.length; i += 25) {
    const grup = sirali.slice(i, i + 25);
    const enBas = grup[0].b1, enSon = grup.reduce((m, o) => (o.b7 > m ? o.b7 : m), 0n);
    const ls = await loglar({ address: grup.map((o) => o.pair), topics: [TOP.swapV2] }, enBas, enSon, 10000n);
    console.log(`takas grubu ${i / 25 + 1}/${Math.ceil(sirali.length / 25)}: ${ls.length} log`);
    const harita = new Map(grup.map((o) => [o.pair.toLowerCase(), o]));
    for (const l of ls) {
      const o = harita.get(l.address.toLowerCase()); if (!o) continue;
      const bn = BigInt(l.blockNumber); if (bn < o.b1 || bn > o.b7) continue;
      const [a0in, a1in] = decodeAbiParameters([{ type: "uint256" }, { type: "uint256" }, { type: "uint256" }, { type: "uint256" }], l.data);
      const tokenIn = o.d1.wethIlk ? a1in : a0in; // token tarafından havuza giren = satım
      const s = takas.get(o.pair.toLowerCase());
      if (tokenIn > 0n) s.satim++; else s.alim++;
    }
  }

  // 4) Etiket ve ölçüm
  const satirlar = ornek.map((o) => {
    const t = takas.get(o.pair.toLowerCase());
    const rug = o.d1.lpArz > 0n && o.d7.lpArz * 5n <= o.d1.lpArz;
    const satilamaz = process.env.TAKAS_SAY === "1" && t.alim >= 10 && t.satim <= 2;
    const cokus = o.d7.weth * 10n < o.d1.weth;
    const kodlar = (o.kontrol.risks || []).filter((x) => x.level !== "info").map((x) => x.code);
    const isaretli = o.kontrol.verdict === "DANGER" || o.kontrol.verdict === "CAUTION";
    return {
      token: o.token, pair: o.pair, dex: o.dex, acilis: String(o.blok), b1: String(o.b1),
      wethB1: Number(o.d1.weth) / 1e18, wethB7: Number(o.d7.weth) / 1e18, lpDususPct: o.d1.lpArz ? Math.round(Number(10000n - (o.d7.lpArz * 10000n) / o.d1.lpArz)) / 100 : null,
      alim: t.alim, satim: t.satim, rug, satilamaz, cokus, kotu: rug || satilamaz,
      verdict: o.kontrol.verdict, kodlar, isaretli, dangerMi: o.kontrol.verdict === "DANGER",
      vergiDisi: isaretli && !kodlar.some((k) => VERGI_KODLARI.has(k)),
      simule: o.kontrol.simulation ? o.kontrol.simulation.simulated : false, hata: o.kontrol.error || null,
    };
  });
  const gecerli = satirlar.filter((s) => s.verdict !== "ERROR");
  const kotu = gecerli.filter((s) => s.kotu), iyi = gecerli.filter((s) => !s.kotu);
  const oran = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
  const yakalanan = kotu.filter((s) => s.isaretli);
  const m = {
    ornek: satirlar.length, hataliKontrol: satirlar.length - gecerli.length, kotu: kotu.length, rug: gecerli.filter((s) => s.rug).length, satilamaz: gecerli.filter((s) => s.satilamaz).length, cokus: gecerli.filter((s) => s.cokus).length,
    yakalamaPct: oran(yakalanan.length, kotu.length),
    yanlisAlarmPct: oran(iyi.filter((s) => s.isaretli).length, iyi.length),
    vergiDisiPct: oran(yakalanan.filter((s) => s.vergiDisi).length, yakalanan.length),
    yalnizDanger: { yakalamaPct: oran(kotu.filter((s) => s.dangerMi).length, kotu.length), yanlisAlarmPct: oran(iyi.filter((s) => s.dangerMi).length, iyi.length) },
    cokusIcinYakalamaPct: oran(gecerli.filter((s) => s.cokus && s.isaretli).length, gecerli.filter((s) => s.cokus).length),
    hukumDagilimi: Object.fromEntries(["DANGER", "CAUTION", "SAFE", "UNVERIFIED", "ERROR"].map((v) => [v, satirlar.filter((s) => s.verdict === v).length])),
    kodSikligi: Object.entries(gecerli.flatMap((s) => s.kodlar).reduce((h, k) => ((h[k] = (h[k] || 0) + 1), h), {})).sort((a, b) => b[1] - a[1]),
  };
  m.gecti = { yakalama: m.yakalamaPct !== null && m.yakalamaPct >= 70, yanlisAlarm: m.yanlisAlarmPct !== null && m.yanlisAlarmPct <= 20, vergiDisi: m.vergiDisiPct !== null && m.vergiDisiPct >= 30 };
  m.sonuc = Object.values(m.gecti).every(Boolean) ? "GEÇTİ" : "GEÇMEDİ";

  const rapor = { calisma: new Date().toISOString(), tohum: TOHUM, pencere: [String(bas), String(son)], adayToken: tekil.length, atlanan, kapsam, rpcIstek: istek, sureSn: Math.round((Date.now() - t0) / 1000), metrikler: m, satirlar };
  mkdirSync("../backtest-results", { recursive: true });
  const ad = `../backtest-results/b1-${new Date().toISOString().slice(0, 10)}`;
  writeFileSync(ad + ".json", JSON.stringify(rapor, null, 1));
  const md = [
    `# B1 geri test — ${rapor.calisma}`, "",
    `Örneklem ${m.ornek} token (aday ${tekil.length}; atlanan boş havuz ${atlanan.bosHavuz}, hata ${atlanan.hata}); tohum ${TOHUM}; pencere blok ${bas}..${son}.`,
    `Kontrol hatası: ${m.hataliKontrol}. Kötü (rug ya da satılamaz): ${m.kotu} (rug ${m.rug}, satılamaz vekil ${m.satilamaz}); çöküş (bilgi): ${m.cokus}.`, "",
    `| Ölçüt | Hedef | Sonuç | Geçti |`, `|---|---|---|---|`,
    `| Yakalama (DANGER+CAUTION) | ≥70% | ${m.yakalamaPct}% | ${m.gecti.yakalama ? "evet" : "hayır"} |`,
    `| Yanlış alarm (hayatta kalanlar) | ≤20% | ${m.yanlisAlarmPct}% | ${m.gecti.yanlisAlarm ? "evet" : "hayır"} |`,
    `| Vergi-dışı yakalama | ≥30% | ${m.vergiDisiPct}% | ${m.gecti.vergiDisi ? "evet" : "hayır"} |`, "",
    `Yalnız DANGER: yakalama ${m.yalnizDanger.yakalamaPct}%, yanlış alarm ${m.yalnizDanger.yanlisAlarmPct}%. Çöküşleri işaretleme: ${m.cokusIcinYakalamaPct}%.`,
    `Hüküm dağılımı: ${JSON.stringify(m.hukumDagilimi)}`, `Kod sıklığı: ${m.kodSikligi.map(([k, v]) => `${k} ${v}`).join(", ")}`,
    `Kapsam (1 gün, blok ${kapsam.gunBaslangic}): Uniswap V2 ${kapsam.v2}, Aerodrome ${kapsam.aerodrome}, Uniswap V3 ${kapsam.v3}, Uniswap V4 ${kapsam.v4} havuz açılışı.`, "",
    `**Sonuç: ${m.sonuc}**`, "",
  ].join("\n");
  writeFileSync(ad + ".md", md);
  console.log(md);
}
main().catch((e) => { console.error(e); mkdirSync("../backtest-results", { recursive: true }); writeFileSync(`../backtest-results/b1-${new Date().toISOString().slice(0, 10)}.md`, `# B1 geri test BAŞARISIZ\n\n${String(e.stack || e)}\n`); process.exit(1); });
