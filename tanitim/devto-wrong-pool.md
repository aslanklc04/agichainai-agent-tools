---
title: "Our price API said $2.84. The token traded at $8.63. The pool held six cents."
tags: web3, ai, javascript, api
published: https://dev.to/aslanklc04/our-price-api-said-284-the-token-traded-at-863-the-pool-held-six-cents-2ipk (27 Aralık 2026; YAYINLANDI, tekrar yayınlama)
---

*Disclosure: I run AGIChainAI, the paid service named at the end. This post was written with the help of AI. The mistake below was ours, the numbers come from our own on-chain readings, and the code works without our service.*

On 26 December we compared our Base price endpoint with the pools where the money really is. For one well-known token, CLANKER, we answered **$2.84**. The deepest pool said **$8.63**.

Nothing had crashed. We had read a real pool, and that pool contained about six cents.

## What went wrong

Our code looked at the older pool types: Uniswap V2 and the classic Aerodrome pools. It picked the largest one it could find. For many tokens on Base the largest *old-style* pool is not where trading happens.

| Token | Pool we read | Money in it | Money in Uniswap V3 pools |
| --- | --- | --- | --- |
| CLANKER | Aerodrome stable | $0.06 | $346,294 |
| TOSHI | Aerodrome volatile | $54 | $580,257 |
| ZORA | Uniswap V2 | $9 | $27,321 |
| MORPHO | Uniswap V2 | $0 | $686,843 |

For MORPHO we returned a price of zero. Our answers did carry a "thin liquidity" note, but a bot that reads only the price field never sees a note.

## The dangerous case is the one that looks fine

I measured again on 27 December, at block 75854147. This time the V2 pool for CLANKER said $8.99 and the deepest pool said $8.56, a gap of 5%. The V2 pool held about **one cent** of WETH.

TOSHI was closer still: 0.1% apart, with $20 of WETH in the V2 pool.

So comparing prices is not a safe test. An empty pool can show a sensible price one day and a wild one after a single tiny trade. A bot that trusts it can get hurt in three ways:

- It sets a limit or a stop from a number nobody can trade at.
- It sends the swap to that pool and gets almost nothing back, if its slippage limit is loose.
- It values a position wrongly, then decides on that value.

## Ask how much money moves the price

The useful question is: **how much would it take to move this pool's price by 2%?** Rank pools by that number, not by the first one your factory call returns.

For a V2 pool it is about 1% of the money on the quote side: `reserve * (sqrt(1.02) - 1)`.

For a V3 pool you can work it out from `liquidity()` and `slot0()`. There is one trap. A small amount of money squeezed into a very narrow range reports a huge `liquidity()`. So cap the result at the quote tokens the pool really holds.

```js
import { createPublicClient, http, parseAbi, formatUnits, zeroAddress } from "viem";
import { base } from "viem/chains";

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

console.table(await deepestWethPool(process.argv[2]));
```

Save it as `pools.mjs`, install `viem`, set `RPC_URL` to a Base endpoint and run `node pools.mjs 0x1bc0c42215582d5A085795f4baDbaC3ff36d1Bcb`. When I ran it for CLANKER it returned:

| Pool | WETH in the pool | WETH to move the price 2% |
| --- | --- | --- |
| Uniswap V3, 1% fee | 102.12 | 1.789 |
| Uniswap V3, 0.3% fee | 2.48 | 1.322 |
| Uniswap V2 | 0.0000072 | 0.00000007 |

One glance at the last column is enough.

## Rules we use now

1. Search every pool type before you choose one.
2. Rank by the money needed to move the price, capped by the real balance.
3. If the good pools disagree by more than a few percent, lower the confidence and say so.
4. If no pool holds real money, return no price. A missing number is safer than a wrong one.
5. Before a trade, simulate the sell as well as the buy. A price says nothing about whether you can get out.

## What the example does not do

- It checks WETH pairs only. Tokens paired with USDC, VIRTUAL or ZORA need the same treatment.
- It skips Aerodrome, PancakeSwap and Uniswap V4.
- The V3 formula assumes that liquidity stays constant over the 2% move. It is a ranking tool, not a quote. Use a quoter for the real trade.
- Pools can be manipulated within a block. Do not use a spot price for lending or liquidations.

## If you would rather call something

Our corrected endpoint does this across Uniswap V2, V3 and V4, Aerodrome and PancakeSwap, and returns the price, the pool, `usdToMovePrice2Pct`, the largest gap between pools and a confidence level:

```bash
curl "https://agichainai-notary.aslanklc04.workers.dev/base/price?trial=1&token=0x1bc0c42215582d5A085795f4baDbaC3ff36d1Bcb"
```

Three trial calls a day are free, shared across our small tools. After that it costs 0.001 USDC per call over x402, with no account. When we find no usable price, you are not charged. Given how this post began, please check it against your own reading first.

The code is on [GitHub](https://github.com/aslanklc04/agichainai-agent-tools).

How does your bot decide which pool to believe?
