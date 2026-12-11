// B1 son test (11 Aralık 2026, B kolu gün 4/7). Salt okuma.
// Soru: Uniswap V4'te ETH ya da WETH çiftli yeni havuzlarda (10 Aralık testinin dışarıda bıraktığı WETH çiftli
// havuzlar dahil), açılıştan 1 saat sonra bilinebilen BYTECODE_TWIN işareti 7 günlük çöküşü ayırt ediyor mu?
//
// BYTECODE_TWIN: token bayt kodunun karması, b1'den önce likiditesi çekildiği görülmüş başka bir tokenınkiyle aynı.
// Referans tokenlar: test penceresinden önceki 6 rastgele gün (52–31 gün önce) + test penceresinin kendisi; bir
// referansın çekimi yalnız kendi b7'sinde gözlenmiş sayılır (rugBlok = b7_ref), böylece geleceğe bakış olmaz.
//
// Etiket (kontrolden bağımsız, 10 Aralık ile aynı): ÇÖKÜŞ = token ETH fiyatı b7'de b1'in %10'unun altında ya da havuz
//   likiditesi b7'de b1'in %20'sinin altında.
// Önceden yazılan ölçüt (10 Aralık, sonuç görülmeden; 11 Aralık'ta geçerlilik şartı eklendi, yine sonuçtan önce):
//   BYTECODE_TWIN (tam karma) çöküşlerin ≥%50'sini yakalar VE aktif (ilk saatte ≥6 takas) hayatta kalanlarda yanlış
//   alarm ≤%20 → B1 aşama 4'ü geçer. Geçerlilik: aktif hayatta kalan ≥20 ve çöküş ≥20. Geçmezse B1 elenir.
//   Maskeli karma ve diğer kombinasyonlar yalnız keşif amaçlıdır; ölçütü belirlemez.
//
// Kullanım: node backtest/geri-test-b1ikiz.mjs [N=400] [tohum=20261211]
import { encodeFunctionData, decodeFunctionResult, parseAbi, keccak256, toHex, decodeAbiParameters } from "viem";
import { writeFileSync, mkdirSync } from "node:fs";
import { yuzdelik } from "./b1v2-ozellik.mjs";
import { kodKarma, maskeliKarma, ikizOzellik, olcutDegerlendir, tokenFiyatOrani } from "./b1ikiz-ozellik.mjs";

const N = Number(process.argv[2] || 400);
const TOHUM = Number(process.argv[3] || 20261211);
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const PM = "0x498581ff718922c3f8e6a244956af099b2652b2b";
const SV = "0xa3c0c9b65bad0b08107aa264b0f3db444b867a71";
const WETH = "0x4200000000000000000000000000000000000006";
const SIFIR = "0x0000000000000000000000000000000000000000";
const SAAT = 1800n, HAFTA = 302400n, GUN = 43200n;
const SURE_SINIRI = 48 * 60 * 1000;
const REF_SINIF_TAVAN = 15; // karma başına durumu ölçülen en fazla referans (en eskiler)
const TOP = {
  init: keccak256(toHex("Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)")),
  swap: keccak256(toHex("Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)")),
};
const SV_ABI = parseAbi(["function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)", "function getLiquidity(bytes32 poolId) view returns (uint128 liquidity)"]);

let istek = 0, rpcI = 0;
const t0 = Date.now();
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const hx = (b) => "0x" + b.toString(16);
const gecen = () => Date.now() - t0;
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

async function dilimTopla(r, bas, son, ad) {
  const dilimler = Array.from({ length: 6 }, () => bas + BigInt(Math.floor(r() * Number(son - bas - GUN))));
  const hepsi = [];
  for (const d of dilimler) {
    const ls = await loglar({ address: PM, topics: [TOP.init] }, d, d + GUN - 1n);
    for (const l of ls) {
      const c0 = ("0x" + l.topics[2].slice(26)).toLowerCase(), c1 = ("0x" + l.topics[3].slice(26)).toLowerCase();
      const [fee, , hooks] = decodeAbiParameters([{ type: "uint24" }, { type: "int24" }, { type: "address" }, { type: "uint160" }, { type: "int24" }], l.data);
      let token = null, ethSifir = null, eslesme = null;
      if (c0 === SIFIR || c0 === WETH) { token = c1; ethSifir = true; eslesme = c0 === SIFIR ? "ETH" : "WETH"; }
      else if (c1 === WETH) { token = c0; ethSifir = false; eslesme = "WETH"; }
      hepsi.push({ id: l.topics[1], token, ethSifir, eslesme, fee: Number(fee), hooks: hooks.toLowerCase(), blok: BigInt(l.blockNumber), pencere: ad });
    }
    console.log(`${ad} dilim ${d}: ${ls.length} havuz (istek ${istek})`);
  }
  return { dilimler, hepsi };
}

async function main() {
  const simdi = BigInt(await ham("eth_blockNumber", []));
  const r = rastgele(TOHUM);
  const test = await dilimTopla(r, simdi - 30n * GUN, simdi - 8n * GUN, "test");
  const ref = await dilimTopla(r, simdi - 52n * GUN, simdi - 31n * GUN, "ref");
  const testEth = test.hepsi.filter((h) => h.token);
  const karisik = testEth.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

  // 1) Test örneklemi: b1'de likiditesi olan havuzlar
  const ornek = []; let bos = 0, hata = 0;
  for (let i = 0; i < karisik.length && ornek.length < N; i += 8) {
    const grup = karisik.slice(i, i + 8);
    await paralel(grup, 8, async (h) => {
      h.b1 = h.blok + SAAT; h.b7 = h.b1 + HAFTA;
      h.d1 = await durum(h.id, h.b1);
      if (h.d1.liq === 0n) { h.bos = true; return; }
      h.d7 = await durum(h.id, h.b7);
      const sw = await loglar({ address: PM, topics: [TOP.swap, h.id] }, h.blok, h.b1, 1800n);
      h.takas1s = sw.length;
      // V4 Swap olayında miktarlar çağıranın gözünden: negatif = çağıran ödedi. Alım = ETH tarafı negatif.
      const ethAlan = h.ethSifir ? 0 : 1;
      h.alim1s = sw.filter((l) => decodeAbiParameters([{ type: "int128" }, { type: "int128" }], l.data)[ethAlan] < 0n).length;
      const kod = await ham("eth_getCode", [h.token, hx(h.b1)]);
      h.karma = kodKarma(kod); h.maske = maskeliKarma(kod); h.kodBoy = (kod.length - 2) / 2;
    });
    for (const h of grup) { if (h.hata) hata++; else if (h.bos) bos++; else if (h.d7 && ornek.length < N) ornek.push(h); }
    if (ornek.length % 40 < 8) console.log(`${ornek.length}/${N} (bakılan ${i + 8}, istek ${istek}, ${Math.round(gecen() / 1000)} sn)`);
    if (gecen() > SURE_SINIRI / 2) { console.log("test örneklemi süre sınırı"); break; }
  }
  for (const h of ornek) {
    h.fiyatOran7 = tokenFiyatOrani(h.d1.sqrt, h.d7.sqrt, h.ethSifir);
    h.cokus = h.fiyatOran7 < 0.1 || h.d7.liq * 5n < h.d1.liq;
    h.rugBlok = h.d7.liq * 5n < h.d1.liq ? h.b7 : null; // referans olarak: yalnız likidite çekimi
  }
  const maxB1 = ornek.reduce((m, h) => (h.b1 > m ? h.b1 : m), 0n);
  const testKarma = new Set(ornek.map((h) => h.karma).filter(Boolean));
  const testMaske = new Set(ornek.map((h) => h.maske).filter(Boolean));

  // 2) Referans adayları: her iki penceredeki ETH/WETH çiftli havuzlar (örneklemdekiler hariç), açılışı maxB1'den önce
  const ornekId = new Set(ornek.map((h) => h.id));
  const adaylar = [...ref.hepsi, ...test.hepsi].filter((h) => h.token && !ornekId.has(h.id) && h.blok + SAAT + HAFTA < maxB1);
  const tokenKod = new Map();
  const tekil = [...new Set(adaylar.map((h) => h.token))].map((t) => ({ t }));
  console.log(`referans adayı ${adaylar.length} havuz, ${tekil.length} token; kodlar çekiliyor`);
  let kodHata = 0;
  await paralel(tekil, 10, async (x) => {
    if (gecen() > SURE_SINIRI * 0.75) { x.atla = true; return; }
    const kod = await ham("eth_getCode", [x.t, "latest"]);
    tokenKod.set(x.t, { karma: kodKarma(kod), maske: maskeliKarma(kod) });
  });
  kodHata = tekil.filter((x) => x.hata || x.atla).length;
  for (const h of adaylar) Object.assign(h, tokenKod.get(h.token) || { karma: null, maske: null });

  // 3) Test karmalarıyla eşleşen referansların çekim durumu (karma başına en eski REF_SINIF_TAVAN)
  const sec = new Map();
  const ekle = (anahtar, h) => { const k = anahtar; if (!sec.has(k)) sec.set(k, []); sec.get(k).push(h); };
  for (const h of adaylar) {
    if (h.karma && testKarma.has(h.karma)) ekle("k:" + h.karma, h);
    if (h.maske && testMaske.has(h.maske)) ekle("m:" + h.maske, h);
  }
  const olcSet = new Set();
  for (const [, v] of sec) v.sort((a, b) => (a.blok < b.blok ? -1 : 1)).slice(0, REF_SINIF_TAVAN).forEach((h) => olcSet.add(h));
  const olc = [...olcSet];
  console.log(`eşleşen referans ölçümü: ${olc.length} havuz (istek ${istek})`);
  await paralel(olc, 8, async (h) => {
    if (gecen() > SURE_SINIRI) { h.atla = true; return; }
    h.b1 = h.blok + SAAT; h.b7 = h.b1 + HAFTA;
    const d1 = await durum(h.id, h.b1);
    if (d1.liq === 0n) { h.rugBlok = null; h.olculdu = true; return; }
    const d7 = await durum(h.id, h.b7);
    h.rugBlok = d7.liq * 5n < d1.liq ? h.b7 : null; h.olculdu = true;
  });
  const refListe = [...olc.filter((h) => h.olculdu), ...ornek].map((h) => ({ token: h.token, acilis: h.blok, rugBlok: h.rugBlok ?? null, karma: h.karma, maske: h.maske }));
  // Sınıf büyüklüğü için ölçülmemiş adaylar da (rugBlok bilinmiyor → null) sayılır
  const sinifListe = [...adaylar, ...ornek].map((h) => ({ token: h.token, acilis: h.blok, rugBlok: null, karma: h.karma, maske: h.maske }));
  const tamRug = ikizOzellik(ornek, refListe);
  const tamSinif = ikizOzellik(ornek, sinifListe);
  const maskeRug = ikizOzellik(ornek.map((h) => ({ ...h, karma: h.maske })), refListe.map((x) => ({ ...x, karma: x.maske })));
  const maskeSinif = ikizOzellik(ornek.map((h) => ({ ...h, karma: h.maske })), sinifListe.map((x) => ({ ...x, karma: x.maske })));
  for (const h of ornek) {
    h.ikiz = tamRug.get(h.id).oncekiRug; h.sinif = tamSinif.get(h.id).sinif;
    h.mIkiz = maskeRug.get(h.id).oncekiRug; h.mSinif = maskeSinif.get(h.id).sinif;
  }

  // 4) Ölçüt ve keşif
  const birincil = olcutDegerlendir(ornek, (h) => h.ikiz >= 1);
  const kesif = {
    "maskeli ikiz (keşif)": olcutDegerlendir(ornek, (h) => h.mIkiz >= 1),
    "tam karma sınıfı ≥1 (şablon üyesi)": olcutDegerlendir(ornek, (h) => h.sinif >= 1),
    "tekil kod (sınıf 0)": olcutDegerlendir(ornek, (h) => h.sinif === 0),
    "ikiz ≥3": olcutDegerlendir(ornek, (h) => h.ikiz >= 3),
  };
  const oran = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
  const grupla = (f) => {
    const m = {};
    for (const h of ornek) { const k = f(h); (m[k] = m[k] || []).push(h); }
    return Object.entries(m).map(([k, v]) => ({ k, n: v.length, payPct: oran(v.length, ornek.length), cokusPct: oran(v.filter((h) => h.cokus).length, v.length),
      aktifHayatta: v.filter((h) => !h.cokus && h.takas1s >= 6).length, ikizPct: oran(v.filter((h) => h.ikiz >= 1).length, v.length) })).sort((a, b) => b.n - a.n).slice(0, 10);
  };
  const hookTum = Object.entries(test.hepsi.reduce((m, h) => ((m[h.hooks + "|" + (h.eslesme || "diğer")] = (m[h.hooks + "|" + (h.eslesme || "diğer")] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const sinifBoy = Object.entries(ornek.reduce((m, h) => { if (h.karma) m[h.karma] = (m[h.karma] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const m = {
    testHavuz: test.hepsi.length, testEthWeth: testEth.length, refHavuz: ref.hepsi.length,
    eslesme: { ETH: testEth.filter((h) => h.eslesme === "ETH").length, WETH: testEth.filter((h) => h.eslesme === "WETH").length },
    ornek: ornek.length, ornekEslesme: { ETH: ornek.filter((h) => h.eslesme === "ETH").length, WETH: ornek.filter((h) => h.eslesme === "WETH").length },
    bosB1: bos, hata, kodHata, refAday: adaylar.length, refToken: tekil.length, refOlculen: olc.filter((h) => h.olculdu).length, refAtlanan: olc.filter((h) => h.atla || h.hata).length,
    cokus: ornek.filter((h) => h.cokus).length, tabanCokusPct: oran(ornek.filter((h) => h.cokus).length, ornek.length),
    farkliKarma: sinifBoy.length, ornekIciEnBuyukSinif: sinifBoy.slice(0, 5).map(([k, v]) => [k.slice(0, 12), v]),
    takas1s: yuzdelik(ornek.map((h) => h.takas1s)), fiyatOran7: yuzdelik(ornek.map((h) => h.fiyatOran7)),
    birincil, kesif,
    hookEslesme: grupla((h) => h.hooks.slice(0, 10) + "… " + h.eslesme), eslesmeGrup: grupla((h) => h.eslesme),
    hookTum,
  };
  const rapor = { calisma: new Date().toISOString(), tohum: TOHUM, testDilim: test.dilimler.map(String), refDilim: ref.dilimler.map(String), rpcIstek: istek, sureSn: Math.round(gecen() / 1000), metrikler: m,
    satirlar: ornek.map((h) => ({ id: h.id, token: h.token, eslesme: h.eslesme, hooks: h.hooks, acilis: String(h.blok), takas1s: h.takas1s, alim1s: h.alim1s, fiyatOran7: h.fiyatOran7,
      liqB1: String(h.d1.liq), liqB7: String(h.d7.liq), cokus: h.cokus, karma: h.karma, kodBoy: h.kodBoy, sinif: h.sinif, ikiz: h.ikiz, mSinif: h.mSinif, mIkiz: h.mIkiz })) };
  mkdirSync("../backtest-results", { recursive: true });
  const ad = `../backtest-results/b1ikiz-${new Date().toISOString().slice(0, 10)}`;
  writeFileSync(ad + ".json", JSON.stringify(rapor, null, 1));
  const satirOlc = (k, v) => `| ${k} | ${v.isaretli} | %${v.yakalamaPct} | %${v.yanlisAktifPct} | %${v.yanlisTumPct} | %${v.kesinlikPct} | ${v.sonuc} |`;
  const tablo = (rows) => [`| grup | n | pay | çöküş | aktif hayatta | ikiz |`, `|---|---|---|---|---|---|`, ...rows.map((g) => `| ${g.k} | ${g.n} | %${g.payPct} | %${g.cokusPct} | ${g.aktifHayatta} | %${g.ikizPct} |`)];
  const md = [
    `# B1 son test: BYTECODE_TWIN — ${rapor.calisma}`, "",
    `Test penceresi 6 gün: ${m.testHavuz} V4 havuzu, ETH/WETH çiftli ${m.testEthWeth} (ETH ${m.eslesme.ETH}, WETH ${m.eslesme.WETH}). Referans penceresi 6 gün: ${m.refHavuz} havuz.`,
    `Örneklem ${m.ornek} (ETH ${m.ornekEslesme.ETH}, WETH ${m.ornekEslesme.WETH}; b1'de likiditesiz atlanan ${m.bosB1}, hata ${m.hata}). Çöküş ${m.cokus} → taban %${m.tabanCokusPct}.`,
    `Referans: ${m.refAday} aday havuz / ${m.refToken} token (kod hatası/atlanan ${m.kodHata}); eşleşen ölçülen ${m.refOlculen}, atlanan ${m.refAtlanan}.`,
    `Örneklemde ${m.farkliKarma} farklı tam karma; en büyük sınıflar ${JSON.stringify(m.ornekIciEnBuyukSinif)}.`,
    `İlk saat takas ${JSON.stringify(m.takas1s)}; 7 gün fiyat oranı ${JSON.stringify(m.fiyatOran7)}.`, "",
    `| kural | işaretli | yakalama | yanlış alarm (aktif hayatta) | yanlış alarm (tüm hayatta) | kesinlik | sonuç |`, `|---|---|---|---|---|---|---|`,
    satirOlc("**BYTECODE_TWIN (birincil)**", birincil), ...Object.entries(kesif).map(([k, v]) => satirOlc(k, v)), "",
    `Çöküş ${birincil.cokus}, aktif hayatta ${birincil.aktifHayatta}, tüm hayatta ${birincil.hayatta}.`, "",
    `**Eşleşme türüne göre**`, "", ...tablo(m.eslesmeGrup), "",
    `**Hook + eşleşme**`, "", ...tablo(m.hookEslesme), "",
    `Test penceresinde en sık hook|eşleşme: ${m.hookTum.map(([k, n]) => `${k.slice(0, 10)}…${k.split("|")[1]} ${n}`).join(", ")}.`, "",
    `**Ölçüt (birincil): ${birincil.sonuc}**`, `RPC istek ${istek}, süre ${rapor.sureSn} sn.`, "",
  ].join("\n");
  writeFileSync(ad + ".md", md);
  console.log(md);
}
main().catch((e) => { console.error(e); mkdirSync("../backtest-results", { recursive: true }); writeFileSync(`../backtest-results/b1ikiz-${new Date().toISOString().slice(0, 10)}.md`, `# B1 ikiz BAŞARISIZ\n\n${String(e.stack || e)}\n`); process.exit(1); });
