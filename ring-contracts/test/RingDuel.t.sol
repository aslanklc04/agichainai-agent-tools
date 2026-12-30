// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {Test} from "forge-std/Test.sol";
import {RingDuel, IERC20} from "../src/RingDuel.sol";
import {Ring} from "../src/Ring.sol";

contract Usd {
    mapping(address => uint256) public balanceOf; mapping(address => mapping(address => uint256)) public allowance; mapping(address => bool) public blocked;
    function mint(address a, uint256 x) external { balanceOf[a] += x; } function block_(address a, bool x) external { blocked[a] = x; }
    function approve(address s, uint256 x) external returns (bool) { allowance[msg.sender][s] = x; return true; }
    function transfer(address to, uint256 x) external returns (bool) { require(!blocked[to], "blocked"); balanceOf[msg.sender] -= x; balanceOf[to] += x; return true; }
    function transferFrom(address f, address to, uint256 x) external returns (bool) { allowance[f][msg.sender] -= x; balanceOf[f] -= x; balanceOf[to] += x; return true; }
}
/// The signature check is tested separately with real drand signatures (test/Beacon.t.sol).
contract Duel_ is RingDuel { constructor(IERC20 u, address f) RingDuel(u, f) {} function _verify(uint64, bytes calldata s) internal pure override { if (s.length != 64) revert BadBeacon(); } }

contract RingDuelTest is Test {
    Usd u; Duel_ d; address A = makeAddr("a"); address B = makeAddr("b"); address C = makeAddr("c"); address FEE = makeAddr("fee"); uint96 constant S = 10e6;
    // strong: heavy after a mistake, kick, punch. weak: only waits.
    bytes strong = hex"040301020107026402020105000000960001000400648000640100"; bytes weak = hex"02020303010901640109" hex"00";
    function setUp() public {
        vm.warp(1798600000); u = new Usd(); d = new Duel_(IERC20(address(u)), FEE); for (uint256 i; i < 3; ++i) { address p = [A, B, C][i]; u.mint(p, 1000e6); vm.prank(p); u.approve(address(d), type(uint256).max); }
        strong = abi.encodePacked(hex"04030102", hex"0107", hex"02", hex"64", hex"0101", hex"01", hex"00", int16(0), int16(145), hex"64", hex"0103", hex"01", hex"00", int16(0), int16(178)); d.checkPlan(strong); d.checkPlan(weak);
    }
    function _hash(address p, bytes memory pl) internal pure returns (bytes32) { return keccak256(abi.encode(p, bytes32(uint256(7)), pl)); }
    function _go(bytes memory x, bytes memory y) internal returns (uint256 id) { vm.prank(A); id = d.open(S, address(0), A, _hash(A, x)); vm.prank(B); d.accept(id, S, B, _hash(B, y)); }
    function _show(uint256 id, bytes memory x, bytes memory y) internal { d.reveal(id, false, bytes32(uint256(7)), x); d.reveal(id, true, bytes32(uint256(7)), y); d.beacon(id, new bytes(64)); }
    function _run(uint256 id, uint256 ticks) internal {
        bytes memory st; for (uint256 i; i < 400; ++i) { vm.recordLogs(); d.run(id, st, ticks); if (d.get(id).phase == RingDuel.Phase.Done) return; Vm_.Log[] memory l = _logs(); st = abi.decode(l[l.length - 1].data, (bytes)); } revert("too long");
    }
    function _logs() internal returns (Vm_.Log[] memory r) { bytes memory b = abi.encode(vm.getRecordedLogs()); r = abi.decode(b, (Vm_.Log[])); }

    function test_winnerGets80() public { uint256 id = _go(strong, weak); assertEq(u.balanceOf(address(d)), 20e6); _show(id, strong, weak); _run(id, 1800); assertEq(u.balanceOf(A), 1006e6); assertEq(u.balanceOf(B), 990e6); assertEq(u.balanceOf(FEE), 4e6); assertEq(u.balanceOf(address(d)), 0); }
    function test_otherSideWins() public { uint256 id = _go(weak, strong); _show(id, weak, strong); _run(id, 100000); assertEq(u.balanceOf(B), 1006e6); }
    function test_drawGoesBack() public { uint256 id = _go(weak, weak); _show(id, weak, weak); _run(id, 1000); assertEq(u.balanceOf(A), 1000e6); assertEq(u.balanceOf(B), 1000e6); assertEq(u.balanceOf(FEE), 0); }
    /// The size of the steps never changes the result.
    function testFuzz_steps(uint256 seedish, uint16 n) public { uint256 k = bound(n, 60, 6000); vm.warp(1798600000 + seedish % 1e6); uint256 i1 = _go(strong, strong); _show(i1, strong, strong); bytes32 s = d.get(i1).seed; Ring.S memory r = Ring.step(Ring.start(uint32(uint256(s))), strong, strong, 6000); uint256 a = u.balanceOf(A); _run(i1, k); uint256 got = u.balanceOf(A) - a; assertEq(got, r.winner == 0 ? 16e6 : r.winner == 1 ? 0 : 10e6); }
    function test_onlyOneOpens() public { uint256 id = _go(weak, strong); d.reveal(id, false, bytes32(uint256(7)), weak); vm.expectRevert(RingDuel.TooEarly.selector); d.close(id); vm.warp(block.timestamp + 24 hours + 1); vm.expectRevert(RingDuel.TooLate.selector); d.reveal(id, true, bytes32(uint256(7)), strong); d.close(id); assertEq(u.balanceOf(A), 1006e6); vm.expectRevert(RingDuel.WrongPhase.selector); d.close(id); }
    function test_nobodyOpens() public { uint256 id = _go(weak, strong); vm.warp(block.timestamp + 24 hours + 1); d.close(id); assertEq(u.balanceOf(A), 1000e6); assertEq(u.balanceOf(B), 1000e6); }
    function test_noBeacon() public { uint256 id = _go(strong, weak); d.reveal(id, false, bytes32(uint256(7)), strong); d.reveal(id, true, bytes32(uint256(7)), weak); vm.warp(block.timestamp + 25 hours); vm.expectRevert(RingDuel.TooEarly.selector); d.close(id); vm.warp(block.timestamp + 7 days); d.close(id); assertEq(u.balanceOf(B), 1000e6); }
    /// With a known random number nobody can use close to escape a lost fight.
    function test_noEscape() public { uint256 id = _go(strong, weak); _show(id, strong, weak); vm.warp(block.timestamp + 90 days); vm.expectRevert(RingDuel.TooEarly.selector); d.close(id); _run(id, 1800); assertEq(u.balanceOf(A), 1006e6); }
    function test_forgedState() public {
        uint256 id = _go(weak, strong); _show(id, weak, strong); Ring.S memory f = Ring.start(1); f.a.rounds = 1; f.a.health = 1000; vm.expectRevert(RingDuel.BadState.selector); d.run(id, abi.encode(f), 1800); vm.recordLogs(); d.run(id, "", 100); Vm_.Log[] memory l = _logs(); bytes memory st = abi.decode(l[l.length - 1].data, (bytes));
        vm.expectRevert(RingDuel.BadState.selector); d.run(id, "", 1800); vm.expectRevert(RingDuel.BadState.selector); d.run(id, abi.encode(f), 1800); vm.expectRevert(RingDuel.BadState.selector); d.run(id, st, 0); st[31] = 0x01; vm.expectRevert(RingDuel.BadState.selector); d.run(id, st, 10);
    }
    function test_changedPlan() public { uint256 id = _go(weak, weak); vm.expectRevert(RingDuel.BadHash.selector); d.reveal(id, false, bytes32(uint256(7)), strong); vm.expectRevert(RingDuel.BadHash.selector); d.reveal(id, true, bytes32(uint256(8)), weak); d.reveal(id, false, bytes32(uint256(7)), weak); vm.expectRevert(RingDuel.AlreadyDone.selector); d.reveal(id, false, bytes32(uint256(7)), weak); }
    /// A copied hash is useless: it contains the player.
    function test_copiedHash() public { bytes32 h = _hash(A, strong); vm.prank(A); uint256 id = d.open(S, address(0), A, h); vm.prank(B); d.accept(id, S, B, h); d.reveal(id, false, bytes32(uint256(7)), strong); vm.expectRevert(RingDuel.BadHash.selector); d.reveal(id, true, bytes32(uint256(7)), strong); }
    function test_badPlanCannotBeOpened() public { bytes memory bad = hex"0505050501070164010900"; uint256 id = _go(bad, strong); vm.expectRevert(Ring.BadPlan.selector); d.reveal(id, false, bytes32(uint256(7)), bad); d.reveal(id, true, bytes32(uint256(7)), strong); vm.warp(block.timestamp + 25 hours); d.close(id); assertEq(u.balanceOf(B), 1006e6); }
    function test_doors() public {
        bytes32 h = _hash(A, weak); vm.startPrank(A); vm.expectRevert(RingDuel.BadStake.selector); d.open(51e6, address(0), A, h); vm.expectRevert(RingDuel.BadStake.selector); d.open(999999, address(0), A, h); vm.expectRevert(RingDuel.NotAllowed.selector); d.open(S, address(0), address(d), h); uint256 id = d.open(S, B, A, h); vm.expectRevert(RingDuel.NotAllowed.selector); d.accept(id, S, A, h); vm.stopPrank();
        vm.prank(C); vm.expectRevert(RingDuel.NotAllowed.selector); d.accept(id, S, C, h); vm.prank(B); vm.expectRevert(RingDuel.BadStake.selector); d.accept(id, S + 1, B, h); vm.prank(B); vm.expectRevert(RingDuel.NotAllowed.selector); d.cancel(id); vm.prank(A); d.cancel(id); assertEq(u.balanceOf(A), 1000e6); vm.prank(A); vm.expectRevert(RingDuel.WrongPhase.selector); d.cancel(id); vm.prank(B); vm.expectRevert(RingDuel.WrongPhase.selector); d.accept(id, S, B, h);
        id = _go(weak, weak); vm.prank(A); vm.expectRevert(RingDuel.WrongPhase.selector); d.cancel(id); vm.expectRevert(RingDuel.TooEarly.selector); d.run(id, "", 1800); vm.expectRevert(RingDuel.BadBeacon.selector); d.beacon(id, new bytes(63));
    }
    /// A winner whose address USDC has blocked does not hold up anything; the money waits for him alone.
    function test_blockedWinner() public { uint256 id = _go(strong, weak); _show(id, strong, weak); u.block_(A, true); _run(id, 1800); assertEq(d.owed(A), 16e6); assertEq(u.balanceOf(FEE), 4e6); vm.prank(C); vm.expectRevert(RingDuel.NothingOwed.selector); d.withdraw(C); vm.prank(A); d.withdraw(C); assertEq(u.balanceOf(C), 1016e6); vm.prank(A); vm.expectRevert(RingDuel.NothingOwed.selector); d.withdraw(C); }
    /// The random number is always in the future when the second player pays.
    function testFuzz_roundInFuture(uint32 t) public { vm.warp(uint256(1798600000) + t); uint256 id = _go(weak, weak); uint256 at = 1727521075 + (uint256(d.get(id).round) - 1) * 3; assertGt(at, block.timestamp + 60); assertLt(at, block.timestamp + 70); }
    /// Many duels at once: the contract always holds exactly the open stakes.
    function testFuzz_books(uint256 r) public { uint256 held; for (uint256 i; i < 6; ++i) { uint256 k = (r >> (8 * i)) % 4; if (k == 0) { vm.prank(A); d.open(S, address(0), A, _hash(A, weak)); held += S; } else { uint256 id = _go(strong, weak); held += 2 * S; if (k > 1) { _show(id, strong, weak); if (k == 3) { _run(id, 1800); held -= 2 * S; } } } assertEq(u.balanceOf(address(d)), held); } }
    function test_hashIsTheSame() public view { assertEq(d.hashPlan(A, bytes32(uint256(7)), strong), _hash(A, strong)); }
    /// The real contract with a real drand signature.
    function test_realBeacon() public {
        bytes memory sig = hex"01d65d6128f4b2df3d08de85543d8efe06b0281d0770246ae3672e8ddd3efda0269373123458f0b5c0073eeed1c816a06809e127421513e34ee07df6987910b3"; uint256 rnd = 9337227; vm.warp(1727521075 + (rnd - 1) * 3 - 61);
        RingDuel r = new RingDuel(IERC20(address(u)), FEE); vm.prank(A); u.approve(address(r), S); vm.prank(B); u.approve(address(r), S); vm.prank(A); r.open(S, B, A, _hash(A, strong)); vm.prank(B); r.accept(0, S, B, _hash(B, weak)); assertEq(r.get(0).round, rnd);
        bytes memory bad = bytes.concat(sig); bad[63] ^= 0x01; vm.expectRevert(RingDuel.BadBeacon.selector); r.beacon(0, bad); vm.expectRevert(RingDuel.BadBeacon.selector); r.beacon(0, new bytes(64)); r.beacon(0, sig); vm.expectRevert(RingDuel.AlreadyDone.selector); r.beacon(0, sig);
        r.reveal(0, false, bytes32(uint256(7)), strong); r.reveal(0, true, bytes32(uint256(7)), weak); uint256 g = gasleft(); r.run(0, "", 100000); emit log_named_uint("gas for the whole fight", g - gasleft()); assertEq(u.balanceOf(A), 1006e6); assertEq(u.balanceOf(address(r)), 0);
    }
    function testFuzz_garbagePlan(bytes calldata p) public view { try d.checkPlan(p) {} catch {} }
}
library Vm_ { struct Log { bytes32[] topics; bytes data; address emitter; } }
