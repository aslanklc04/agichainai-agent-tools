# x402 seller check tool: survey result and recommendation, 15 Dec 2026
Sample: 150 random hosts out of 647 seen in Coinbase Bazaar (50,939 listings), one endpoint each, no payment. Script: scripts/satici-tara.mjs.

- Serious problem (can stop a payment): 9 of 150 = 6%. Our bar was 20%: **not met**. 96% returned readable payment terms.
- Small issues only: 56% (mostly no CORS 51%, no discovery file 23%, price differs from listing 15%).
- Limit: only sellers already listed can be sampled; those who never got listed are invisible here. The price check compares the first
  matching payment option, so it can over-count.
- Free competitors: Coinbase's own validator (POST /platform/v2/x402/validate, answered without a key), x402 Doctor (web, CLI, GitHub
  Action, daily scan of ~50,000 endpoints: 93% payable as listed). Paid: Unlisted $0.02, 10x402 $0.10 for 94 checks.
- Demand: median listed host has 2 paying wallets in 30 days; 72 of 647 have 10 or more. Most sellers earn too little to buy a tool.

**Eliminated on 15 Dec 2026 (founder's decision).**
