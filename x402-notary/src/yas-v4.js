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
const GUN = 432000n; // Base: 5 Kasım 2026'dan (Denim) beri 0,2 sn blok; öncesi 2 sn idi. 30 günlük pencere artık tamamen yeni hızda.
// Geriye bakış: 30 gün. Kural yalnız "30 günden genç mi" sorusunu sorar; daha derin geçmiş okuması bazı ücretsiz
// RPC'lerde reddediliyor (Worker ölçümü, 18 Ara).
const GERI_GUN = 30n;

// Launchpad hook'ları: havuz likiditesi tasarım gereği launchpad sözleşmesinde tutulur; kurucu çekemez.
// Tohum listesi B2 eğitim örnekleminden (8 rastgele gün, 18 Ara): ≥30 havuz, 0 likidite çekilişi; nüfus sayımı
// b1v4 (10 Ara). Günlük hafıza (ozet.json "hooklar") bu listeyi verisiyle genişletir.
export const LAUNCHPAD_TOHUM = {
  // 31 Ara 2026 ölçümü (arastirma/dukkan-veri.mjs): 24-31 Aralık'ta açılan 111.984 havuzdan tür başına ≤81 havuz, en az 2 gün izlendi.
  // rug = ilk 30 dakikada konan likiditenin en az %80'i sonradan çekilmiş. (Aynı günkü ilk ölçüm 2 sn blok varsaydığı için süreleri yanlıştı.)
  "0x0469a4bd3724dc86c9542f4694c976da13c450c0": { havuz: 80, rug: 0 }, "0x5e320ea6278107968c119942e57d876c5f922acc": { havuz: 80, rug: 0 }, "0xf8df392d399af9c1235b02e5df8c56fedb7978cc": { havuz: 81, rug: 0 }, "0xbb7784a4d481184283ed89619a3e3ed143e1adc0": { havuz: 80, rug: 0 }, "0x9c7155d7216454d9d894f792c8b5c564f2c66acc": { havuz: 80, rug: 0 }, "0x0d9ddcc907658e3c61318d0f979f978e600aa880": { havuz: 80, rug: 0 }, "0xbb49ba1e244afebd67901d6d8f440e596efae8cc": { havuz: 80, rug: 0 }, "0xbdf938149ac6a781f94faa0ed45e6a0e984c6544": { havuz: 81, rug: 0 }, "0x91121b7c6af1ddeada04923200b5ec86b7ae28e4": { havuz: 80, rug: 0 }, "0xacf358b129423f0107b0bf892b3eff6c770128cc": { havuz: 54, rug: 0 }, "0x767d7f16d48a88caaca3f7db981043268d7c4088": { havuz: 43, rug: 0 }, "0x588c683ecc450f8b2aadb13d7f63792b840425dc": { havuz: 41, rug: 0 },
  // Likiditesi çekilenler
  "0xabe00f597c00dd6af4f765413d9f1bf387048088": { havuz: 81, rug: 81 }, "0x72a610db01ce73a8a88dda24338370a3752de8cc": { havuz: 74, rug: 74 }, "0x26c51717320c4ceca144bb0b8d93458235e6a8cc": { havuz: 64, rug: 64 }, "0x94ebe90e9e9cfccf2f4207311b8af1de1e22a8cc": { havuz: 54, rug: 26 }, "0xc5ce39c7e24e7e8a66314e9f7beac9f1ddc74088": { havuz: 74, rug: 26 }, "0x408cf4c4da89cd8dc4b884ec8b35ed6438cb6888": { havuz: 35, rug: 21 }, "0x982c806c8bd5bf1d8812aae99ed5ae60fd4728cc": { havuz: 33, rug: 20 }, "0x0c6a2ca2962226de6ff7db1e122c35b5add668cc": { havuz: 81, rug: 20 },
};
/** Hook'suz sıradan havuzlar, aynı ölçüm. */
export const DUZ_HAVUZ = { havuz: 260, rug: 202 };

/** Hook sınıfı: LAUNCHPAD (likidite kilitli tasarım, kanıtlı), NO_HOOK (sıradan havuz: sağlayıcı çekebilir), UNKNOWN. */
export function hookSinifi(hook, istatistik = null) {
  const h = String(hook || SIFIR).toLowerCase();
  if (h === SIFIR) return { sinif: "NO_HOOK" };
  const a = istatistik && istatistik[h], b = LAUNCHPAD_TOHUM[h], s = a && b ? (b.havuz >= a.havuz ? b : a) : a || b;
  if (s && s.havuz >= 30 && s.rug / s.havuz <= 0.02) return { sinif: "LAUNCHPAD", havuz: s.havuz, rug: s.rug };
  if (s && s.havuz >= 30 && s.rug / s.havuz >= 0.1) return { sinif: "WITHDRAWN_BEFORE", havuz: s.havuz, rug: s.rug };
  return { sinif: "UNKNOWN", havuz: s ? s.havuz : 0, rug: s ? s.rug : 0 };
}

/**
 * Tokenın oluşturulduğu blok (±~30 dk) ikili aramayla: geçmiş bloklarda eth_getCode. 30 günden eskiyse eski: true.
 * Arşiv okuması yapamayan RPC'de null döner (yaş bilinmiyor).
 */
export async function tokenYasi(okur, token, simdi = null, referans = USDC, bellek = null) {
  // Oluşturulma bloğu değişmez: bir kez bulununca yeniden aranmaz (yalnız gün sayısı tazelenir).
  const an = String(token).toLowerCase(), b0 = bellek?.get(an); if (b0?.eski) return { ...b0 }; if (b0 && simdi) { const gun = Math.round((Number(simdi - b0.olusturmaBlok) / 432000) * 100) / 100; if (gun < 30) return { ...b0, yasGun: gun }; }
  const y = await yasAra(okur, token, simdi, referans); if (y && bellek) { if (bellek.size > 5000) bellek.clear(); bellek.set(an, { ...y }); } return y;
}
async function yasAra(okur, token, simdi, referans) {
  // Cloudflare Worker'da her RPC isteği bir alt istek sayılır (sınır var): ikili arama yerine her turda 16 noktayı
  // birlikte yoklayan (JSON-RPC toplu isteğine sığan) 16'lı arama: 30 gün ≈ 13 milyon blok, 3 turda ~3200 blok (~10 dk).
  try {
    const son = simdi ?? (await okur.getBlockNumber());
    const kod = (b) => okur.getCode({ address: token, blockNumber: b }).then((k) => !!k && k !== "0x");
    const alt = son > GERI_GUN * GUN ? son - GERI_GUN * GUN : 0n;
    const [eskiVar, ref] = await Promise.all([kod(alt), referans ? okur.getCode({ address: referans, blockNumber: alt }) : "0x01"]);
    // Referans (USDC, 2023'ten beri var) boşsa RPC o bloğun durumunu tutmuyordur: yaş bilinmiyor
    if (!ref || ref === "0x") { sonYasHatasi = "reference contract empty at the old block (RPC keeps no historical state)"; return null; }
    if (eskiVar) return { eski: true, yasGun: null, olusturmaBlok: null };
    let lo = alt, hi = son; // lo: kod yok, hi: kod var
    for (let tur = 0; tur < 5 && hi - lo > 9000n; tur++) {
      const adim = (hi - lo) / 16n || 1n;
      const noktalar = [];
      for (let b = lo + adim; b < hi; b += adim) noktalar.push(b);
      const sonuc = await Promise.all(noktalar.map(kod));
      const i = sonuc.indexOf(true);
      if (i === -1) lo = noktalar[noktalar.length - 1] ?? lo; else { hi = noktalar[i]; if (i > 0) lo = noktalar[i - 1]; }
    }
    return { eski: false, yasGun: Math.round((Number(son - hi) / 432000) * 100) / 100, olusturmaBlok: hi };
  } catch (e) { sonYasHatasi = String(e.shortMessage || e.message || e).split("\n")[0].slice(0, 160); return null; }
}
/** Son yaş okuma hatası (teşhis için; yalnız hata metni, adres içermez) */
export let sonYasHatasi = null;

/** Token oluşturulduktan sonraki ~4,5 saatte açılan ETH/WETH çiftli V4 havuzları ve bugünkü likiditeleri. */
export async function v4HavuzBul(okur, token, olusturmaBlok, simdi) {
  const t = getAddress(token).toLowerCase();
  const konu = "0x" + t.slice(2).padStart(64, "0");
  const bas = olusturmaBlok > 9000n ? olusturmaBlok - 9000n : 0n;
  let son = bas + 90000n; if (son > simdi) son = simdi;
  const ara = async (topics) => {
    const parcalar = [];
    for (let a = bas; a <= son; a += 10000n) { let b = a + 9999n; if (b > son) b = son; parcalar.push([a, b]); }
    // Parçalar birlikte gönderilir: toplu istekli istemcide tek alt istek
    return (await Promise.all(parcalar.map(([a, b]) => okur.request({ method: "eth_getLogs", params: [{ address: V4.poolManager, topics, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16) }] })))).flat();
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
