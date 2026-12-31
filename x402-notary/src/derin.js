// Derin fiyat (26 Aralık 2026): Base'de para nerede duruyorsa oradan fiyat okur. Neden: arastirma/havuz-olcum.mjs — tanınmış tokenların çoğunda
// likidite V3 tipi havuzlarda, biz ise V2 havuzuna bakıyorduk (MORPHO: 687 bin $ havuz varken fiyat 0). Uniswap V2/V3/V4, Aerodrome (eski ve Slipstream), PancakeSwap V3.
// Havuzlar "fiyatı %2 oynatmak için gereken dolar" ile karşılaştırılır. V3'te bu, havuzdaki gerçek karşı tutarla sınırlıdır: dar aralığa sıkıştırılmış az para derin görünemez.
import { getAddress, parseAbi, formatUnits, keccak256, encodeAbiParameters, zeroAddress } from "viem";
const kul = (m, kod, durum = 400, ek) => Object.assign(new Error(m), { kullanici: true, kod, durum, ...(ek ? { ek } : {}) });
const ERC20 = parseAbi(["function name() view returns (string)", "function symbol() view returns (string)", "function decimals() view returns (uint8)", "function totalSupply() view returns (uint256)", "function balanceOf(address) view returns (uint256)"]);
const V2F = parseAbi(["function getPair(address,address) view returns (address)"]), AF = parseAbi(["function getPool(address,address,bool) view returns (address)"]), V3F = parseAbi(["function getPool(address,address,uint24) view returns (address)"]), SF = parseAbi(["function getPool(address,address,int24) view returns (address)"]);
const V2 = parseAbi(["function getReserves() view returns (uint256,uint256,uint256)"]), V3 = parseAbi(["function slot0() view returns (uint160 sqrtPriceX96, int24 tick)", "function liquidity() view returns (uint128)"]);
const SV = parseAbi(["function getSlot0(bytes32) view returns (uint160 sqrtPriceX96, int24 tick, uint24 a, uint24 b)", "function getLiquidity(bytes32) view returns (uint128)"]);
const LINK = parseAbi(["function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)"]);
const W = "0x4200000000000000000000000000000000000006", U = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
export const DERIN = {
  multicall: "0xca11bde05977b3631167028862be2a173976ca11", stateView: "0xa3c0c9b65bad0b08107aa264b0f3db444b867a71",
  v3: [{ dex: "uniswap-v3", fab: "0x33128a8fc17869897dce68ed026d694621f6fdfd", ucret: [100, 200, 300, 400, 500, 3000, 10000] }, { dex: "pancakeswap-v3", fab: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865", ucret: [100, 500, 2500, 10000] }],
  slip: [{ dex: "aerodrome-slipstream", fab: "0x5e7bb104d84c7cb9b682aac2f3d509f5f406809a", aralik: [1, 10, 50, 100, 200, 2000] }, { dex: "aerodrome-slipstream-2", fab: "0xade65c38cd4849adba595a4323a8c7ddfe89716a", aralik: [1, 10, 50, 100, 200, 500, 2000] }, { dex: "aerodrome-slipstream-3", fab: "0xf8f2eb4940cfe7d13603dddd87f123820fc061ef", aralik: [1, 10, 50, 80, 100, 150, 200, 500, 2000] },
    // Aero (31 Ara 2026): Aerodrome yeni fabrikaya geçti; Base'in en yoğun havuzlarının çoğu burada. Aralıklar zincirden (tickSpacings) okundu.
    { dex: "aerodrome-slipstream-4", fab: "0x9cb220581b91b0c83223012fe69688b92ad07a76", aralik: [1, 10, 50, 100, 150, 200, 250] }], // github.com/aerodrome-finance/slipstream
  // Karşı taraf olabilecek paralar. ZORA ve VIRTUAL: launchpad tokenlarının çoğu bunlarla açılıyor.
  karsi: [["WETH", W, 18], ["USDC", U, 6], ["VIRTUAL", "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b", 18], ["ZORA", "0x1111111111166b7fe7bd91427724b487980afc69", 18], ["cbBTC", "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf", 8]],
  // V4 havuzunun kimliği anahtarından hesaplanır; aşağıdakiler ölçümde görülen kalıplardır: [hook, ücret, aralık]
  v4: [[zeroAddress, 100, 1], [zeroAddress, 500, 10], [zeroAddress, 3000, 60], [zeroAddress, 10000, 200], ["0x0469a4bd3724dc86c9542f4694c976da13c450c0", 8388608, 200], ["0xbdf938149ac6a781f94faa0ed45e6a0e984c6544", 8388608, 200], ["0x5e320ea6278107968c119942e57d876c5f922acc", 0, 200], ["0x9c7155d7216454d9d894f792c8b5c564f2c66acc", 0, 200], ["0xf8df392d399af9c1235b02e5df8c56fedb7978cc", 8388608, 200], ["0x0d9ddcc907658e3c61318d0f979f978e600aa880", 8388608, 200], ["0x34a45c6b61876d739400bd71228cbcbd4f53e8cc", 8388608, 200], ["0xdd5eeaff7bd481ad55db083062b13a3cdf0a68cc", 8388608, 200], ["0xd60d6b218116cfd801e28f78d011a203d2b068cc", 8388608, 200], ["0xb429d62f8f3bffb98cdb9569533ea23bf0ba28cc", 8388608, 200], ["0xbb7784a4d481184283ed89619a3e3ed143e1adc0", 8388608, 10],
    // 31 Ara 2026 ölçümü; yalnız ETH ve USDC ile açılıyorlar (4. alan)
    ["0x0c6a2ca2962226de6ff7db1e122c35b5add668cc", 0, 60, 1], ["0x767d7f16d48a88caaca3f7db981043268d7c4088", 0, 60, 1], ["0xc5ce39c7e24e7e8a66314e9f7beac9f1ddc74088", 0, 60, 1], ["0x6dcba8ce3b567224b59bf08024d23814fd828044", 0, 200, 1], ["0xbb49ba1e244afebd67901d6d8f440e596efae8cc", 0, 1000, 1], ["0x91121b7c6af1ddeada04923200b5ec86b7ae28e4", 8388608, 60, 1], ["0xabe00f597c00dd6af4f765413d9f1bf387048088", 0, 60, 1], ["0x94ebe90e9e9cfccf2f4207311b8af1de1e22a8cc", 0, 60, 1], ["0x588c683ecc450f8b2aadb13d7f63792b840425dc", 0, 60, 1], ["0xacf358b129423f0107b0bf892b3eff6c770128cc", 8388608, 60], ["0x72a610db01ce73a8a88dda24338370a3752de8cc", 0, 60, 1], ["0x26c51717320c4ceca144bb0b8d93458235e6a8cc", 0, 60, 1]],
};
/** Yazım kolaylığı: ajan "BRETT" yazarsa da bulunur. Yalnız adresi bizce ölçülmüş tanınmış tokenlar; cevapta adres her zaman yazar. */
const TANINAN = { WETH: W, ETH: W, USDC: U, BRETT: "0x532f27101965dd16442E59d40670FaF5eBB142E4", AERO: "0x940181a94A35A4569E4529A3CDfB74e38FD98631", VIRTUAL: "0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b", DEGEN: "0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed", TOSHI: "0xAC1Bd2486aAf3B5C0fc3Fd868558b082a531B2B4", CBBTC: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", CBETH: "0x2Ae3F1Ec7F1F5012CFEab0185bfc7aa3cf0DEc22", EURC: "0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42", MORPHO: "0xBAa5CC21fd487B8Fcc2F632f3F4E8D37262a0842", ZORA: "0x1111111111166b7FE7bd91427724B487980aFc69", KAITO: "0x98d0baa52b2D063E780DE12F615f963Fe8537553", CLANKER: "0x1bc0c42215582d5A085795f4baDbaC3ff36d1Bcb", AIXBT: "0x4F9Fd6Be4a90f2620860d680c0d4d5Fb53d1A825", AGI: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80" };
export function tokenOku(q = {}) {
  let t = String(q.token || q.address || q.tokenAddress || q.token_address || q.contract || q.contractAddress || q.ca || q.symbol || "").trim().replace(/^\$/, ""); t = /0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/.exec(t)?.[0] || t;
  return TANINAN[t.toUpperCase()] || t;
}
const S96 = 2 ** 96, kucuk = (a, b) => BigInt(a) < BigInt(b);
export const v4Kimlik = (a, b, fee, ts, hook) => { const [x, y] = kucuk(a, b) ? [a, b] : [b, a]; return keccak256(encodeAbiParameters(["address", "address", "uint24", "int24", "address"].map((type) => ({ type })), [x, y, fee, ts, hook])); };
const bol = (L, n) => { const r = []; for (let i = 0; i < L.length; i += n) r.push(L.slice(i, i + n)); return r; };
async function toplu(okur, L) {
  if (!L.length) return []; const P = await Promise.all(bol(L, 120).map((contracts) => okur.multicall({ contracts, allowFailure: true, batchSize: 0, multicallAddress: DERIN.multicall })));
  const S = P.flat(); if (S.length >= 5 && S.every((x) => x.status !== "success")) throw Object.assign(new Error("The chain could not be read right now."), { gecici: true }); return S.map((x) => (x.status === "success" ? x.result : null));
}
/** Havuzun kendi fiyatı ve derinliği (karşı para cinsinden). */
export function yogun(sqrt, L, tokenIlk, dT, dQ) { const s = Number(sqrt) / S96, ham = s * s, olcek = 10 ** (dT - dQ); if (!(s > 0) || !(Number(L) > 0)) return null; return { fiyat: tokenIlk ? ham * olcek : olcek / ham, sanal: (tokenIlk ? Number(L) * s : Number(L) / s) / 10 ** dQ }; }
const YUZDE2 = Math.sqrt(1.02) - 1;
async function havuzlar(okur, ay, token, karsi) {
  const t = token.toLowerCase(), Q = karsi.filter((q) => q[1].toLowerCase() !== t), oku = (address, abi, functionName, args = []) => ({ address, abi, functionName, args });
  const aday = []; for (const q of Q) {
    const ana = q[0] === "WETH" || q[0] === "USDC";
    for (const f of ay.v2) if (ana || q[0] === "VIRTUAL") aday.push({ tip: "v2", dex: f.dex, q, c: oku(f.factory, V2F, "getPair", [token, q[1]]) });
    if (ay.aerodrome) aday.push({ tip: "v2", dex: "aerodrome-volatile", q, c: oku(ay.aerodrome.factory, AF, "getPool", [token, q[1], false]) });
    for (const f of DERIN.v3) for (const u of f.ucret) aday.push({ tip: "v3", dex: f.dex, fee: u, q, c: oku(f.fab, V3F, "getPool", [token, q[1], u]) });
    for (const f of DERIN.slip) for (const u of f.aralik) aday.push({ tip: "v3", dex: f.dex, tickSpacing: u, q, c: oku(f.fab, SF, "getPool", [token, q[1], u]) });
  }
  const V = []; for (const q of [["ETH", zeroAddress, 18], ...Q.filter((x) => x[0] !== "cbBTC")]) for (const [h, f, ts, dar] of DERIN.v4) { if ((q[1] === zeroAddress && t === W) || (dar && q[0] !== "ETH" && q[0] !== "USDC")) continue; const id = v4Kimlik(token, q[1], f, ts, h); V.push({ tip: "v4", dex: "uniswap-v4", fee: f, tickSpacing: ts, hook: h, q, id }); }
  const meta = [oku(token, ERC20, "name"), oku(token, ERC20, "symbol"), oku(token, ERC20, "decimals"), oku(token, ERC20, "totalSupply"), oku(ay.ethUsd, LINK, "latestRoundData")];
  const R = await toplu(okur, [...meta, ...aday.map((a) => a.c), ...V.flatMap((v) => [oku(DERIN.stateView, SV, "getSlot0", [v.id]), oku(DERIN.stateView, SV, "getLiquidity", [v.id])])]);
  const [ad, sembol, dec, arz, eth] = R; if (dec === null) throw kul("this address is not an ERC-20 token on Base", "not_a_token"); const ethUsd = eth ? Number(eth[1]) / 1e8 : null, dT = Number(dec);
  const var_ = aday.map((a, i) => ({ ...a, adres: R[meta.length + i] })).filter((a) => a.adres && a.adres !== zeroAddress), k = meta.length + aday.length;
  const D = await toplu(okur, var_.flatMap((a) => (a.tip === "v2" ? [oku(a.adres, V2, "getReserves"), oku(a.q[1], ERC20, "balanceOf", [a.adres])] : [oku(a.adres, V3, "slot0"), oku(a.adres, V3, "liquidity"), oku(a.q[1], ERC20, "balanceOf", [a.adres])]))); let i = 0; const H = [];
  for (const a of var_) { const ilk = kucuk(token, a.q[1]), dQ = a.q[2], o = { ...a, adres: getAddress(a.adres) }; if (a.tip === "v2") { const r = D[i++]; i++; if (!r) continue; const rT = Number(ilk ? r[0] : r[1]) / 10 ** dT, rQ = Number(ilk ? r[1] : r[0]) / 10 ** dQ; if (!(rT > 0 && rQ > 0)) continue; H.push({ ...o, fiyat: rQ / rT, bakiye: rQ, derin: rQ * YUZDE2 }); } else { const s = D[i++], L = D[i++], b = D[i++], y = s && L ? yogun(s[0], L, ilk, dT, dQ) : null; if (!y) continue; const bak = Number(b || 0n) / 10 ** dQ; H.push({ ...o, fiyat: y.fiyat, bakiye: bak, derin: Math.min(y.sanal * YUZDE2, bak) }); } }
  V.forEach((v, n) => { const s = R[k + 2 * n], L = R[k + 2 * n + 1], y = s && L ? yogun(s[0], L, kucuk(token, v.q[1]), dT, v.q[2]) : null; if (y) H.push({ ...v, fiyat: y.fiyat, bakiye: null, derin: y.sanal * YUZDE2 }); });
  return { ad, sembol, dT, arz, ethUsd, H };
}
/** Açılmış ama şu anki fiyatta likiditesi olmayan V4 havuzları (yeni token, henüz alıcı yok). Fiyat vermez, yalnız havuzun var olduğunu söyler. */
export async function v4Var(okur, token) {
  const t = token.toLowerCase(), V = []; for (const q of [["ETH", zeroAddress, 18], ...DERIN.karsi]) for (const [h, f, ts, dar] of DERIN.v4) { if (q[1].toLowerCase() === t || h === zeroAddress || q[0] === "cbBTC" || (dar && q[0] !== "ETH" && q[0] !== "USDC")) continue; V.push({ hook: h, fee: f, tickSpacing: ts, quote: q[0], pool: v4Kimlik(token, q[1], f, ts, h) }); }
  const R = await toplu(okur, V.map((v) => ({ address: DERIN.stateView, abi: SV, functionName: "getSlot0", args: [v.pool] }))); return V.filter((v, i) => R[i] && R[i][0] > 0n);
}
const sigara = (n) => (n ? Number(n.toPrecision(10)) : n), para = (n) => Math.round(n * 100) / 100;
/** Fiyatın kendisi. Hiç havuz yoksa hata verir (ücret alınmaz); 0 ya da uydurma fiyat dönmez. */
export async function derinFiyat(okur, ay, ham, { ic = false } = {}) {
  let token; try { token = getAddress(ham); } catch { throw kul("add ?token=0x… (an ERC-20 address on Base)", "bad_token"); }
  const { ad, sembol, dT, arz, ethUsd, H } = await havuzlar(okur, ay, token, ic ? DERIN.karsi.slice(0, 2) : DERIN.karsi), t = token.toLowerCase(), simdi = new Date().toISOString();
  const bilgi = { token: { address: token, name: ad, symbol: sembol, decimals: dT, totalSupply: arz === null ? null : formatUnits(arz, dT) } };
  if (t === W) { if (!ethUsd) throw Object.assign(new Error("The ETH price feed could not be read right now."), { gecici: true }); return { ...bilgi, priceUsd: ethUsd, source: { dex: "chainlink", feed: "ETH/USD" }, confidence: "HIGH", checkedAt: simdi }; }
  const kur = { WETH: ethUsd, ETH: ethUsd, USDC: 1 }; for (const q of ["VIRTUAL", "ZORA", "cbBTC"]) if (H.some((h) => h.q[0] === q)) kur[q] = await derinFiyat(okur, ay, DERIN.karsi.find((x) => x[0] === q)[1], { ic: true }).then((r) => r.priceUsd, (e) => { if (e.gecici) throw e; return null; });
  const L = H.filter((h) => kur[h.q[0]]).map((h) => ({ ...h, usd: h.fiyat * kur[h.q[0]], derinUsd: h.derin * kur[h.q[0]], likUsd: h.bakiye === null ? null : h.bakiye * kur[h.q[0]] * 2 })).filter((h) => h.usd > 0 && Number.isFinite(h.usd) && h.derinUsd > 0.01).sort((a, b) => b.derinUsd - a.derinUsd);
  // V4'te havuzun kendi parası ayrı okunamaz; başka yerde yeterli gerçek para varsa o kullanılır.
  const gercek = L.filter((h) => h.tip !== "v4"), enCok = [...gercek].sort((a, b) => b.likUsd - a.likUsd)[0], en = gercek[0]?.derinUsd >= 25 ? gercek[0] : L[0]?.derinUsd < 1 && enCok ? enCok : L[0]; if (!en) throw kul("no pool with a usable price was found for this token on Uniswap V2, V3 or V4, Aerodrome or PancakeSwap", "no_price", 404, { token: bilgi.token });
  const diger = L.filter((h) => h !== en && h.derinUsd >= Math.max(5, en.derinUsd * 0.05)), sapma = diger.length ? Math.max(...diger.map((h) => Math.abs(h.usd / en.usd - 1) * 100)) : null;
  const guven = en.derinUsd >= 250 && (sapma === null || sapma < 3) ? "HIGH" : en.derinUsd >= 10 && (sapma === null || sapma < 15) ? "MEDIUM" : "LOW", top = (tip) => para(L.filter((h) => h.tip === tip).reduce((a, h) => a + (h.likUsd || 0), 0));
  const kisa = (h) => ({ dex: h.dex, pool: h.adres || h.id, quote: h.q[0], ...(h.tip === "v2" ? {} : { fee: h.fee, tickSpacing: h.tickSpacing }), ...(h.tip === "v4" && h.hook !== zeroAddress ? { hook: h.hook } : {}), priceUsd: sigara(h.usd), liquidityUsd: h.likUsd === null ? null : para(h.likUsd), usdToMovePrice2Pct: para(h.derinUsd) });
  return { ...bilgi, priceUsd: sigara(en.usd), source: kisa(en), confidence: guven, usdToMovePrice2Pct: para(en.derinUsd), poolsFound: L.length, otherPools: L.filter((h) => h !== en).slice(0, 4).map(kisa), largestGapPct: sapma === null ? null : Math.round(sapma * 100) / 100, fullyDilutedValueUsd: arz === null ? null : para(en.usd * Number(formatUnits(arz, dT))), totalLiquidityUsd: { v2Style: top("v2"), v3: top("v3") }, note: guven === "LOW" ? "Little money in the pools, or the pools disagree: a small trade can move this price a lot." : null, checkedAt: simdi };
}
