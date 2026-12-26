// Base veri paketi: ajanların döngü içinde tekrar tekrar satın aldığı basit veriler.
// gas, token fiyatı (USD), cüzdan bakiyesi. Hepsi canlı zincir okuması.
import { getAddress, parseAbi, formatUnits, formatGwei, isAddress } from "viem";
import { derinFiyat } from "./derin.js";

const ERC20 = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function name() view returns (string)",
]);

export async function gasBilgisi(okur) {
  const [blok, gasPrice, oncelik] = await Promise.all([
    okur.getBlock(),
    okur.getGasPrice(),
    okur.estimateMaxPriorityFeePerGas().catch(() => 0n),
  ]);
  const taban = blok.baseFeePerGas ?? 0n;
  const oneri = (carpan) => taban * BigInt(carpan) / 100n + oncelik;
  const transferUsd = null;
  return {
    chainId: 8453,
    block: Number(blok.number),
    timestamp: new Date(Number(blok.timestamp) * 1000).toISOString(),
    baseFeeGwei: formatGwei(taban),
    priorityFeeGwei: formatGwei(oncelik),
    gasPriceGwei: formatGwei(gasPrice),
    suggested: {
      slow: { maxFeePerGasGwei: formatGwei(oneri(110)), maxPriorityFeePerGasGwei: formatGwei(oncelik) },
      standard: { maxFeePerGasGwei: formatGwei(oneri(150)), maxPriorityFeePerGasGwei: formatGwei(oncelik) },
      fast: { maxFeePerGasGwei: formatGwei(oneri(200) + oncelik), maxPriorityFeePerGasGwei: formatGwei(oncelik * 2n) },
    },
    blockGasUsedPct: blok.gasLimit > 0n ? Math.round(Number((blok.gasUsed * 10000n) / blok.gasLimit)) / 100 : null,
    transferUsd,
  };
}

// Fiyat: bütün havuz tipleri (derin.js). Havuz yoksa hata verir ve ücret alınmaz.
export const fiyatBilgisi = (okur, ay, token) => derinFiyat(okur, ay, token);

export async function bakiyeBilgisi(okur, adres, tokenlar = []) {
  if (!isAddress(adres)) { const e = new Error("address must be a 0x-prefixed 20-byte address"); e.kullanici = true; throw e; }
  const a = getAddress(adres);
  const liste = [...new Set(tokenlar.filter(isAddress).map((t) => getAddress(t)))].slice(0, 20);
  const [eth, ...tok] = await Promise.all([
    okur.getBalance({ address: a }),
    ...liste.map(async (t) => {
      try {
        const [b, d, s] = await Promise.all([
          okur.readContract({ address: t, abi: ERC20, functionName: "balanceOf", args: [a] }),
          okur.readContract({ address: t, abi: ERC20, functionName: "decimals" }),
          okur.readContract({ address: t, abi: ERC20, functionName: "symbol" }).catch(() => null),
        ]);
        return { token: t, symbol: s, balance: formatUnits(b, d), raw: b.toString(), decimals: Number(d) };
      } catch { return { token: t, error: "not an ERC-20 on Base" }; }
    }),
  ]);
  const kod = await okur.getCode({ address: a });
  const delege = typeof kod === "string" && /^0xef0100[0-9a-fA-F]{40}$/.test(kod); // EIP-7702 delegated wallet
  return { address: a, isContract: !!kod && kod !== "0x" && !delege, ...(delege ? { delegatedWallet: true } : {}), eth: formatUnits(eth, 18), tokens: tok };
}
