// B1 geri test v2 (10 Aralık 2026). Salt okuma; arşiv RPC'de eth_call / eth_getLogs / eth_getTransactionByHash.
//
// Neden v2: 9 Aralık testi 300/300 DANGER (LIQUIDITY_REMOVABLE) ve 299/300 rug verdi. Taban oran %99,7 olunca
// "her şeye DANGER" doğru ama ayırt etmiyor; yanlış alarm 1 hayatta kalan üzerinden ölçüldü (anlamsız).
// v2 soruları:
//  Q1 Taban oranlar: penceredeki TÜM V2/Aerodrome-volatil WETH havuzları (örneklem değil) için rug etiketi;
//     ilk 1 saatte çekilenler dahil (v1 bunları "boş havuz" diye atlıyordu).
//  Q2 Çekilme zamanı: rug olanlarda LP'nin %80 düştüğü ilk blok (ikili arama, ~10 dk hassasiyet).
//  Q3 Dağıtıcı kümelenmesi: havuz açılış işlemini gönderen adres (tx.from). Yoğunlaşma ve
//     SERIAL_RUGGER özelliği: aynı adres, bu havuzun b1'inden ÖNCE başka bir havuzunun likiditesini çekmiş mi.
//  Q4 Hayatta kalanlarda canlı kontrol (src/tokencheck.js, değiştirilmeden) + karşılaştırma için 30 rastgele rug.
//  Q5 Pazar yapısı: 1 günlük Uniswap V4 Initialize olayları hook adresine ve karşı varlığa (ETH/WETH/USDC/diğer) göre.
//
// Önceden yazılan başarı ölçütü (10 Aralık, sonuç görülmeden):
//  SERIAL_RUGGER: rug olanlarda yakalama ≥ %50 VE hayatta kalanlarda yanlış alarm ≤ %20 (hayatta kalan ≥ 10 ise;
//  daha azsa "yetersiz örnek", geçti sayılmaz). Bu özellik vergi/honeypot taramasının göremediği türdendir.
//
// Kullanım: node backtest/geri-test-b1v2.mjs [tohum=20261210]
import { createPublicClient, custom, getAddress, keccak256, toHex, decodeAbiParameters } from "viem";
import { base } from "viem/chains";
import { writeFileSync, mkdirSync } from "node:fs";
import { tokenKontrol } from "../src/tokencheck.js";
import { BASE_LP } from "../src/lplock.js";
import { seriOzellik, kuralOlc, yuzdelik, yogunlasma, ilkBlok } from "./b1v2-ozellik.mjs";

const TOHUM = Number(process.argv[2] || 20261210);
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const WETH = BASE_LP.weth.toLowerCase();
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const SAAT = 1800n, HAFTA = 302400n, GUN = 43200n, DAKIKA = 30n;
const MIN_WETH = 5n * 10n ** 16n;
const SURE_SINIR = 45 * 60 * 1000;

const TOP = {
  v2Pair: keccak256(toHex("PairCreated(address,address,address,uint256)")),
  aeroPool: keccak256(toHex("PoolCreated(address,address,bool,address,uint256)")),
  v4Init: keccak256(toHex("Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)")),
};
const FAB = { v2: "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6", aero: BASE_LP.aerodrome.factory, v4: "0x498581fF718922c3f8e6A244956aF099B2652b2b" };

let istek = 0, rpcI = 0;
const t0 = Date.now();
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const hx = (b) => "0x" + b.toString(16);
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
function sabitIstemci(blok) {
  const h = hx(blok);
  const sabitle = (method, p) => {
    p = [...(p || [])];
    if (method === "eth_call" || method === "eth_getCode" || method === "eth_getBalance") p[1] = h;
    else if (method === "eth_getStorageAt") p[2] = h;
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
      if (parca <= 500n) throw e;
      parca /= 2n;
    }
  }
  return out;
}
function rastgele(t) { return () => { t |= 0; t = (t + 0x6d2b79f5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

async function havuzDurum(pair, blok) {
  const h = hx(blok);
  const c = (data) => ham("eth_call", [{ to: pair, data }, h]);
  const [ts, rz, t0x] = await Promise.all([c("0x18160ddd"), c("0x0902f1ac"), c("0x0dfe1681")]);
  const r0 = BigInt("0x" + rz.slice(2, 66)), r1 = BigInt("0x" + rz.slice(66, 130));
  const wethIlk = ("0x" + t0x.slice(26)).toLowerCase() === WETH;
  return { lpArz: BigInt(ts), weth: wethIlk ? r0 : r1 };
}
async function paralel(dizi, n, f) {
  const out = new Array(dizi.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < dizi.length) { const k = i++; try { out[k] = await f(dizi[k], k); } catch (e) { out[k] = { hata: String(e.message).slice(0, 120) }; } } }));
  return out;
}

async function main() {
  const simdi = BigInt(await ham("eth_blockNumber", []));
  const bas = simdi - 30n * GUN, son = simdi - 8n * GUN;
  console.log(`blok ${simdi}; pencere ${bas}..${son}`);

  // Adaylar (tüm V2 + Aerodrome volatil WETH havuzları; aynı tokenın ilk havuzu)
  const [v2, aero] = [await loglar({ address: FAB.v2, topics: [TOP.v2Pair] }, bas, son), await loglar({ address: FAB.aero, topics: [TOP.aeroPool] }, bas, son)];
  const ham_ = [];
  for (const l of v2) {
    const a = "0x" + l.topics[1].slice(26), b = "0x" + l.topics[2].slice(26);
    if (a !== WETH && b !== WETH) continue;
    const [pair] = decodeAbiParameters([{ type: "address" }, { type: "uint256" }], l.data);
    ham_.push({ dex: "uniswap-v2", token: getAddress(a === WETH ? b : a), pair: getAddress(pair), blok: BigInt(l.blockNumber), tx: l.transactionHash });
  }
  for (const l of aero) {
    const a = "0x" + l.topics[1].slice(26), b = "0x" + l.topics[2].slice(26);
    if (BigInt(l.topics[3]) === 1n || (a !== WETH && b !== WETH)) continue;
    const [pool] = decodeAbiParameters([{ type: "address" }, { type: "uint256" }], l.data);
    ham_.push({ dex: "aerodrome-volatile", token: getAddress(a === WETH ? b : a), pair: getAddress(pool), blok: BigInt(l.blockNumber), tx: l.transactionHash });
  }
  const gor = new Set();
  const adaylar = ham_.sort((a, b) => Number(a.blok - b.blok)).filter((a) => (gor.has(a.token) ? false : gor.add(a.token))).map((a) => ({ ...a, id: a.pair.toLowerCase(), b1: a.blok + SAAT, b7: a.blok + SAAT + HAFTA }));
  console.log(`aday ${adaylar.length}`);

  // Q1+Q3: her aday için dağıtıcı ve durum (açılış+1 dk, b1, b7)
  await paralel(adaylar, 6, async (a) => {
    const tx = await ham("eth_getTransactionByHash", [a.tx]);
    a.from = tx ? tx.from.toLowerCase() : null;
    a.d0 = await havuzDurum(a.pair, a.blok + DAKIKA).catch(() => null);
    a.d1 = await havuzDurum(a.pair, a.b1).catch(() => null);
    a.d7 = await havuzDurum(a.pair, a.b7).catch(() => null);
  });
  console.log(`durumlar tamam (istek ${istek}, ${Math.round((Date.now() - t0) / 1000)} sn)`);

  // Etiket: hiç likidite görmemiş (açılış+1 dk ve b1'de WETH < 0,05) havuzlar dışarıda
  for (const a of adaylar) {
    const w0 = a.d0 ? a.d0.weth : 0n, w1 = a.d1 ? a.d1.weth : 0n;
    a.likiditeGordu = w0 >= MIN_WETH || w1 >= MIN_WETH;
    a.ilkSaatRug = !!(a.d0 && a.d1 && w0 >= MIN_WETH && a.d0.lpArz > 0n && a.d1.lpArz * 5n <= a.d0.lpArz);
    a.rug7 = !!(a.d1 && a.d7 && w1 >= MIN_WETH && a.d1.lpArz > 0n && a.d7.lpArz * 5n <= a.d1.lpArz);
    a.hayatta = !!(a.d1 && a.d7 && w1 >= MIN_WETH && !a.rug7);
    a.rugBlok = null;
  }

  // Q2: çekilme bloğu (ikili arama). İlk saatte çekilenler (açılış, b1], 7 günde çekilenler (b1, b7]
  await paralel(adaylar.filter((a) => a.ilkSaatRug || a.rug7), 6, async (a) => {
    if (Date.now() - t0 > SURE_SINIR * 0.6) { a.rugBlok = a.ilkSaatRug ? a.b1 : a.b7; a.rugBlokYaklasik = true; return; } // süre: üst sınır (temkinli)
    const ref = a.ilkSaatRug ? a.d0.lpArz : a.d1.lpArz;
    const alt = a.ilkSaatRug ? a.blok + DAKIKA : a.b1, ust = a.ilkSaatRug ? a.b1 : a.b7;
    a.rugBlok = await ilkBlok(alt, ust, async (b) => (await havuzDurum(a.pair, b)).lpArz * 5n <= ref, a.ilkSaatRug ? 30n : 300n);
  });
  console.log(`çekilme blokları tamam (istek ${istek}, ${Math.round((Date.now() - t0) / 1000)} sn)`);

  // SERIAL_RUGGER (yalnız b1 öncesi bilgi)
  const seri = seriOzellik(adaylar);
  for (const a of adaylar) Object.assign(a, seri.get(a.id));

  // Q4: hayatta kalanlarda + 30 rastgele 7-gün rug'da canlı kontrol
  const r = rastgele(TOHUM);
  const rug7ler = adaylar.filter((a) => a.rug7).map((a) => [r(), a]).sort((x, y) => x[0] - y[0]).slice(0, 30).map((x) => x[1]);
  const kontrolEdilecek = [...adaylar.filter((a) => a.hayatta), ...rug7ler];
  await paralel(kontrolEdilecek, 4, async (a) => {
    if (Date.now() - t0 > SURE_SINIR) { a.kontrol = { verdict: "ATLANDI", risks: [] }; return; }
    const blk = await ham("eth_getBlockByNumber", [hx(a.b1), false]);
    try { a.kontrol = await tokenKontrol(sabitIstemci(a.b1), BASE_LP, a.token, Number(BigInt(blk.timestamp))); }
    catch (e) { a.kontrol = { verdict: "ERROR", risks: [], error: String(e.shortMessage || e.message).slice(0, 160) }; }
  });

  // Q5: V4 pazar yapısı (pencere ortasında 1 gün)
  const orta = (bas + son) / 2n;
  const v4 = await loglar({ address: FAB.v4, topics: [TOP.v4Init] }, orta, orta + GUN - 1n, 2000n).catch((e) => ({ hata: e.message }));
  let v4Ozet = null;
  if (Array.isArray(v4)) {
    const hook = new Map(), karsi = { ETH: 0, WETH: 0, USDC: 0, diger: 0 };
    for (const l of v4) {
      const c0 = ("0x" + l.topics[2].slice(26)).toLowerCase(), c1 = ("0x" + l.topics[3].slice(26)).toLowerCase();
      const [, , h] = decodeAbiParameters([{ type: "uint24" }, { type: "int24" }, { type: "address" }, { type: "uint160" }, { type: "int24" }], l.data);
      const hk = h.toLowerCase();
      hook.set(hk, (hook.get(hk) || 0) + 1);
      if (c0 === "0x0000000000000000000000000000000000000000") karsi.ETH++; else if (c0 === WETH || c1 === WETH) karsi.WETH++; else if (c0 === USDC || c1 === USDC) karsi.USDC++; else karsi.diger++;
    }
    v4Ozet = { gunBaslangic: String(orta), havuz: v4.length, karsi, hookSayisi: hook.size, enCokHook: [...hook.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8) };
  }

  // Ölçüm
  const gordu = adaylar.filter((a) => a.likiditeGordu);
  const etiketli = adaylar.filter((a) => a.rug7 || a.hayatta);
  const rugSaat = (a) => (a.rugBlok ? Number(a.rugBlok - a.blok) / 1800 : null);
  const seriKural = kuralOlc(etiketli, (a) => a.rug7, (a) => a.oncekiRug > 0);
  const seriVarMi = kuralOlc(etiketli, (a) => a.rug7, (a) => a.oncekiHavuz > 0);
  const kontrolSat = kontrolEdilecek.filter((a) => a.kontrol && !["ERROR", "ATLANDI"].includes(a.kontrol.verdict));
  const isaret = (a) => ["DANGER", "CAUTION"].includes(a.kontrol.verdict);
  const kodlar = (a) => (a.kontrol.risks || []).filter((x) => x.level !== "info").map((x) => x.code);
  const m = {
    aday: adaylar.length, likiditeGordu: gordu.length, hicLikiditeYok: adaylar.length - gordu.length,
    ilkSaatRug: gordu.filter((a) => a.ilkSaatRug).length, rug7: etiketli.filter((a) => a.rug7).length, hayatta: etiketli.filter((a) => a.hayatta).length,
    tumRugPct: gordu.length ? Math.round(((gordu.filter((a) => a.ilkSaatRug || a.rug7).length) / gordu.length) * 1000) / 10 : null,
    cekilmeSaati: { ilkSaat: yuzdelik(gordu.filter((a) => a.ilkSaatRug).map(rugSaat).filter((x) => x !== null)), yediGun: yuzdelik(etiketli.filter((a) => a.rug7).map(rugSaat).filter((x) => x !== null)) },
    yaklasikCekilme: adaylar.filter((a) => a.rugBlokYaklasik).length,
    wethB1Rug: yuzdelik(etiketli.filter((a) => a.rug7).map((a) => Number(a.d1.weth) / 1e18)),
    wethB1Hayatta: yuzdelik(etiketli.filter((a) => a.hayatta).map((a) => Number(a.d1.weth) / 1e18)),
    yogunlasma: yogunlasma(gordu), dagiticiYok: adaylar.filter((a) => !a.from).length,
    SERIAL_RUGGER: seriKural, ONCEKI_HAVUZ_VAR: seriVarMi,
    kontrol: {
      hayattaKalan: { n: kontrolSat.filter((a) => a.hayatta).length, isaretliPct: kuralOlc(kontrolSat.filter((a) => a.hayatta), () => false, isaret).yanlisAlarmPct, hukum: Object.entries(kontrolSat.filter((a) => a.hayatta).reduce((h, a) => ((h[a.kontrol.verdict] = (h[a.kontrol.verdict] || 0) + 1), h), {})) },
      rug30: { n: kontrolSat.filter((a) => a.rug7).length, isaretliPct: kuralOlc(kontrolSat.filter((a) => a.rug7), () => true, isaret).yakalamaPct },
      kodHayatta: Object.entries(kontrolSat.filter((a) => a.hayatta).flatMap(kodlar).reduce((h, k) => ((h[k] = (h[k] || 0) + 1), h), {})),
      kodRug: Object.entries(kontrolSat.filter((a) => a.rug7).flatMap(kodlar).reduce((h, k) => ((h[k] = (h[k] || 0) + 1), h), {})),
    },
    v4: v4Ozet || { hata: v4.hata },
  };
  const yeterli = m.hayatta >= 10;
  m.olcut = { seriYakalama: seriKural.yakalamaPct !== null && seriKural.yakalamaPct >= 50, seriYanlisAlarm: yeterli && seriKural.yanlisAlarmPct !== null && seriKural.yanlisAlarmPct <= 20, yeterliHayatta: yeterli };
  m.sonuc = m.olcut.seriYakalama && m.olcut.seriYanlisAlarm ? "GEÇTİ" : yeterli ? "GEÇMEDİ" : "YETERSİZ ÖRNEK";

  const ser = (k, v) => (typeof v === "bigint" ? String(v) : v);
  const satirlar = adaylar.map((a) => ({ token: a.token, pair: a.pair, dex: a.dex, from: a.from, acilis: a.blok, b1: a.b1, wethB1: a.d1 ? Number(a.d1.weth) / 1e18 : null, wethB7: a.d7 ? Number(a.d7.weth) / 1e18 : null, ilkSaatRug: a.ilkSaatRug, rug7: a.rug7, hayatta: a.hayatta, rugSaat: rugSaat(a), oncekiHavuz: a.oncekiHavuz, oncekiRug: a.oncekiRug, verdict: a.kontrol ? a.kontrol.verdict : null, kodlar: a.kontrol ? kodlar(a) : null }));
  const rapor = { calisma: new Date().toISOString(), tohum: TOHUM, pencere: [String(bas), String(son)], rpcIstek: istek, sureSn: Math.round((Date.now() - t0) / 1000), metrikler: m, satirlar };
  mkdirSync("../backtest-results", { recursive: true });
  const ad = `../backtest-results/b1v2-${new Date().toISOString().slice(0, 10)}`;
  writeFileSync(ad + ".json", JSON.stringify(rapor, ser, 1));
  const md = [
    `# B1 geri test v2 — ${rapor.calisma}`, "",
    `Pencere blok ${bas}..${son} (bugün−30g..−8g). Aday ${m.aday} token; likidite gören ${m.likiditeGordu} (hiç görmeyen ${m.hicLikiditeYok}).`,
    `İlk 1 saatte çekilen: ${m.ilkSaatRug}. b1→7 gün çekilen: ${m.rug7}. 7 gün hayatta: ${m.hayatta}. Likidite görenlerde toplam rug: %${m.tumRugPct}.`,
    `Çekilme saati (açılıştan): ilk saat ${JSON.stringify(m.cekilmeSaati.ilkSaat)}; 7 gün ${JSON.stringify(m.cekilmeSaati.yediGun)}; yaklaşık (süre) ${m.yaklasikCekilme}.`,
    `b1 WETH — rug: ${JSON.stringify(m.wethB1Rug)}; hayatta: ${JSON.stringify(m.wethB1Hayatta)}.`,
    `Dağıtıcı yoğunlaşması: ${JSON.stringify(m.yogunlasma)}.`, "",
    `| Kural | Yakalama (rug) | Yanlış alarm (hayatta) |`, `|---|---|---|`,
    `| SERIAL_RUGGER (b1 öncesi çekimi olan dağıtıcı) | %${seriKural.yakalamaPct} (${seriKural.kotu}) | %${seriKural.yanlisAlarmPct} (${seriKural.yanlisAlarmSayi}/${seriKural.iyi}) |`,
    `| Önceki havuzu olan dağıtıcı | %${seriVarMi.yakalamaPct} | %${seriVarMi.yanlisAlarmPct} (${seriVarMi.yanlisAlarmSayi}/${seriVarMi.iyi}) |`, "",
    `Canlı kontrol — hayatta kalan ${m.kontrol.hayattaKalan.n}: işaretli %${m.kontrol.hayattaKalan.isaretliPct}, hüküm ${JSON.stringify(m.kontrol.hayattaKalan.hukum)}; kodlar ${JSON.stringify(m.kontrol.kodHayatta)}.`,
    `Canlı kontrol — rastgele ${m.kontrol.rug30.n} rug: işaretli %${m.kontrol.rug30.isaretliPct}; kodlar ${JSON.stringify(m.kontrol.kodRug)}.`, "",
    `V4 (1 gün): ${JSON.stringify(m.v4)}`, "",
    `**Ölçüt (SERIAL_RUGGER yakalama ≥%50, yanlış alarm ≤%20, hayatta ≥10): ${m.sonuc}**`, `RPC istek ${istek}, süre ${rapor.sureSn} sn.`, "",
  ].join("\n");
  writeFileSync(ad + ".md", md);
  console.log(md);
}
main().catch((e) => { console.error(e); mkdirSync("../backtest-results", { recursive: true }); writeFileSync(`../backtest-results/b1v2-${new Date().toISOString().slice(0, 10)}.md`, `# B1 v2 BAŞARISIZ\n\n${String(e.stack || e)}\n`); process.exit(1); });
