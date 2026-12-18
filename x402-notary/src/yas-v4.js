// Token yaşı ve Uniswap V4 havuzu bulma (B2 doğruluk ölçümünden sonra, 18 Aralık 2026).
// Neden: B2'de kontrolümüz V4'te havuzu olan her tokena "NO_LIQUIDITY → DANGER" diyordu (temiz yeni tokenların %99'u,
// tanınmış tokenların 105'i). Base'deki yeni açılışların büyük çoğunluğu V4'te. Ayrıca kilitsiz V2 likiditesi yeni
// tokenda neredeyse her zaman rug iken (B2: 141/149), yıllardır var olan tanınmış tokenlarda normaldir: yaş ayırır.
import { getAddress, parseAbi, keccak256, toHex, decodeAbiParameters } from "viem";

export const V4 = {
  poolManager: "0x498581ff718922c3f8e6a244956af099b2652b2b",
  stateView: "0xa3c0c9b65bad0b08107aa264b0f3db444b867a71",
};
const WETH = "0x4200000000000000000000000000000000000006";
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const SIFIR = "0x0000000000000000000000000000000000000000";
const INIT = keccak256(toHex("Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)"));
const SV_ABI = parseAbi(["function getLiquidity(bytes32 poolId) view returns (uint128 liquidity)"]);
const GUN = 43200n; // Base: 2 sn blok

// Launchpad hook'ları: havuz likiditesi tasarım gereği launchpad sözleşmesinde tutulur; kurucu çekemez.
// Tohum listesi B2 eğitim örnekleminden (8 rastgele gün, 18 Ara): ≥30 havuz, 0 likidite çekilişi; nüfus sayımı
// b1v4 (10 Ara). Günlük hafıza (ozet.json "hooklar") bu listeyi verisiyle genişletir.
export const LAUNCHPAD_TOHUM = {
  "0xbdf938149ac6a781f94faa0ed45e6a0e984c6544": { havuz: 91, rug: 0 },
  "0x0469a4bd3724dc86c9542f4694c976da13c450c0": { havuz: 33, rug: 0 },
};

/** Hook sınıfı: LAUNCHPAD (likidite kilitli tasarım, kanıtlı), NO_HOOK (sıradan havuz: sağlayıcı çekebilir), UNKNOWN. */
export function hookSinifi(hook, istatistik = null) {
  const h = String(hook || SIFIR).toLowerCase();
  if (h === SIFIR) return { sinif: "NO_HOOK" };
  const s = (istatistik && istatistik[h]) || LAUNCHPAD_TOHUM[h];
  if (s && s.havuz >= 30 && s.rug / s.havuz <= 0.02) return { sinif: "LAUNCHPAD", havuz: s.havuz, rug: s.rug };
  return { sinif: "UNKNOWN", havuz: s ? s.havuz : 0, rug: s ? s.rug : 0 };
}

/**
 * Tokenın oluşturulduğu blok (±~30 dk) ikili aramayla: geçmiş bloklarda eth_getCode. 60 günden eskiyse eski: true.
 * Arşiv okuması yapamayan RPC'de null döner (yaş bilinmiyor).
 */
export async function tokenYasi(okur, token, simdi = null, referans = USDC) {
  try {
    const son = simdi ?? (await okur.getBlockNumber());
    // Her yoklamada USDC'nin (2023'ten beri var) kodu da okunur: boş dönerse RPC o bloğun durumunu tutmuyordur
    // (arşiv değil) ve yaş "bilinmiyor" sayılır; aksi halde eski bir token yanlışlıkla "yeni" görünürdü.
    const var_ = async (b) => {
      const [k, ref] = await Promise.all([okur.getCode({ address: token, blockNumber: b }), referans ? okur.getCode({ address: referans, blockNumber: b }) : "0x01"]);
      if (!ref || ref === "0x") throw new Error("RPC has no historical state");
      return !!k && k !== "0x";
    };
    const alt = son > 60n * GUN ? son - 60n * GUN : 0n;
    if (await var_(alt)) return { eski: true, yasGun: null, olusturmaBlok: null };
    let lo = alt, hi = son; // lo: kod yok, hi: kod var
    while (hi - lo > 900n) { const m = (lo + hi) / 2n; if (await var_(m)) hi = m; else lo = m; }
    return { eski: false, yasGun: Math.round((Number(son - hi) / 43200) * 100) / 100, olusturmaBlok: hi };
  } catch { return null; }
}

/** Token oluşturulduktan sonraki ~16 saatte açılan ETH/WETH çiftli V4 havuzları ve bugünkü likiditeleri. */
export async function v4HavuzBul(okur, token, olusturmaBlok, simdi) {
  const t = getAddress(token).toLowerCase();
  const konu = "0x" + t.slice(2).padStart(64, "0");
  const bas = olusturmaBlok > 900n ? olusturmaBlok - 900n : 0n;
  let son = bas + 30000n; if (son > simdi) son = simdi;
  const ara = async (topics) => {
    const out = [];
    for (let a = bas; a <= son; a += 10000n) { let b = a + 9999n; if (b > son) b = son; out.push(...(await okur.request({ method: "eth_getLogs", params: [{ address: V4.poolManager, topics, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16) }] }))); }
    return out;
  };
  const [bir, iki] = await Promise.all([ara([INIT, null, null, konu]), ara([INIT, null, konu])]);
  const havuzlar = [];
  for (const l of [...bir, ...iki]) {
    const c0 = ("0x" + l.topics[2].slice(26)).toLowerCase(), c1 = ("0x" + l.topics[3].slice(26)).toLowerCase();
    const diger = c0 === t ? c1 : c0;
    if (diger !== SIFIR && diger !== WETH.toLowerCase()) continue;
    const [fee, ts, hooks] = decodeAbiParameters([{ type: "uint24" }, { type: "int24" }, { type: "address" }, { type: "uint160" }, { type: "int24" }], l.data);
    havuzlar.push({ id: l.topics[1], quote: diger === SIFIR ? "ETH" : "WETH", fee: Number(fee), tickSpacing: Number(ts), hooks: hooks.toLowerCase(), acilisBlok: String(BigInt(l.blockNumber)) });
  }
  await Promise.all(havuzlar.map(async (h) => { h.liquidity = String(await okur.readContract({ address: V4.stateView, abi: SV_ABI, functionName: "getLiquidity", args: [h.id] })); }));
  return havuzlar.filter((h) => h.liquidity !== "0");
}
