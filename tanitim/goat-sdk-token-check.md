# GOAT SDK — Token Check eklentisi önerisi (HAZIR, GÖNDERİLMEDİ; kullanıcı onayı gerekir)

Neden burası: GOAT, ajan geliştiricilerinin cüzdan + DeFi araçları için kullandığı açık kaynak SDK; kendi beyanıyla 200'den fazla entegrasyon, 0x / Uniswap / Jupiter takas eklentileri var, EVM (Base dahil) ve Solana cüzdanları destekleniyor. Takas yapan bir ajanın takastan önce token denetimi çağırması doğal yer. README'de "How to create a plugin" rehberi var; dış katkı kabul edip etmedikleri açıkça yazmıyor, bu yüzden önce issue ile soruyoruz.
Kaynak: https://github.com/goat-sdk/goat

## Issue başlığı
Plugin proposal: pre-swap token check (Base + Solana), free verdict first

## Issue metni
Hi GOAT team — I run AGIChainAI, a small pre-trade check service for agents. Would you accept a community plugin `@goat-sdk/plugin-agichainai`?

What it would add (2 tools):
- `check_token` — before a swap, returns SAFE / CAUTION / DANGER / UNVERIFIED for a token on Base or Solana: simulated buy/sell, sell tax, LP pull risk, owner powers, Token-2022 traps. A free `lite` verdict needs no key and no payment; the full report costs $0.01 (Base) / $0.05 (Solana) over x402, paid by the agent's own wallet only if the developer turns it on.
- `check_transaction` — a free pre-sign check of an unsigned transaction.

Honest numbers: on a held-out set of known scams it flagged 151/151; on clean tokens it gives a wrong DANGER about 2% of the time. The Solana check is beta and its accuracy is not measured yet. It never signs anything for the user.

It would fit next to the 0x / Uniswap / Jupiter plugins as an optional guard. I can write the plugin (TypeScript, tests, docs) following your plugin guide if you are open to it. Docs: https://agichainai-notary.aslanklc04.workers.dev/llms.txt · OpenAPI: https://agichainai-notary.aslanklc04.workers.dev/openapi.json

(Written with the help of an AI assistant.)
