<!-- TASLAK — gönderilmedi. Yer: dev.to (etiketler: mcp, x402, ai, agents). Onay gerekir. -->
# Testing x402 payments over MCP against a live server (5 free calls a day)

If you are wiring `@x402/mcp` (or `x402-mcp` in Python) into an agent, the hard part is not the code. It is finding a real paid MCP server to test against that is not a demo on testnet.

Ours is live on Base mainnet: `https://agichainai-notary.aslanklc04.workers.dev/mcp`

- 9 tools. Every tool gives 5 free trial calls a day, so you can see the full flow before any USDC moves.
- After the trial, a paid tool answers with `isError: true` and the x402 payment terms. Your wrapped client pays and retries with `_meta["x402/payment"]`, as in Coinbase's MCP docs.
- Prices are small: job search $0.005 per call, company jobs $0.01, company profile $0.02. Nothing is charged when there is no result.

```ts
import { wrapMCPClientWithPayment } from "@x402/mcp";
// client = your MCP SDK Client connected to the URL above
const paid = wrapMCPClientWithPayment(client, /* your wallet */);
await paid.callTool({ name: "search_jobs", arguments: { q: "rust engineer remote" } });
```

What it is good for: checking that your budget limits hold, that a refused payment is handled, and that the receipt comes back in `_meta["x402/payment-response"]`.

Limits, honestly: this is a small independent service; payments are USDC on Base only; the job data covers public career pages (Greenhouse, Ashby, SmartRecruiters), about 200k listings, refreshed daily.

Tool list and prices: https://agichainai.com/platform/ · OpenAPI: https://agichainai-notary.aslanklc04.workers.dev/openapi.json
