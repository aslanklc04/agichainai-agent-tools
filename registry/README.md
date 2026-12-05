# Scam Registry

- `ScamRegistry.sol`: the contract live on Base at `0x13475e802417d03bc0edd8e0a3bd018235225ab6` (not audited).
- `evidence/`: evidence documents for reports made so far.
- `bildir.html`: a self-contained report page (no external scripts). It connects a browser wallet, builds the
  evidence JSON, runs the free `POST /registry/evidence-check`, approves exactly the bond and calls `bildir`.
  It lists every entry with its status and its effect in Tx Check, and offers challenge, removal request,
  finalize, close-expired and withdraw. Only the arbiter wallet sees ruling buttons.
  By default the evidence goes on-chain as a `data:application/json` URI, so nothing has to be hosted and the
  page can check it against `kanitHash`.
  Built from `x402-notary/kayit/` with `node x402-notary/kayit/build.mjs`.
  Query parameters `registry`, `api`, `rpc`, `explorer` point it at another deployment (used by the tests).
- Sponsored reports: the bond (10,000 AGI) is out of reach for most victims. After the evidence check says
  "accept", the page offers a prefilled GitHub issue (label `registry-sponsor`) and a sponsor link
  (`?evidence=<base64url of the exact evidence JSON>`). Opening the link refills the form and refuses the evidence
  unless it rebuilds byte-for-byte (same keccak256). The live contract takes the bond from `msg.sender`, so the
  sponsor is the reporter on-chain: it gets the bond back and bears the loss if the report is ruled wrong.
  The page warns (and asks to confirm) when the connected wallet is the arbiter, which would otherwise rule on
  its own report.
- Test (16 cases): `node x402-notary/test/kayit-sayfa.mjs` (local hardhat chain with chainId 8453, the real contract,
  the real evidence checker and the built page in Chromium; needs the dex repo with this contract compiled).

The page is not published anywhere yet.
