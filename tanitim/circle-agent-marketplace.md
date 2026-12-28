# Circle Agent Marketplace başvurusu (HAZIR, GÖNDERİLMEDİ)

Yer: https://developers.circle.com/agent-stack/agent-marketplace/get-listed (intake formu; elle inceleme, ödeme cüzdanına yaptırım taraması).
Şartlar: ödemesiz çağrıda 402 ✔, OpenAPI ✔ (/openapi.json), ödeme cüzdanı (formu kullanıcı doldurur; adres burada yazılmaz).

**Endpoint URL:** https://agichainai-notary.aslanklc04.workers.dev (OpenAPI: /openapi.json, catalog: https://agichainai.com/platform/catalog.json)

**Short description (EN):**
AGIChainAI: pay-per-call data and safety checks for agents, USDC on Base via x402, no account. Job postings search over ~200k live listings (0.005 USDC), a company's open roles (0.01), company profile by domain (0.02), web search (0.002), and pre-trade token/transaction checks (Token Check, Tx Check). Free trials on the MCP server (https://agichainai-notary.aslanklc04.workers.dev/mcp). Token Check: measured 151/151 catch on a holdout set, 2% false DANGER on clean tokens; Solana Token Check is beta and unmeasured. Paid checks never change their verdict because of payment.

Not: Circle Gateway (batch settlement) zorunlu değil; sayfa "onchain x402" kabulünü de anlatıyor. Gateway eklemek ayrı iş ve ayrı onay ister.
