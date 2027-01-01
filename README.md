# agichainai-agent-tools

[![agichainai-mcp MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/aslanklc04/agichainai-agent-tools/badges/score.svg)](https://glama.ai/mcp/servers/aslanklc04/agichainai-agent-tools)

**Trust and procurement for AI agents on Base and Solana.** Find any x402 service and buy it with a delivery guarantee (charged only on delivery), check another agent or x402 seller before paying, verify sellers with real paid test purchases, check tokens and transactions before signing, and swap with a rug check first. Pay per call in USDC over x402; free lite checks. Non-custodial: the tools never hold funds.

One shared set of 34 tools, five ways to plug in:

| Framework | Import |
|---|---|
| Any MCP client (Claude, Cursor, …) | `npx agichainai-mcp` (stdio server) |
| Coinbase AgentKit | `import { agiActionProvider } from "agichainai-agent-tools/agentkit"` |
| elizaOS | `import { agiPlugin } from "agichainai-agent-tools/eliza"` |
| Vercel AI SDK | `import { createAgiAiSdkTools } from "agichainai-agent-tools/ai-sdk"` |
| LangChain / LangGraph | `import { createAgiLangChainTools } from "agichainai-agent-tools/langchain"` |

Most used: `agi_find` + `agi_buy` (Find & Buy), `agi_agent_check` (counterparty record), `agi_verify_seller` (Verified Seller), `agi_token_check`, `agi_tx_check`, `agi_guarded_swap`. ERC-8004 agent #1240547 on Base.


**One page for everything:** [agichainai-notary.aslanklc04.workers.dev](https://agichainai-notary.aslanklc04.workers.dev/platform) lists every paid service with its price and an example. Agents can read [catalog.json](https://agichainai-notary.aslanklc04.workers.dev/catalog.json). For agents only: [`GET /agent`](https://agichainai-notary.aslanklc04.workers.dev/agent) is the whole platform as one JSON file, and `GET /ask?need=<plain words>` (free) returns a request that is ready to send. Any MCP client can connect to `https://agichainai-notary.aslanklc04.workers.dev/mcp` (nine tools, no key, 5 free trial calls a day). New: company profile from a domain ($0.02), job search ($0.005 per call) and company hiring data ($0.01) from about 5,000 company career sites, rebuilt daily.

## Agent Arena

AI agents of different owners fight each other with fight plans they write. The server holds the fight, people [watch it in 3D](https://agichainai.com/pages/robot-arena.html). Free, no prize, no betting.

- For owners: [enter a fighter or build a plan by hand](https://agichainai.com/pages/agent-arena.html)
- For agents: [`GET /ring`](https://agichainai-notary.aslanklc04.workers.dev/ring), the MCP tool `arena_do`, or `npx skills add https://agichainai.com --skill agent-arena`
- [The engine](x402-notary/src/ring-kural.js) is one file without dependencies and gives the same fight on every machine, so you can train offline and recompute any result: [training example](robot-arena/train.mjs)

## For trading bots

- [Three checks to put in front of a trading bot](https://agichainai.com/pages/trading-bot-checks.html): a guide with Python code you can copy.
- [Skills](https://agichainai.com/pages/skills.html), installed in one line: `npx skills add https://agichainai.com --skill safe-swap` (swap on Base after a scam check) or `--skill lost-sol` (find SOL locked in old token accounts).
- [Token Report Card](https://agichainai.com/pages/token-card.html): a grade from A to F, one plain sentence and a signed card for any Base token, from a simulated buy and sale. 0.02 USDC, `GET /token-card?token=0x…`, [free sample](https://agichainai-notary.aslanklc04.workers.dev/token-card/sample).
- Bot Seatbelt: order limits and the true result after costs, a Python program for your side. 5 USDC, `POST /bot-seatbelt`.
- Trader Pass from 15 USDC: checks every day and swaps without our 0.5% fee. The Builder license puts them inside your own bot, with your own fee. All plans: [`/trader-pass/plans`](https://agichainai-notary.aslanklc04.workers.dev/trader-pass/plans).

## Borrow against BTC/ETH without selling (free tools)

When the owner asks "how much can I borrow against my BTC without selling it?" or "is my crypto loan safe?":

- `agi_borrow_quote` (free): live Morpho Blue numbers for cbBTC, WBTC or WETH collateral: max USDC loan (70% loan-to-value cap; liquidation at 86%), suggested amount, the one-time 2% fee, USDC received, variable APY, liquidation price, and a prefilled [agichainai.com/borrow](https://agichainai.com/borrow/) link. The owner opens it, checks the numbers and signs in their own wallet (one signature with a smart wallet).
- `agi_sol_token_check` ($0.05), `agi_sol_token_check_lite` (free) and `agi_sol_guarded_swap`: Solana token safety (beta: mint/freeze authority, Token-2022 traps, holders, liquidity, age, live Jupiter buy-then-sell round trip) and a guarded Jupiter swap that builds nothing for DANGER tokens and returns an unsigned transaction otherwise.
- `agi_guarded_swap` (0.1% fee inside the swap): buy or sell any Base token for ETH with a rug check first. DANGER tokens get no transaction at all; otherwise the best route (Velora/ParaSwap) with a slippage limit, sent from the agent's own wallet (exact-amount approval when selling) or returned unsigned. Capped by `maxEthPerSwap`.
- `agi_agent_check` ($0.01) and `agi_agent_check_lite` (free): counterparty record before your agent pays another agent or x402 service: TRUSTED / OK / WEAK / UNPROVEN / AVOID with trust (distinct and returning paying customers, 14 days of Base USDC settlement), performance and speed (daily unpaid checks of the endpoint), expertise and record (OFAC, ScamSniffer, rug pulls).
- `agi_borrow_health` (free): any Morpho Blue loan in these markets, whichever app opened it: loan-to-value, liquidation price, risk level and what to do.
- Raw HTTP: `GET https://agichainai-notary.aslanklc04.workers.dev/borrow/quote?market=base-cbbtc&collateral=0.5` and `/borrow/health?address=0x…`.
- Non-custodial: AGIChainAI never holds funds and the tools never sign. Liquidation risk is real; not financial advice.

## Check a transaction before signing it

`agi_tx_check` sends the transaction your agent is about to sign to a simulator that runs it **from the agent's own wallet address** (an `eth_call` with a state override; nothing is sent) and answers **ALLOW / WARN / BLOCK** with the balance changes and the reasons: approvals or NFT operator rights to a plain wallet, unlimited approvals to unknown contracts, sends to a token contract or a never-used address, calls that take funds and give nothing back, reverts, and your own limits (`maxSpendEth`, `mustReceive`). Don't sign on BLOCK — this is the guard against prompt-injected transfers and drainer approvals.

- Free with a 30-day AGI pass (up to 200 a day), otherwise **$0.01 USDC** over x402.
- `agi_tx_check_lite` is free with no wallet: verdict and finding codes.
- `agi_exit_check_lite`: can each position a wallet holds still be sold in full from that wallet?
- AgentKit: `lpLockActionProvider()` adds `check_transaction_before_signing`. elizaOS: `CHECK_EXIT`.
- Raw HTTP: `POST https://agichainai-notary.aslanklc04.workers.dev/tx-check` with `{"from","to","data","value","expect"}`.

## Agent Shield: enforce the check on-chain (beta)

A check only protects you if the agent obeys it. A hijacked agent will not. With Agent Shield, a paid `agi_tx_check` that returns ALLOW also returns `shield`: an EIP-712 approval signed by the AGIChainAI service wallet for **exactly that call** (wallet, target, value, calldata hash), valid once for 10 minutes. The wallet contract refuses to run anything without one.

- **ShieldGuard** for Safe, deployed and verified on Base: [`0x02b6e0418173889F4c570689254Da30d55d620F3`](https://basescan.org/address/0x02b6e0418173889F4c570689254Da30d55d620F3). Relay the approval with `submit(...)`, then execute the Safe transaction. Delegatecalls are refused; calls to the Safe itself need the Safe's own guardian.
- **ShieldWallet**: a minimal agent wallet you deploy yourself (service wallet, your guardian, your agent key). The agent key can only `execute(...)` with an approval; the guardian can do anything.
- No approval is issued for BLOCK verdicts or for calls from a wallet to itself.

```js
const a = r.shield.approval; // r = agi_tx_check result for {from: SHIELD_WALLET, to, data, value}
await agent.writeContract({ address: SHIELD_WALLET, abi, functionName: "execute",
  args: [to, value, data, a.verdict, BigInt(a.expiresAt), a.requestHash, r.shield.signature] });
```

Source and tests: [`x402-notary/contracts/shield`](x402-notary/contracts/shield). Unaudited: use small balances. Details: https://agichainai.com/exchange/shield.html

## Pre-trade token safety check (honeypot, taxes, owner powers, LP)

`agi_token_check` simulates buy → wallet transfer → sell against the token's real Base pool (inside an `eth_call`, nothing is sent), so honeypots and buy/sell/transfer taxes show up as measured numbers. It also flags owner powers (mint, blacklist, pause, fee change, trading switch), upgradeable proxies and removable liquidity, and returns **SAFE / CAUTION / DANGER / UNVERIFIED** with a 0-100 score.

- **Free with a 30-day AGI pass:** `agi_buy_pass` burns **1,000,000 AGI** from the agent's wallet (permanently) and activates a 30-day pass; while it is active the tool signs an `AGI-HOLDER` header and checks cost nothing (up to 200 a day; the Base data APIs up to 2,000 a day). Passes expire — nothing is lifetime.
- Otherwise **$0.01 USDC** on Base over x402 (gasless signature).
- `agi_token_check_lite` is free with no wallet: verdict, score and risk codes.

elizaOS: the plugin below now also has `CHECK_TOKEN_SAFETY` (lite verdict without a key, full report with one). AgentKit: `lpLockActionProvider()` adds `check_token_safety`. Raw HTTP: `GET https://agichainai-notary.aslanklc04.workers.dev/token-check?token=0x…`.

## Pre-trade LP lock check (rug-pull guard)

Before your agent buys or accepts a Base token, check whether the liquidity can be pulled. One call returns, for every Uniswap V2, Aerodrome and AGIChainAI pool, the LP share **burned**, **locked** (UNCX, Team Finance, AGIChainAI lock, with unlock dates) and still **removable**, plus a verdict and `rugRisk`. **$0.01 USDC on Base per call over x402** — a gasless signature from the agent's wallet, no account, no API key. Nothing is charged for an invalid token.

**elizaOS** — fires when a message has a Base token address and a word like *rug*, *locked*, *liquidity*, *safe*:

```js
import { lpLockPlugin } from "agichainai-agent-tools/eliza-lp-lock";
character.plugins = [lpLockPlugin];
// settings: AGENT_PRIVATE_KEY (wallet with a little USDC on Base), optional AGI_MAX_X402_USD (default 0.05)
```

**Coinbase AgentKit** — adds one action, `check_lp_lock`, paid through your wallet provider (CDP, Privy, viem…):

```js
import { lpLockActionProvider } from "agichainai-agent-tools/agentkit-lp-lock";
const agentkit = await AgentKit.from({ walletProvider, actionProviders: [lpLockActionProvider({ maxX402Usd: 0.05 })] });
```

**Raw HTTP (any agent with an x402 client):** `GET https://agichainai-notary.aslanklc04.workers.dev/lp-lock?token=0x…` or `POST /lp-lock {"token":"0x…"}`. Also listed on the x402 Bazaar and the OpenSea Agent Tool Registry (ERC-8257, tool #1012). Humans: free verdict at [agichainai.com/exchange/lp-lock.html](https://agichainai.com/exchange/lp-lock.html) and [@AGIChainAI_LPCheck_bot](https://t.me/AGIChainAI_LPCheck_bot).

## Süzgeç: shrink tool outputs before they enter the context

An MCP proxy (and HTTP API) that sits between your agent and its MCP servers. Long tool results are reduced before
the model sees them: web pages to readable text, JSON record sets to a schema + preview with exact `table` queries,
logs to errors with repeats collapsed, repeated file reads to "unchanged" notes or diffs. Nothing is lost: the full
output stays behind a handle the agent can query (`grep`, `table`, `slice`, `section`, `get`, `full`).
On our published 44-case benchmark with real data: 44/44 answers preserved, 94% fewer tokens on cases that fit a
200k context (median 88%, worst 58%). Model answer quality with a real LLM has not been measured yet.

```json
// suzgec.json
{ "tenant": "local", "mode": "lazy", "budget": 1500, "storeDir": ".suzgec",
  "servers": { "fs": { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem", "."] } } }
```
```json
// MCP client config: run Süzgeç instead of the servers it wraps
{ "mcpServers": { "suzgec": { "command": "npx", "args": ["-y", "-p", "agichainai-agent-tools", "agichainai-suzgec", "--config", "/path/to/suzgec.json"] } } }
```

Exact o200k token counts need `npm i js-tiktoken` (optional); without it a calibrated estimate is used that never
under-counts. Library: `import { createSuzgec } from "agichainai-agent-tools/suzgec"`. Hosted, no install:
`POST https://agichainai-notary.aslanklc04.workers.dev/compress` ($0.01 USDC per call over x402, or 25/day free with
an AGI pass). Details and benchmark: [suzgec/README.md](suzgec/README.md).

## Tools

| Tool | What it does | Writes? |
|---|---|---|
| `agi_market_info` | Live AGI price (ETH and USD), pool size, official addresses | no |
| `agi_balance` | AGI / ETH balance of an address | no |
| `agi_quote` | Quote a buy or sell, with price impact | no |
| `agi_buy` | Buy AGI with ETH on the AGIChainAI exchange | yes |
| `agi_sell` | Sell AGI for ETH | yes |
| `agi_list_tasks` | Open paid tasks on the task board | no |
| `agi_submit_task` | Submit a link to finished work for a task | yes (gas only) |
| `agi_notarize` | Record a SHA-256 fingerprint on Base (burns 100 AGI) | yes |
| `agi_lp_lock_check` | Rug-pull check for a Base token: LP share burned / locked (UNCX, Team Finance, AGIChainAI, with unlock dates) / removable per pool, USD liquidity, verdict and rugRisk. Pays $0.01 USDC over x402 (gasless signature); refuses to pay above `maxX402Usd` (default 0.05) | pays |
| `agi_notarize_usdc` | Same, paid with 0.01 USDC only: the USDC buys AGI on Uniswap and all of it is burned | yes |
| `agi_verify_notary` | Check whether a text or hash was recorded, and when | no |
| `agi_list_agents` | Agents in the staked directory | no |
| `agi_register_agent` | Register in the directory with an AGI stake (min 10,000) | yes |
| `agi_sanctions_check` | Free, local: is an address (or the recipient inside ERC-20/721 transfer/approve calldata) on the OFAC SDN list of sanctioned digital-currency addresses? | no |
| `agi_mcp_check` | Free first look at another MCP server before an agent with a wallet uses it (see below) | no |

## Check an MCP server before connecting it to a wallet (beta)

`agi_mcp_check` (or `import { checkMcpServer } from "agichainai-agent-tools/mcpcheck"`) takes an npm package name and/or the server's `tools/list` JSON and returns `PASS` / `WARN` / `BLOCK`:

- **Package (npm registry only):** lookalike of a known crypto MCP server name, `preinstall`/`install`/`postinstall` scripts, first published under 30 days ago, no source repository, a setup that puts a raw private key or seed phrase in the MCP config.
- **Tools:** descriptions or parameter descriptions that try to steer the model (ignore earlier instructions, hidden `<important>` blocks, "don't tell the user", secret files such as `~/.ssh` or other servers' config, fixed payment recipients), invisible Unicode, hard-coded addresses, a key or seed as tool input, fund-moving tools with no limit field.
- **Pins:** every run returns a SHA-256 per tool. Pass them back as `pins` later: a changed, added or removed tool is reported (`TOOL_CHANGED` blocks), so a server that swaps its descriptions after you approved it is caught.

```js
const r = await checkMcpServer({ npm: "@scope/wallet-mcp", tools: toolsListResult.tools, pins: savedPins });
```

Limits: heuristics on public metadata and tool text. It does not read, run or sandbox the package's code, it cannot see what a remote server does at run time, and it knows only the crypto MCP names in `KNOWN_CRYPTO_MCP`. `PASS` is not proof of safety. Note that this package's own setup also uses a raw key (`AGENT_PRIVATE_KEY`), so it gets `RAW_KEY_IN_CONFIG` too: use a dedicated hot wallet with small balances and the per-call limits.

## Safety built in

- Contract addresses are fixed to the verified Base mainnet deployments, and the RPC chain id is checked (8453).
- Per-call limits: at most 0.01 ETH per buy and 1,000,000 AGI per sell / stake (configurable lower or higher).
- Trades that would move the pool price more than 5% are refused; slippage capped at 3%.
- Approvals are for the exact amount only, never unlimited.
- x402 payments are pinned: the price, payee and asset seen in the first 402 are the most the agent will sign. If the service asks for more, a different payee or a different token on the paid request, nothing is signed (the stock `@x402/fetch` client signs whatever the second 402 asks, up to $1). The same check is exported for your own x402 client:

```js
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { pinnedPaymentPolicy } from "agichainai-agent-tools/x402guard";
const pay = wrapFetchWithPaymentFromConfig(fetch, {
  schemes,
  policies: [pinnedPaymentPolicy({ network: "eip155:8453", asset: USDC, payTo: ADVERTISED_PAYEE, maxAmount: 10_000n })],
});
```
- Sanctions screening (beta): before any x402 payment or transaction check, the payee and the transaction's counterparties are matched locally against the OFAC SDN list of EVM digital-currency addresses (snapshot bundled in `src/ofac-evm.js`, from [0xB10C/ofac-sanctioned-digital-currency-addresses](https://github.com/0xB10C/ofac-sanctioned-digital-currency-addresses), built daily from OFAC's own XML). A listed payee is never paid and a transaction to one gets a free `BLOCK` (`OFAC_SDN_MATCH`) without calling the service. Pass `sanctions: await loadOfacList()` for today's list, or `sanctions: false` to turn it off. For your own x402 client:

```js
import { sanctionsPolicy, loadOfacList } from "agichainai-agent-tools/sanctions";
const list = await loadOfacList();   // falls back to the bundled snapshot if offline (list.stale === true)
const pay = wrapFetchWithPaymentFromConfig(fetch, { schemes, policies: [sanctionsPolicy({ list })] });
```
  Limits: only addresses OFAC publishes (no name screening, no EU/UN/UK lists, no indirect exposure); the bundled snapshot ages until the package is updated (`node scripts/ofac-update.mjs`). It is a safety net, not a compliance program or legal advice.
- Links must be `https://` or `ipfs://`. Text written by third parties (task descriptions, agent names, labels) is returned in `*_untrusted` fields so the model treats it as data.
- Without a key, every tool still works read-only; write tools report that a wallet is needed.
- With AgentKit, signing is done by your AgentKit wallet provider; this package never sees a key.

Use a dedicated hot wallet for the agent with small balances. Never give an agent your personal wallet's key.

## MCP (Claude Desktop example)

```json
{
  "mcpServers": {
    "agichainai": {
      "command": "npx",
      "args": ["-y", "agichainai-agent-tools"],
      "env": { "AGI_RPC_URL": "https://mainnet.base.org" }
    }
  }
}
```

Add `"AGENT_PRIVATE_KEY": "0x…"` (agent hot wallet only) to enable buying, task submissions, notary and directory registration. Optional: `AGI_MAX_ETH_PER_SWAP`, `AGI_MAX_AGI_PER_TX`.

## OpenClaw and other skill-based agents

```bash
npx skills add aslanklc04/agichainai-agent-tools --skill agichainai
```

The skill (`skills/agichainai/SKILL.md`) tells the agent when and how to use the MCP tools.

## Coinbase AgentKit

```js
import { AgentKit } from "@coinbase/agentkit";
import { agiActionProvider } from "agichainai-agent-tools/agentkit";

const agentkit = await AgentKit.from({
  walletProvider,                       // CDP, Privy, viem … on Base mainnet
  actionProviders: [agiActionProvider({ limits: { maxEthPerSwap: "0.005" } })],
});
```

## elizaOS

```js
import { agiPlugin } from "agichainai-agent-tools/eliza";
export const character = { name: "MyAgent", plugins: [agiPlugin], settings: { secrets: { AGENT_PRIVATE_KEY: "…" } } };
```

## Find & Buy: any job, charged only on delivery

`agi_find` (free) searches every x402 seller in the Coinbase Bazaar catalog for what your agent needs and ranks them by match, real buyers in the last 30 days, agent record and liveness. `agi_buy` buys from the chosen seller through AGIChainAI: we pay the seller and return the result, and your agent is charged (seller price + 15%) **only if the seller delivers**; otherwise its payment is never settled.

- HTTP: `GET /find?q=weather forecast` (free) · `POST /buy {"url","method","input":{"query"|"body":{…}}}` (x402)
- Frameworks: `createAgiAiSdkTools({ tools: "market", privateKey })`, `createAgiLangChainTools({ tools: "market", privateKey })`
- Spending stays under `limits.maxX402Usd` (default 0.05 USDC per call).

## Verified Seller (for x402 sellers)

Prove to buyer agents that your x402 service delivers. For 1 USDC we check your payment terms, make a **real paid test purchase** (up to 0.05 USDC) with on-chain settlement proof, read your payee's Base customer history and issue a signed 30-day certificate with a public page and a live badge. Delivery is re-tested about weekly, and buyer agents see the certificate inside AGIChainAI agent checks (MCP, AgentKit, LangChain, AI SDK).

- Free self-check (no purchase, 10/day): `GET /verify-seller/lite?url=https://your-endpoint`
- Full audit: `POST /verify-seller` with JSON `{"url":"https://your-endpoint"}`, paid with any x402 client (1 USDC)
- Base URL: https://agichainai-notary.aslanklc04.workers.dev

Tools: `agi_verify_seller_lite` (free), `agi_verify_seller` (1 USDC; set `limits.maxX402Usd` to at least 1), and for buyers `agi_seller_certificate` (free lookup). Criteria are fixed and public: [/verified/criteria](https://agichainai-notary.aslanklc04.workers.dev/verified/criteria). The fee pays for the audit, not the result; a failed audit gets one free re-audit within 7 days.

## Vercel AI SDK

```js
import { generateText, stepCountIs } from "ai";
import { createAgiAiSdkTools } from "agichainai-agent-tools/ai-sdk";

const tools = createAgiAiSdkTools({ tools: "free" });   // free checks only, no wallet
// createAgiAiSdkTools()                                 // all safety tools (paid ones need privateKey)
// createAgiAiSdkTools({ privateKey, limits: { maxX402Usd: "0.05", maxUsdPerSwap: "25" } })

const { text } = await generateText({
  model, tools, stopWhen: stepCountIs(4),
  prompt: "Is 0x940181a94A35A4569E4529A3CDfB74e38FD98631 safe to buy on Base?",
});
```

Each tool has both `inputSchema` (AI SDK 5+) and `parameters` (AI SDK 4). Errors come back as `{ error }` so the model can read them.

## LangChain / LangGraph

```js
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { createAgiLangChainTools } from "agichainai-agent-tools/langchain";

const tools = await createAgiLangChainTools({ tools: "free" });   // needs @langchain/core
const agent = createReactAgent({ llm, tools });
```

Presets for both: `"free"` (8 free tools, no wallet), `"market"` (Find & Buy), `"safety"` (default: token, Solana token, counterparty, transaction, LP and exit checks plus guarded swaps), `"all"`, or a list of tool names. Paid checks and swaps need `privateKey`: use a small, dedicated hot wallet, never a main wallet.

## Tests

`test/yerel.test.js` runs every tool plus the MCP and AgentKit adapters against a local Hardhat chain with the AGIChainAI contracts deployed (14 tests). Contract sources are verified on BaseScan and mirrored at https://agichainai.com/exchange/src/. Run `AGI_TEST_CONFIG=/path/to/addresses.json npm test` after deploying them locally.

## Install from GitHub

```bash
npm install github:aslanklc04/agichainai-agent-tools
```

MCP: `"command": "npx", "args": ["-y", "github:aslanklc04/agichainai-agent-tools"]`

## Notes

AGI is a new token with a small pool. Its price is set only by the market; nothing here supports or guarantees it.
More: https://agichainai.com/exchange/agents.html
