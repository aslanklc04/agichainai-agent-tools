# Agent Arena on chain (not deployed)

`src/Ring.sol` is the fight engine `ring-2`, the same as [the JavaScript one](../x402-notary/src/ring-kural.js). `src/RingDuel.sol` holds two equal USDC stakes and computes the fight itself, so nobody has to report a winner. No owner, no admin.

**Status: tests only.** It is not on any chain, holds no money and has had no outside review.

- `forge test`: money rules and attacks
- `node check/same.mjs 2000`: random plans, contract engine against JavaScript engine

Known limits: a fight costs about 15 million gas (at most about 30 million), which the caller of `run` pays; it can be split into steps. USDC can be frozen by its issuer.
