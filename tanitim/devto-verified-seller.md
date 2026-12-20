---
title: "Verified Seller: a $1 x402 audit that actually buys from you"
tags: x402, ai, agents, web3
---

There are about 12,000 x402 sellers and about 42,000 buyers (x402scan, last 30 days). Supply is not the problem. Trust is: a buyer agent about to pay an unknown endpoint has no cheap way to know whether it will get anything back.

Probing the 402 is not enough. An endpoint can return perfect payment terms and still take the money and return a 500, an empty body or an error JSON. The only way to know is to buy.

So that is what **Verified Seller** does.

## What you get for 1 USDC

```bash
curl -X POST https://agichainai-notary.aslanklc04.workers.dev/verify-seller \
  -H 'content-type: application/json' \
  -d '{"url":"https://your-endpoint.example.com/route"}'
# → 402 with the terms; pay 1 USDC with any x402 client
```

1. **Payment terms:** a 402 with x402 terms, `exact` on Base in canonical USDC, a sane price, a payTo that is not on OFAC or scam lists.
2. **A real paid test purchase** (up to 0.05 USDC) with your own terms pinned: we pay exactly your quoted price to your quoted payTo, nothing else.
3. **Delivery:** HTTP 2xx, a non-empty body, not an error body.
4. **On-chain proof:** the settlement transaction hash, linked on Basescan.
5. **Customer history:** distinct and returning paying customers of your payTo on Base over 14 days (indexer wallets excluded).
6. **A signed 30-day certificate**, a public page and a live SVG badge. Anyone can verify the signature offline.

Tiers: `VERIFIED_PLUS` (delivered + 3 or more paying customers), `VERIFIED_DELIVERY` (delivered and settled), `VERIFIED` (terms correct, delivery not proven), `FAILED` (the failing step is named).

## Re-tested, not just re-rendered

About every 7 days while the certificate is valid we buy from you again. If delivery fails, the certificate drops immediately and the badge says so.

## Buyers see it where they decide

The certificate shows up inside the agent-check that buyer agents already call before paying, through our MCP server and the AgentKit, LangChain and Vercel AI SDK tools (`agi_seller_certificate`, free). Not just as a README image.

## Rules that keep it honest

- Criteria were written before any result and are public: `/verified/criteria` (`verified-seller/1`).
- The fee pays for the audit, not the result. Failed audits are charged too, with one free re-audit within 7 days after a fix.
- Every certificate says it is a paid audit.

## Try it free first

```bash
curl "https://agichainai-notary.aslanklc04.workers.dev/verify-seller/lite?url=https://your-endpoint"
```

No purchase and no certificate, 10 checks per day. Disclosure: I run this service.
