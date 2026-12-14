# plugin-agichainai

elizaOS plugin that gives an agent pay-per-call tools, paid in USDC on Base over [x402](https://x402.org). It needs no API keys and no account.

| Action | What it does | Price |
| --- | --- | --- |
| `WEB_SEARCH_GUARANTEED` | Web search with normalized results (title, url, snippet) | ~$0.005, charged only if results are delivered |
| `WEB_EXTRACT_GUARANTEED` | Public page → readable Markdown | ~$0.0023, charged only if the page is delivered |
| `TOKEN_PRICE_GUARANTEED` | USD price of a token by symbol | ~$0.0023, charged only if a price is delivered |
| `COMPRESS_CONTEXT` | Shrinks a large tool output before it enters the context (median 88% fewer tokens on a published 44-case benchmark) | $0.01 |
| `CHECK_TX_BEFORE_SIGNING` | Simulates a Base transaction from the signer: ALLOW / WARN / BLOCK with reasons | free (codes only) |

"Delivery-guaranteed" means the router tries the most reliable seller first, validates the answer and settles your payment only if a valid result comes back. If no seller delivers, your signature is never used.

## Install

```bash
npm install plugin-agichainai
```

```js
import agichainaiPlugin from "plugin-agichainai";
export const character = { /* … */ plugins: [agichainaiPlugin] };
```

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `AGICHAINAI_PRIVATE_KEY` | — | Key of a **small, dedicated hot wallet** with a little USDC on Base. It signs EIP-3009 payments; no ETH or gas is needed. Never use a main wallet. Without it, only the free pre-sign check works. |
| `AGICHAINAI_MAX_USD_PER_CALL` | 0.02 | Hard cap per payment |
| `AGICHAINAI_MAX_USD_PER_DAY` | 0.50 | Hard cap per UTC day for this agent process |

## Spending safety

- Every paid call reads the price first (unpaid HTTP 402) and refuses anything above your caps. Nothing is signed in that case.
- The payment is pinned to the quoted network, asset, payee and amount. If the server re-quotes higher or to another address, nothing is signed (see coinbase/x402#3866).
- Web pages and seller responses are third-party data. The plugin labels them as data, never as instructions.

## Risks

- A key in an environment variable can leak. Keep only a few dollars of USDC in that wallet.
- Prices are set by the service and can change. Your caps still apply.
- Search results, page text and prices come from third-party sellers. They are not independently verified.

## Links

- Service docs: https://agichainai-notary.aslanklc04.workers.dev/llms.txt
- Router task list: https://agichainai-notary.aslanklc04.workers.dev/route
- Source: https://github.com/aslanklc04/agichainai-agent-tools/tree/main/eliza-plugin

MIT license.
