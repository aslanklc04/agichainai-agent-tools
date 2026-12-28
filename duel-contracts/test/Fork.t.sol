// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {Test} from "../lib/forge-std/src/Test.sol";
import {Duel} from "../src/Duel.sol";
import {DuelFactory, IERC20} from "../src/DuelFactory.sol";
/// Copy of live Base: real Uniswap pools, real USDC and cbBTC, real drand rounds. No real money moves.
contract ForkTest is Test {
    DuelFactory F; address A = makeAddr("agi-A"); address B = makeAddr("agi-B"); address U = 0x0F3A5d0f1977c2b3863a6903eD18568C55700426; string J;
    function setUp() public { vm.createSelectFork(vm.envString("BASE_RPC")); J = vm.readFile("check/beacons.json"); F = DuelFactory(payable(vm.envOr("FACTORY", address(0)))); if (address(F) == address(0)) F = new DuelFactory(U); vm.deal(A, 1 ether); vm.deal(B, 1 ether); }
    function hs(address w, bytes32 s) internal pure returns (bytes32) { return keccak256(abi.encode(w, s)); }
    function ha(address w, bytes memory x) internal pure returns (bytes32) { return keccak256(abi.encode(w, bytes32("t"), x)); }
    function test_BtcVeUsdcYatiranlarEthKazanir() public {
        IERC20 usdc = F.USDC(); IERC20 btc = F.CBBTC(); uint256 S = 0.065 ether; deal(address(usdc), A, 200e6); deal(address(btc), B, 1e6);
        vm.warp(vm.parseJsonUint(J, ".secretTime")); uint256 u0 = U.balance;
        vm.startPrank(A); usdc.approve(address(F), 150e6); uint256 g = gasleft(); Duel d = Duel(F.openWith(1, false, address(0), A, hs(A, "a"), S, usdc, 150e6, 500, block.timestamp)); emit log_named_uint("gas openWith USDC", g - gasleft()); vm.stopPrank();
        vm.startPrank(B); btc.approve(address(F), 400000); vm.expectRevert(); F.acceptWith(address(d), B, hs(B, "b"), btc, 1000, 500, block.timestamp); g = gasleft(); F.acceptWith(address(d), B, hs(B, "b"), btc, 400000, 500, block.timestamp); emit log_named_uint("gas acceptWith cbBTC", g - gasleft()); vm.stopPrank();
        emit log_named_decimal_uint("USDC paid", 200e6 - usdc.balanceOf(A), 6); emit log_named_decimal_uint("cbBTC paid", 1e6 - btc.balanceOf(B), 8);
        assertEq(address(d).balance, 2 * S); assertEq(address(F).balance, 0); assertEq(usdc.balanceOf(address(F)), 0); assertEq(btc.balanceOf(address(F)), 0); assertEq(F.WETH().balanceOf(address(F)), 0);
        vm.prank(A); d.revealSecret("a"); vm.prank(B); d.revealSecret("b"); assertEq(d.round(), vm.parseJsonUint(J, ".round")); g = gasleft(); d.beacon(vm.parseJsonBytes(J, ".sig")); emit log_named_uint("gas beacon", g - gasleft());
        bytes memory x = hex"010203"; bytes memory y = hex"01020304"; vm.prank(A); d.commitAnswer(ha(A, x)); vm.prank(B); d.commitAnswer(ha(B, y)); vm.prank(A); d.revealAnswer(x, "t"); g = gasleft(); vm.prank(B); d.revealAnswer(y, "t"); emit log_named_uint("gas last reveal", g - gasleft());
        assertEq(d.winner(), B); assertEq(B.balance, 1 ether + S * 16 / 10); assertEq(U.balance, u0 + S * 4 / 10); assertEq(address(d).balance, 0);
    }
    function test_YanlisParalar() public { address w = address(F.WETH()); vm.startPrank(A); vm.expectRevert(DuelFactory.BadToken.selector); F.openWith(1, false, address(0), A, "x", 0.01 ether, IERC20(w), 1 ether, 500, block.timestamp); IERC20 u = F.USDC(); vm.expectRevert(DuelFactory.Late.selector); F.openWith(1, false, address(0), A, "x", 0.01 ether, u, 1e9, 500, block.timestamp - 1); vm.expectRevert(); F.openWith(1, false, address(0), A, "x", 0.01 ether, u, 1e9, 500, block.timestamp); vm.stopPrank(); }
    function test_CokGercekTur() public { // her biri canlı drand ağından
        uint256[] memory R = vm.parseJsonUintArray(J, ".rounds"); bytes[] memory S = vm.parseJsonBytesArray(J, ".sigs"); assertGt(R.length, 20);
        for (uint256 i = 0; i < R.length; i++) {
            vm.warp(1727521075 + (R[i] - 1) * 3 - 61 - 10); vm.prank(A); Duel d = Duel(F.open{value: 0.001 ether}(1, true, B, A, hs(A, "a"))); vm.prank(B); F.accept{value: 0.001 ether}(address(d), B, hs(B, "b")); vm.warp(vm.getBlockTimestamp() + 10); vm.prank(A); d.revealSecret("a"); vm.prank(B); d.revealSecret("b"); assertEq(d.round(), R[i]);
            vm.expectRevert(Duel.BadBeacon.selector); d.beacon(S[(i + 1) % R.length]); d.beacon(S[i]); assertTrue(d.seed() != 0);
        }
    }
}
