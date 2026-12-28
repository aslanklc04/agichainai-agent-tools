// SPDX-License-Identifier: MIT
pragma solidity ^0.8;
/// Replaces the unrolled addition chains of the original library by the EVM's own modexp precompile (0x05).
library Modexp {
    uint256 internal constant N = 21888242871839275222246405745257275088696311157297823662689037894645226208583;
    function run(uint256 base, uint256 exponent) internal view returns (uint256 r) {
        bool ok; bytes memory input = abi.encode(uint256(32), uint256(32), uint256(32), base, exponent, N);
        assembly ("memory-safe") { ok := staticcall(gas(), 0x05, add(input, 32), 192, 0x00, 32) r := mload(0x00) ok := and(ok, eq(returndatasize(), 32)) }
        require(ok, "modexp");
    }
}
library ModexpInverse { function run(uint256 t2) internal view returns (uint256) { return Modexp.run(t2, Modexp.N - 2); } }
library ModexpSqrt { function run(uint256 t6) internal view returns (uint256) { return Modexp.run(t6, (Modexp.N + 1) / 4); } }
