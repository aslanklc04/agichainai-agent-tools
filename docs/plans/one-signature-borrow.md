# One-signature borrowing (EIP-5792), 15 Dec 2026, branch rd/2026-12-15b
Tested with the real page in a browser on a fork of Base (6/6) and with MetaMask's deployed smart-account contract.

| Flow | Prompts today | With a smart wallet |
|---|---|---|
| Open, BTC collateral | 3 | 1 |
| Open, ETH collateral | 4 | 1 |
| Repay all and withdraw | 2 | 1 |

- Atomic: if one step fails, everything is undone. The bundle permission is removed in the same transaction (today it stays open).
- Wallets without batching, or a user who declines the upgrade, get exactly today's flow. A rejected or unclear batch is never re-sent.
- Gas: 291k to open, 225k to close, about $0.01 at 0.02 gwei. A paymaster would save the user about a cent and cost us a key and a bill:
  not worth it now. It only matters for users with no ETH at all.
- Files: borc/tekimza.js, borc/sayfa.js; website branch rd/2026-12-15b (borrow/borrow.js, borrow/index.html).
- To launch: merge both branches (leave out checks/ and checks/requests/). To undo: revert the website merge.
- Not tested: a real MetaMask or Coinbase Wallet window (only their protocol and on-chain contract).
