# Vercel AI SDK Tools Registry — AGIChainAI girişi (HAZIR, GÖNDERİLMEDİ; kullanıcı onayı gerekir)

Neden burası: ai-sdk.dev/tools-registry, AI SDK ile ajan yazan geliştiricilerin araç seçtiği resmi liste (31 araç, 31 Ara 2026). x402 ile çağrı başı ödenen araçlar zaten kabul edilmiş: ClawFetch, agentsvc, Fatstack ("x402-payments" etiketi). Bizim `agichainai-agent-tools/ai-sdk` dışa aktarımımız hazır (createAgiAiSdkTools; ücretsiz ön kontroller cüzdansız çalışır). Listede kripto işlem güvenliği aracı yok.
Gönderim yolu: sayfadaki "Submit your tool" → github.com/vercel/ai, dosya content/tools-registry/registry.ts (PR). Alan biçimi o dosyadan alınmalı (bu oturum vercel/ai deposunu okuyamadı); aşağıdaki alanlar ona uyarlanacak.

## PR başlığı
docs(tools-registry): add AGIChainAI pre-trade safety checks (Base + Solana)

## Giriş
- name: AGIChainAI
- slug: agichainai
- packageName: agichainai-agent-tools
- tags: crypto, security, x402-payments, onchain
- apiKey: none (free checks need no key or wallet; paid checks pay per call over x402 in USDC on Base)
- description: Pre-trade safety checks for agents that trade or pay on Base and Solana. Free checks with no wallet: token check (simulated buy/sell, sell tax, owner powers), transaction pre-sign check, exit/liquidity check, counterparty agent check, sanctions list. Deeper paid checks cost $0.01–0.05 per call over x402. Read-only by default; nothing is signed unless you pass a dedicated hot-wallet key, with per-call and per-day spend caps.
- install: npm install agichainai-agent-tools
- code:
```ts
import { generateText } from "ai";
import { createAgiAiSdkTools } from "agichainai-agent-tools/ai-sdk";

const { text } = await generateText({
  model,
  tools: createAgiAiSdkTools({ tools: "free" }), // no wallet, never signs or pays
  prompt: "Is token 0x… on Base safe to buy? Check before answering.",
});
```
- docs: https://agichainai-notary.aslanklc04.workers.dev/llms.txt
- website: https://agichainai.com/platform/

## PR açıklaması
Adds AGIChainAI to the tools registry. The package exposes an AI SDK `tools` object (works with AI SDK 4 and 5). The free preset needs no API key or wallet. Paid checks are per call over x402; the price is in the 402 terms and the tool enforces a spend cap. Token Check, measured on a held-out set: caught 151/151 known scam tokens, 2% false DANGER on clean tokens; the Solana check is beta and its accuracy is not measured yet. I maintain the package (AGIChainAI). Text prepared with an AI assistant.

## Göndermeden önce
1. registry.ts'deki alan adlarını ve sıralamayı kontrol et; codeExample biçimini kopyala.
2. `npm view agichainai-agent-tools version` ile yayımlı sürümün `./ai-sdk` dışa aktarımını içerdiğini doğrula.
3. Ölçüm rakamları (151/151, %2) değiştiyse güncelle.
