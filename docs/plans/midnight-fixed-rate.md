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
