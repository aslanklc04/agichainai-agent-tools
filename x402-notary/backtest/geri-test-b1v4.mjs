// B1 V4 taban oran çalışması (10 Aralık 2026). Salt okuma.
// Soru: Base'de yeni açılışların ~%97'si Uniswap V4'te. Native ETH çiftli V4 havuzlarında 7 günlük çöküş oranı nedir
// ve açılıştan 1 saat sonra görülebilen bir işaret (hook/başlatıcı, ilk saat takas ve alıcı sayısı, ilk saat fiyat
// hareketi, likidite) çöküşü ayırt ediyor mu?
//
// Adresler: Uniswap v4 resmi dağıtım sayfası (developers.uniswap.org/docs/protocols/v4/deployments, Base 8453):
//   PoolManager 0x498581ff718922c3f8e6a244956af099b2652b2b, StateView 0xa3c0c9b65bad0b08107aa264b0f3db444b867a71
//
// Etiket (kontrolden bağımsız): ÇÖKÜŞ = tokenın ETH fiyatı b7'de b1'in %10'unun altında, ya da havuz likiditesi
//   b7'de b1'in %20'sinin altında (likidite çekildi).
// Önceden yazılan ölçüt (10 Aralık, sonuç görülmeden): 1. saatte görülebilen tek bir işaret, havuzların ≥%20'sini
//   kapsayan ve çöküş oranı taban oranın yarısından az olan bir "daha güvenli" alt grup ayırırsa, VEYA bir işaret
//   çöküşlerin ≥%70'ini yakalarken hayatta kalanlarda ≤%20 yanlış alarm verirse → B1 V4 tasarımı aşama 4'e geçer.
//   Hiçbiri yoksa B1 elenir.
//
// Kullanım: node backtest/geri-test-b1v4.mjs [N=300] [tohum=20261210]
import { encodeFunctionData, decodeFunctionResult, parseAbi, keccak256, toHex, decodeAbiParameters } from "viem";
import { writeFileSync, mkdirSync } from "node:fs";
import { yuzdelik, kuralOlc } from "./b1v2-ozellik.mjs";

const N = Number(process.argv[2] || 300);
const TOHUM = Number(process.argv[3] || 20261210);
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const PM = "0x498581ff718922c3f8e6a244956af099b2652b2b";
const SV = "0xa3c0c9b65bad0b08107aa264b0f3db444b867a71";
const SAAT = 1800n, HAFTA = 302400n, GUN = 43200n;
const SIFIR = "0x0000000000000000000000000000000000000000";
const TOP = {
  init: keccak256(toHex("Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)")),
  swap: keccak256(toHex("Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)")),
};
const SV_ABI = parseAbi(["function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)", "function getLiquidity(bytes32 poolId) view returns (uint128 liquidity)"]);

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
      son = new Error(`${u} ${r.status} ${JSON.stringify(j && j.error).slice(0, 160)}`);
    } catch (e) { son = e; }
    await bekle(250 * (k + 1));
  }
  throw son;
}
async function loglar(filtre, bas, son, parca = 2000n) {
  const out = []; let hiz = 0;
  for (let a = bas; a <= son; ) {
    let b = a + parca - 1n; if (b > son) b = son;
    try { out.push(...(await ham("eth_getLogs", [{ ...filtre, fromBlock: hx(a), toBlock: hx(b) }]))); a = b + 1n; hiz = 0; }
    catch (e) {
      if (/429|limit|rate|too many/i.test(e.message) && ++hiz <= 12) { await bekle(3000 * hiz); continue; }
      if (parca <= 250n) throw e;
      parca /= 2n;
    }
  }
  return out;
}
function rastgele(t) { return () => { t |= 0; t = (t + 0x6d2b79f5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
async function paralel(dizi, n, f) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < dizi.length) { const k = i++; try { await f(dizi[k]); } catch (e) { dizi[k].hata = String(e.message).slice(0, 120); } } }));
}
async function durum(id, blok) {
  const c = async (functionName) => decodeFunctionResult({ abi: SV_ABI, functionName, data: await ham("eth_call", [{ to: SV, data: encodeFunctionData({ abi: SV_ABI, functionName, args: [id] }) }, hx(blok)]) });
  const [s0, liq] = await Promise.all([c("getSlot0"), c("getLiquidity")]);
  return { sqrt: s0[0], liq };
}
// currency0 = ETH: fiyat (token1 / ETH) = (sqrt/2^96)^2. Tokenın ETH fiyatı bunun tersi; oran için sqrt yeterli:
// tokenFiyatı_b7 / tokenFiyatı_b1 = (sqrt_b1 / sqrt_b7)^2
const fiyatOrani = (s1, s7) => (s7 > 0n ? Number((s1 * 10n ** 9n) / s7) ** 2 / 1e18 : 0);

async function main() {
  const simdi = BigInt(await ham("eth_blockNumber", []));
  const bas = simdi - 30n * GUN, son = simdi - 8n * GUN;
  console.log(`blok ${simdi}; pencere ${bas}..${son}`);
  // Tüm pencere için Initialize logu çok büyük: tohumlu rastgele 1 günlük 6 dilim
  const r = rastgele(TOHUM);
  const dilimler = Array.from({ length: 6 }, () => bas + BigInt(Math.floor(r() * Number(son - bas - GUN))));
  const hepsi = [];
  for (const d of dilimler) {
    const ls = await loglar({ address: PM, topics: [TOP.init] }, d, d + GUN - 1n);
    for (const l of ls) {
      const c0 = ("0x" + l.topics[2].slice(26)).toLowerCase(), c1 = ("0x" + l.topics[3].slice(26)).toLowerCase();
      const [fee, ts, hooks] = decodeAbiParameters([{ type: "uint24" }, { type: "int24" }, { type: "address" }, { type: "uint160" }, { type: "int24" }], l.data);
      hepsi.push({ id: l.topics[1], c0, token: c1, fee: Number(fee), ts: Number(ts), hooks: hooks.toLowerCase(), blok: BigInt(l.blockNumber) });
    }
    console.log(`dilim ${d}: ${ls.length} havuz (istek ${istek})`);
  }
  const eth = hepsi.filter((h) => h.c0 === SIFIR);
  const hookTum = Object.entries(hepsi.reduce((m, h) => ((m[h.hooks] = (m[h.hooks] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const karisik = eth.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

  const ornek = []; let bos = 0, hata = 0;
  for (let i = 0; i < karisik.length && ornek.length < N; i += 6) {
    const grup = karisik.slice(i, i + 6);
    await paralel(grup, 6, async (h) => {
      h.b1 = h.blok + SAAT; h.b7 = h.b1 + HAFTA;
      h.d1 = await durum(h.id, h.b1);
      if (h.d1.liq === 0n) { h.bos = true; return; }
      h.d7 = await durum(h.id, h.b7);
      const sw = await loglar({ address: PM, topics: [TOP.swap, h.id] }, h.blok, h.b1, 1800n);
      h.takas1s = sw.length;
      // Alım takası: amount0 < 0 (çağıranın ETH bakiyesi azaldı). Olaydaki "sender" yönlendiricidir, kullanıcı değil;
      // bu yüzden tekil alıcı yerine alım takası sayılır.
      h.alici1s = sw.filter((l) => decodeAbiParameters([{ type: "int128" }], l.data)[0] < 0n).length;
      const ilk = sw.length ? decodeAbiParameters([{ type: "int128" }, { type: "int128" }, { type: "uint160" }], sw[0].data)[2] : null;
      h.ilkSaatFiyat = ilk ? fiyatOrani(ilk, h.d1.sqrt) : null; // ilk takastan b1'e token fiyatı oranı
    });
    for (const h of grup) { if (h.hata) hata++; else if (h.bos) bos++; else if (h.d7 && ornek.length < N) ornek.push(h); }
    if (ornek.length % 30 < 6) console.log(`${ornek.length}/${N} (bakılan ${i + 6}, istek ${istek}, ${Math.round((Date.now() - t0) / 1000)} sn)`);
    if (Date.now() - t0 > 45 * 60 * 1000) { console.log("süre sınırı"); break; }
  }

  for (const h of ornek) {
    h.fiyatOran7 = fiyatOrani(h.d1.sqrt, h.d7.sqrt);
    h.cokus = h.fiyatOran7 < 0.1 || h.d7.liq * 5n < h.d1.liq;
  }
  const taban = ornek.length ? ornek.filter((h) => h.cokus).length / ornek.length : null;
  const oran = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
  // Alt grup analizi: her işaret için tercile/kategori çöküş oranı
  const grupla = (ad, f) => {
    const m = {};
    for (const h of ornek) { const k = f(h); (m[k] = m[k] || []).push(h); }
    return { ad, gruplar: Object.entries(m).map(([k, v]) => ({ k, n: v.length, payPct: oran(v.length, ornek.length), cokusPct: oran(v.filter((h) => h.cokus).length, v.length) })).sort((a, b) => b.n - a.n).slice(0, 8) };
  };
  const tercile = (vals) => { const s = [...vals].sort((a, b) => a - b); return [s[Math.floor(s.length / 3)], s[Math.floor((2 * s.length) / 3)]]; };
  const [ta, tb] = tercile(ornek.map((h) => h.takas1s));
  const [aa, ab] = tercile(ornek.map((h) => h.alici1s));
  const hookTop = new Set(hookTum.slice(0, 6).map((x) => x[0]));
  const isaretler = [
    grupla("hook (ilk 6 + diğer)", (h) => (hookTop.has(h.hooks) ? h.hooks : "diğer")),
    grupla(`ilk saat takas (tercile ${ta}/${tb})`, (h) => (h.takas1s <= ta ? "düşük" : h.takas1s <= tb ? "orta" : "yüksek")),
    grupla(`ilk saat alım takası (tercile ${aa}/${ab})`, (h) => (h.alici1s <= aa ? "düşük" : h.alici1s <= ab ? "orta" : "yüksek")),
    grupla("ilk saat fiyat (ilk takas→b1)", (h) => (h.ilkSaatFiyat === null ? "takas yok" : h.ilkSaatFiyat < 0.5 ? "<0,5x" : h.ilkSaatFiyat < 2 ? "0,5–2x" : h.ilkSaatFiyat < 10 ? "2–10x" : ">10x")),
  ];
  // Ölçüt değerlendirmesi
  let gecen = [];
  for (const i of isaretler) for (const g of i.gruplar) if (taban !== null && g.payPct >= 20 && g.cokusPct !== null && g.cokusPct < (taban * 100) / 2) gecen.push(`${i.ad}: ${g.k} (pay %${g.payPct}, çöküş %${g.cokusPct})`);
  const bayraklar = {
    "takas yok ya da düşük": (h) => h.takas1s <= ta,
    "ilk saatte fiyat <0,5x": (h) => h.ilkSaatFiyat !== null && h.ilkSaatFiyat < 0.5,
    "alım takası düşük": (h) => h.alici1s <= aa,
  };
  const bayrakOlc = Object.fromEntries(Object.entries(bayraklar).map(([k, f]) => [k, kuralOlc(ornek, (h) => h.cokus, f)]));
  for (const [k, v] of Object.entries(bayrakOlc)) if (v.yakalamaPct >= 70 && v.yanlisAlarmPct !== null && v.yanlisAlarmPct <= 20) gecen.push(`bayrak ${k}: yakalama %${v.yakalamaPct}, yanlış alarm %${v.yanlisAlarmPct}`);
  const m = {
    dilimGun: 6, v4Havuz: hepsi.length, ethCifti: eth.length, ethPayPct: oran(eth.length, hepsi.length),
    hookTum: hookTum.slice(0, 10), hookSayisi: hookTum.length,
    ornek: ornek.length, bosB1: bos, hata, cokus: ornek.filter((h) => h.cokus).length, tabanCokusPct: taban !== null ? Math.round(taban * 1000) / 10 : null,
    fiyatOran7: yuzdelik(ornek.map((h) => h.fiyatOran7)), takas1s: yuzdelik(ornek.map((h) => h.takas1s)), alici1s: yuzdelik(ornek.map((h) => h.alici1s)),
    isaretler, bayrakOlc, gecen, sonuc: gecen.length ? "GEÇTİ" : "GEÇMEDİ",
  };
  const rapor = { calisma: new Date().toISOString(), tohum: TOHUM, pencere: [String(bas), String(son)], dilimler: dilimler.map(String), rpcIstek: istek, sureSn: Math.round((Date.now() - t0) / 1000), metrikler: m,
    satirlar: ornek.map((h) => ({ id: h.id, token: h.token, hooks: h.hooks, fee: h.fee, acilis: String(h.blok), takas1s: h.takas1s, alici1s: h.alici1s, ilkSaatFiyat: h.ilkSaatFiyat, fiyatOran7: h.fiyatOran7, liqB1: String(h.d1.liq), liqB7: String(h.d7.liq), cokus: h.cokus })) };
  mkdirSync("../backtest-results", { recursive: true });
  const ad = `../backtest-results/b1v4-${new Date().toISOString().slice(0, 10)}`;
  writeFileSync(ad + ".json", JSON.stringify(rapor, null, 1));
  const md = [
    `# B1 V4 taban oran — ${rapor.calisma}`, "",
    `6 rastgele günlük dilimde ${m.v4Havuz} V4 havuzu; native ETH çiftli ${m.ethCifti} (%${m.ethPayPct}); farklı hook ${m.hookSayisi}.`,
    `En sık hooklar: ${m.hookTum.map(([h, n]) => `${h.slice(0, 10)}… ${n}`).join(", ")}.`,
    `Örneklem ${m.ornek} (b1'de likiditesiz atlanan ${m.bosB1}, hata ${m.hata}). Çöküş (fiyat −%90 ya da likidite −%80): ${m.cokus} → taban %${m.tabanCokusPct}.`,
    `7 gün fiyat oranı yüzdelikleri ${JSON.stringify(m.fiyatOran7)}; ilk saat takas ${JSON.stringify(m.takas1s)}; ilk saat alım ${JSON.stringify(m.alici1s)}.`, "",
    ...m.isaretler.flatMap((i) => [`**${i.ad}**`, "", `| grup | n | pay | çöküş |`, `|---|---|---|---|`, ...i.gruplar.map((g) => `| ${g.k} | ${g.n} | %${g.payPct} | %${g.cokusPct} |`), ""]),
    `Bayraklar: ${Object.entries(m.bayrakOlc).map(([k, v]) => `${k}: yakalama %${v.yakalamaPct}, yanlış alarm %${v.yanlisAlarmPct}`).join("; ")}.`, "",
    `**Ölçüt: ${m.sonuc}** ${m.gecen.join(" · ")}`, `RPC istek ${istek}, süre ${rapor.sureSn} sn.`, "",
  ].join("\n");
  writeFileSync(ad + ".md", md);
  console.log(md);
}
main().catch((e) => { console.error(e); mkdirSync("../backtest-results", { recursive: true }); writeFileSync(`../backtest-results/b1v4-${new Date().toISOString().slice(0, 10)}.md`, `# B1 V4 BAŞARISIZ\n\n${String(e.stack || e)}\n`); process.exit(1); });
