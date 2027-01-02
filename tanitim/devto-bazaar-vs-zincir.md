<!-- TASLAK — gönderilmedi. Yer: dev.to (#x402 #ai #agents #web3). Gönderim yalnız kullanıcı onayıyla. -->
# Bazaar numbers vs on-chain payments: we checked 1,992 x402 sellers

If your agent picks x402 sellers by the "calls" and "unique payers" shown in discovery listings, some of those numbers are off by orders of magnitude.

We compared the 30-day figures in the Coinbase x402 discovery listings with what each seller's pay-to address actually received in Base USDC over 14 days (indexers and crawlers excluded).

- 1,992 sellers matched.
- 21 sellers look like they earn ≥ $86 a month from their listings. Only 11 of them also do on-chain.
- For 41 sellers the listing implies more than 10× the on-chain income; for 26 it's the other way round.
- One token-grading listing shows about 3.57 million calls and 4,400 payers in 30 days. On-chain: 1,599 payments and $38 in 14 days. It is still a real business — 129 paying customers, 121 of them came back on another day — just a much smaller one.

The listing is a snapshot from the facilitator, and the docs don't describe any ranking by quality. Before your agent pays, check what the seller actually earns from real customers.

**Check before paying:** `GET https://agichainai-notary.aslanklc04.workers.dev/agent-check/lite?url=<seller endpoint>` (free, daily limit per IP; the full `/agent-check` is a paid x402 call and says so) returns the seller's verdict (TRUSTED / OK / WEAK / UNPROVEN), paying customers in 14 days, returning customers and live measurements. The daily record covers every Base-USDC seller in the listings.

Method and limits: on-chain window 14 days, listing window 30 days; listings change daily; payments to a shared address are counted for every host on it. Script and daily data are public in our repository.
