// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {Ring} from "../src/Ring.sol";
/// Only for comparing the engine with the JavaScript version.
contract RingLab {
    function check(bytes calldata p) external pure { Ring.check(p); }
    function fight(uint32 seed, bytes calldata a, bytes calldata b, uint256 chunk) external view returns (uint256 winner, uint256 ra, uint256 rb, uint256 ta, uint256 tb, uint256 rng, uint256 rounds, uint256 gasUsed) {
        Ring.check(a); Ring.check(b); Ring.S memory s = Ring.start(seed); uint256 g = gasleft();
        while (s.done == 0) s = Ring.step(s, a, b, chunk);
        return (s.winner, s.a.rounds, s.b.rounds, s.a.total, s.b.total, s.rng, s.round, g - gasleft());
    }
}
