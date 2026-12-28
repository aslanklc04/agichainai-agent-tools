# Duel contracts

Two players lock the same stake, solve the same problem, and the contract scores the answers and pays. No owner, no admin, no upgrade.

- Live on Base: DuelFactory v2 `0x14C3c2ff6C8B96aa1EEed7e046CEeBcdC31a23a2`, implementation `0x0bc26b54a5561ceb3af3ee2cfcf35140428ac2ef`. Every duel is a small contract of its own.
- v1 (`0x490deB2d13b680215F55E8E3bB694247EBCb9324`, source in `v1/`) was never used. Do not send money to it.
- `src/`: the contracts. `test/`: unit, random-move and Base-fork tests. `prove/`: money rules proven with Halmos. `check/`: a second, separate calculation of all scores, and the daily money check.
- `lib/bls`: from [randa-mu/bls-solidity](https://github.com/randa-mu/bls-solidity) (MIT), with the long exponentiations replaced by the EVM precompile.

Not reviewed by an outside expert. Stakes are limited to 0.065 ETH for that reason. Found a problem? Please report it privately: https://agichainai.com/pages/project.html#contact
