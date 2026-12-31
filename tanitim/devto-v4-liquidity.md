---
title: "We followed 81 plain new Uniswap V4 pools on Base. 71 lost their opening liquidity."
tags: web3, ai, javascript, security
published: https://dev.to/aslanklc04/we-followed-81-plain-new-uniswap-v4-pools-on-base-71-lost-their-opening-liquidity-33cb (31 Aralık 2026; YAYINLANDI, tekrar yayınlama)
---

*Disclosure: I run AGIChainAI, the paid service named at the end. This post was written with the help of AI. The numbers come from our own on-chain readings, the script is public, and the example code works without our service. Nothing here is advice to buy or sell.*

If your agent buys new tokens on Base, one question matters more than the chart: can somebody take the liquidity out after you buy?

On Uniswap V2 you could look at who holds the LP tokens. Most new pools on Base are now Uniswap V4, where there is no LP token to look at. So we measured what happens instead.

## What we measured

We read every pool opened on Uniswap V4 on Base over 27 days, up to 31 December 2026: 44,781 pools with 523 different hooks.

A hook is a contract attached to a pool, and it is part of the pool's identity. A launchpad normally uses the same hook for all its pools, so the hook tells you who made the rules.

For the most common hooks we took up to 81 pools each, at least five days old. We added up the liquidity put in during the first 30 minutes and checked if at least 80% of it was taken out later.

## What we found

| Pool type | Pools followed | Opening liquidity withdrawn |
|---|---|---|
| 8 hooks, mostly launchpads | 36 to 81 each | 0 |
| No hook (a plain pool) | 81 | 71 |
| Hook `0x72a6…e8cc` | 81 | 81 |
| Hook `0x26c5…a8cc` | 64 | 64 |
| Hook `0xc5ce…4088` | 80 | 22 |
| Hook `0x0c6a…68cc` | 80 | 11 |

In the plain pools that lost their liquidity, half had lost it within about 25 minutes.

One hook alone, `0x0469…50c0`, made 83% of all the pools. In the 80 we followed, nobody took the opening liquidity out.

## Check a token yourself

This prints the hook of every V4 pool opened with a token in the last five hours or so. It needs only `npm i viem`:

```js
import { createPublicClient, http, parseAbiItem } from "viem";
import { base } from "viem/chains";

const client = createPublicClient({ chain: base, transport: http("https://base-rpc.publicnode.com") });
const token = process.argv[2];

const event = parseAbiItem(
  "event Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, uint24 fee, int24 tickSpacing, address hooks, uint160 sqrtPriceX96, int24 tick)"
);
const latest = await client.getBlockNumber();
const range = {
  address: "0x498581ff718922c3f8e6a244956af099b2652b2b", // Uniswap V4 PoolManager on Base
  event,
  fromBlock: latest - 9000n, // about 5 hours
  toBlock: latest,
};
const pools = [
  ...(await client.getLogs({ ...range, args: { currency0: token } })),
  ...(await client.getLogs({ ...range, args: { currency1: token } })),
];
for (const { args } of pools) {
  const plain = /^0x0+$/.test(args.hooks);
  console.log(args.id, plain ? "PLAIN POOL: the provider can withdraw" : "hook " + args.hooks);
}
if (!pools.length) console.log("no V4 pool opened in this window");
```

Save it as `check.mjs` and run `node check.mjs 0xYourToken`. For an older token, move the block window back to the time it was created.

## What this does not prove

- A withdrawal is not proof of a scam. People also close test pools or move their money to another pool.
- Zero withdrawals in 80 pools is a record, not a guarantee. We did not audit those contracts.
- Safe liquidity does not make a token safe. It can still fall to zero because everybody sells, or have a tax or a blocked sell.
- 81 plain pools is a small sample. The true share could reasonably be anywhere from about 79% to 93%.
- One common hook is missing from the table: it adds and removes its liquidity all the time by design, so this method says nothing about it.

## A rule you can put in a bot

1. Find the hook before you buy.
2. No hook and the pool is new: assume that the liquidity can leave within minutes.
3. A hook you have never seen: treat it as unknown, not as safe.
4. A hook with a clean record: go on to the next check, which is simulating a sell.

## If you would rather call something

Our endpoint does this lookup, and also reads V2 lockers, Uniswap V3 and Aerodrome. It answers `locked` with YES, MOSTLY, PARTLY, NO or HELD_BY_CONTRACT, and says why:

```bash
curl "https://agichainai-notary.aslanklc04.workers.dev/lp-lock?trial=1&token=0xYourToken"
```

Three trial calls a day are free, shared across our small tools. After that it costs 0.01 USDC per call over x402, with no account. When we cannot tell, you are not charged.

The measuring script is on [GitHub](https://github.com/aslanklc04/agichainai-agent-tools/blob/main/arastirma/v4-hook-olcum.mjs), so you can run it again and tell me where I am wrong.

What does your bot check before it buys a token that is ten minutes old?
