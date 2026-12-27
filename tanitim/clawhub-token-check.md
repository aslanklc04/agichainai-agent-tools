# Taslak: ClawHub becerisi "base-token-check" (GÖNDERİLMEDİ — kullanıcı onayı bekliyor)

Nereye: clawhub.ai (OpenClaw ajanlarının beceri deposu). Aynı işi yapan 402.com.tr becerisi 23 Aralık'ta oraya kondu; ajan geliştiricileri beceriyi oradan kuruyor.
Neden bu: Token Check bizim en çok ölçülmüş ürünümüz; günde ~490 ödeme duvarı görüyor ama ödeme yok. Beceri, ücretsiz sürümü önce denetip paralıyı yalnız gerektiğinde çağırıyor.
Gerekenler: ClawHub hesabı (kullanıcı), yayın onayı. Özel anahtar istemez; ödemeyi ajanın kendi x402 cüzdanı yapar.

---

```markdown
---
name: base-token-check
description: Check a Base ERC-20 token before buying it - honeypot and sell-tax simulation, owner powers, LP lock. Free verdict first; full report is $0.01 over x402 (USDC on Base). Use before any swap into an unfamiliar token.
---

# Base token check (AGIChainAI)

Before your agent buys a token on Base, ask whether it can be sold again.

1. Free: `GET https://agichainai-notary.aslanklc04.workers.dev/token-check/lite?token=<0x…>`
   Returns a verdict and risk codes. Limited free calls per day.
2. If the verdict is not clean, or the trade is large: `GET /token-check?token=<0x…>`
   $0.01 per call, paid with x402 (USDC on Base). Invalid input is not charged.
   Returns a buy/sell simulation, taxes, owner powers and liquidity lock.

Measured accuracy (our own test, published): on a held-out set of tokens later shown to be traps it flagged 151 of 151; on clean tokens it wrongly said DANGER 2% of the time. It is a check, not a guarantee, and not investment advice. Solana support is beta and its accuracy is not measured yet.

This skill never signs or sends a transaction for you and needs no private key.
```

---

Kısa duyuru (ClawHub açıklama alanı, 1 cümle): "Free Base token verdict, then a $0.01 full honeypot/tax/owner check over x402 — measured 151/151 on a held-out trap set, 2% false DANGER on clean tokens."
