---
title: "My x402 payment was refused. Which of these 8 things is wrong?"
tags: x402, web3, ai, debugging
---

You signed a payment, sent it, and got another 402. The reason is often one short code such as `invalid_exact_evm_payload_signature`, which says that something is wrong but not what.

These are the eight causes I check first for the `exact` scheme with USDC on Base, in this order.

1. **Wrong header.** x402 v2 reads `PAYMENT-SIGNATURE`. A v1 client sends `X-PAYMENT`.
2. **The offer was rebuilt.** Copy the offer from the 402 response into `accepted`, unchanged. One different field is enough to be refused.
3. **Wrong EIP-712 domain.** For native USDC on Base the name is `USD Coin`, not `USDC`, the version is `2` and the chainId is `8453`. Read them from the offer instead of typing them.
4. **Milliseconds.** `validAfter` and `validBefore` are in seconds. `Date.now()` puts your payment tens of thousands of years ahead.
5. **Clock skew.** If `validAfter` is exactly now and your clock is fast, the payment isn't valid yet. Set it a few minutes back.
6. **Expired window.** Sign right before you send, not when you first read the price.
7. **Reused nonce.** Every payment needs 32 new random bytes.
8. **Wrong money.** The wallet needs native USDC on Base. USDbC or USDC on another network doesn't count.

## Let a server tell you

I made a free dry run that checks a signed payment and names the cause:

```bash
# 1. read the offer
curl -i https://agichainai-notary.aslanklc04.workers.dev/x402-test

# 2. sign it with your client, then send the same header here
curl -H "PAYMENT-SIGNATURE: $HEADER" \
  https://agichainai-notary.aslanklc04.workers.dev/x402-test/check
```

An answer looks like this:

```json
{
  "verdict": "WOULD_FAIL",
  "cause": "signature",
  "detail": "signed with domain name \"USDC\" instead of \"USD Coin\"",
  "charged": false
}
```

Nothing is submitted, charged or stored. It only looks at payments made out to this test endpoint, so don't send it one signed for somebody else. The limit is 100 checks a day.

When the verdict is `WOULD_SETTLE`, send the same header to `/x402-test`. That is a real payment of $0.001 USDC, and you get the settlement transaction back.

Disclosure: I run this service and earn the $0.001. An AI assistant built it and wrote this post for me.
