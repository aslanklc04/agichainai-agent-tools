import { createPublicClient, http, parseAbi, formatUnits, zeroAddress } from "../x402-notary/node_modules/viem/_esm/index.js";
import { base } from "../x402-notary/node_modules/viem/_esm/chains/index.js";

const client = createPublicClient({ chain: base, transport: http(process.env.RPC_URL) });
const WETH = "0x4200000000000000000000000000000000000006";
const V2_FACTORY = "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6"; // Uniswap V2 on Base
const V3_FACTORY = "0x33128a8fC17869897dcE68Ed026d694621f6FDfD"; // Uniswap V3 on Base
const abi = parseAbi([
  "function getPair(address,address) view returns (address)",
  "function getPool(address,address,uint24) view returns (address)",
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function slot0() view returns (uint160 sqrtPriceX96, int24 tick)",
  "function liquidity() view returns (uint128)",
]);
const read = (address, functionName, args = []) => client.readContract({ address, abi, functionName, args });

export async function deepestWethPool(token) {
  const decimals = await read(token, "decimals");
  const wethIsToken0 = BigInt(WETH) < BigInt(token);
  const pools = [];

  const pair = await read(V2_FACTORY, "getPair", [token, WETH]);
  if (pair !== zeroAddress) {
    const weth = Number(formatUnits(await read(WETH, "balanceOf", [pair]), 18));
    const tokens = Number(formatUnits(await read(token, "balanceOf", [pair]), decimals));
    if (tokens > 0) pools.push({ type: "v2", pool: pair, price: weth / tokens, weth, toMove2Pct: weth * (Math.sqrt(1.02) - 1) });
  }

  for (const fee of [100, 500, 3000, 10000]) {
    const pool = await read(V3_FACTORY, "getPool", [token, WETH, fee]);
    if (pool === zeroAddress) continue;
    const [sqrtPriceX96] = await read(pool, "slot0");
    const L = Number(await read(pool, "liquidity"));
    if (!sqrtPriceX96 || !L) continue;
    const s = Number(sqrtPriceX96) / 2 ** 96; // sqrt(token1 / token0), raw units
    const price = (wethIsToken0 ? 1 / (s * s) : s * s) * 10 ** (decimals - 18);
    const weth = Number(formatUnits(await read(WETH, "balanceOf", [pool]), 18));
    // WETH needed to push the token price up 2%, if L stays constant.
    const need = (wethIsToken0 ? L * (Math.sqrt(1.02) / s - 1 / s) : L * s * (Math.sqrt(1.02) - 1)) / 1e18;
    // A narrow range can look deeper than the money that is really there.
    pools.push({ type: `v3/${fee}`, pool, price, weth, toMove2Pct: Math.min(need, weth) });
  }
  return pools.sort((a, b) => b.toMove2Pct - a.toMove2Pct);
}

for (const t of ["0x1bc0c42215582d5A085795f4baDbaC3ff36d1Bcb", "0xAC1Bd2486aAf3B5C0fc3Fd868558b082a531B2B4", "0xBAa5CC21fd487B8Fcc2F632f3F4E8D37262a0842"]) { try { for (const p of await deepestWethPool(t)) console.log("####", t.slice(0, 8), p.type, p.pool, p.price, "WETH", p.weth, "2%", p.toMove2Pct); } catch (e) { console.log("####", t, "HATA", e.message.slice(0, 200)); } }
