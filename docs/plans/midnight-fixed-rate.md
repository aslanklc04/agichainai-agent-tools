# Fixed-rate borrowing on /borrow via Morpho Midnight (plan, 15 Dec 2026)

## Why
Coinbase added fixed-rate BTC loans through Morpho Midnight on 22 Sep 2026. Our /borrow page offers only
variable-rate Morpho Blue. Fixed rate is the main feature our page lacks for borrowers who want a known cost.

## Liquidity found (Midnight public API, Base, 14 Dec 2026, lend-side bids for USDC)
| Collateral | Maturity | Bid liquidity | Implied borrow APR |
|---|---|---|---|
| cbBTC (+USDC) | 2027-01-29 | ~2.70M USDC | ~5.9% |
| cbBTC (+USDC) | 2027-03-26 | ~2.60M USDC | ~6.4% |
| cbBTC (+USDC) | 2027-02-26 | ~0.20M USDC | ~6.3% |
| WETH (+USDC) | 2026-12-25 / 2027-01-29 / 2027-03-26 | ~2.58M each | ~5.9–6.4% |
Variable Morpho Blue cbBTC/USDC on Base was ~4–5% at the same time. Maturities seen: 2026-12-25, 2027-01-29,
2027-02-26, 2027-03-26, 2027-06-25. 303 markets on Base in total; most have no real liquidity.

## Contracts and API (Base)
- Midnight: 0xAdedD8ab6dE832766Fedf0FaC4992E5C4D3EA18A
- MidnightBundlesV2: 0x0bF30B530f816a619C3F28a3b9f44C441122555D
- Books: GET https://api.morpho.org/v0/midnight/books?chain_ids=8453&loan_tokens=<USDC> (response {cursor, data}; follow cursor)
- Quote: GET https://api.morpho.org/v0/midnight/books/{market_id}/bids/quote?assets=<6dp>&slippage=0.5&limit=10000
- Borrow APR = (1/price − 1) × 365×86400 / (maturity − now)

## Transaction (borrower signs everything in their own wallet; non-custodial)
1. cbBTC approve(MidnightBundlesV2, amount)
2. Midnight.setIsAuthorized(MidnightBundlesV2, true)
3. MidnightBundlesV2 supply collateral + sell units, via @morpho-org/morpho-sdk 10.11
   `midnight.supplyCollateralTakeBorrow({ market, target: { type: "assets", assets, maxUnits }, receiver,
   collateralSupplies, takeableOffers, deadline, referralFeePct: 2e16, referralFeeRecipient: founder })`.
   The SDK caps referralFeePct at 10% and adds it on top of target.assets.
4. Repay at maturity (or early exit) — see Morpho tutorials "Exit borrow at maturity" / "Exit a borrow early".
   Debt left after maturity is liquidatable: the page must show the due date prominently and alert before it.

## Required before launch
- Fork test on Base (anvil fork, impersonated cbBTC holder): borrow 100 USDC at a fixed rate, check the founder
  receives exactly the 2% fee, the borrower receives the rest, the position health and maturity are correct;
  then repay early and at maturity; then a stale-quote and a price-moved case must revert, not overpay.
- UI: fixed vs variable choice, due date, total repay amount, the same 70% LTV cap, risk text: "debt must be repaid by
  <date>; unpaid debt after maturity can be liquidated".
- Alerts: extend /borrow/alerts with a maturity reminder (7 days, 1 day before).
- Lawyer note: same product type as the approved variable-rate page; only the rate type and due date differ.

## Progress, 15 Dec 2026 (branch rd/2026-12-15b)
Step (a) is done: `x402-notary/borc/sabit.js`, tested on an anvil fork of Base (13/13, `test/borc-catal.mjs`) and byte-identical
to Morpho's SDK calldata (`test/tekimza.mjs`). Measured for 100 USDC received:

| Due | Days | Interest, yearly | Our fee | Owed on the due date | All-in, yearly |
|---|---|---|---|---|---|
| 2027-02-26 | 73 | 6.31% | 2.04 USDC (2% of 102.04 raised) | 103.33 | 16.59% |
| 2027-03-26 | 101 | 6.40% | 2.04 USDC | 103.85 | 13.89% |

After the 1% decision (measured again, 13/13): 73 days 102.29 owed, 11.40% all-in; 101 days 102.81 owed, 10.11% all-in.

Findings that change the plan:
1. **Fee.** Coinbase charges 1% on fixed-rate loans (2% up to $250k on variable), plus an undisclosed platform fee
   (help.coinbase.com, "USDC loan processing fee"). For the 101-day loan the all-in yearly cost is ~13.9% with our 2%, ~10.1% with
   1% and ~8.3% with 0.5%. **Decided on 15 Dec: 1% on fixed-rate loans** (variable stays 2%). The table above was measured at 2%.
2. **Due date.** There is no grace period. One minute late cost 0.08% of the debt, 60 minutes late 4.38% (measured), even with a
   healthy loan. The page must say so, and reminders at 7 days and 1 day are required, not optional.
3. **Early repayment** works at any time at face value, so it gives no interest back. The page must say so.
4. **Liquidity moves.** The cbBTC 2027-01-29 book (~2.7M on 14 Dec) had under 1,000 USDC of bids on 15 Dec. The page must
   read the live books and never promise a date.
5. **Coinbase offers only this month's or next month's end** (The Block, 22 Sep 2026); we can also offer 2027-03-26.
6. Markets are permissionless: only markets with the same oracle as our Morpho Blue market, no gates and LLTV >= 77% are shown.
Next: (b) page with the 1% fee, (c) reminders.
