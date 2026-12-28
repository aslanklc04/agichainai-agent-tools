// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {Test} from "../lib/forge-std/src/Test.sol";
import {Duel} from "../src/Duel.sol";
/// Rules proven with Halmos for every value at once: scores, times, games, phases, callers. Stakes: see _stake.
contract Bare is Duel {
    constructor(address f) Duel(f) {}
    function put(uint8 st, uint8 g, bool fa, uint64 dl, uint128 s, address a_, address b_, address pa, address pb) external { stored = Phase(st); game = g; fast = fa; deadline = dl; stake = s; a = a_; b = b_; payTo[a_] = pa; payTo[b_] = pb; }
    function scores(uint256 x, uint256 y, bytes32 hx, bytes32 hy) external { scorePlus1[a] = x; scorePlus1[b] = y; answerHash[a] = hx; answerHash[b] = hy; }
    function raw() external view returns (uint8) { return uint8(stored); }
    receive() external payable {}
}
contract MoneyProof is Test {
    address constant A = address(0xA1); address constant B = address(0xB1); address constant PA = address(0xA2); address constant PB = address(0xB2); address constant U = address(0xFEE);
    function make(uint8 st, uint8 g, bool fa, uint64 dl, uint128 s) internal returns (Bare d) { vm.assume(s >= 0.0005 ether && s <= 0.065 ether && g < 6); d = new Bare(U); d.put(st, g, fa, dl, s, A, B, PA, PB); vm.deal(address(d), 2 * uint256(s)); }
    function run_(uint8 st, uint8 g, bool fa, uint64 dl, uint64 s, uint256 x, uint256 y, bytes32 hx, bytes32 hy, uint64 now_, address who) internal returns (bool ok, Bare d) {
        vm.assume(dl < 1e12); vm.assume(x < type(uint200).max && y < type(uint200).max); vm.assume(x == 0 || hx != 0); vm.assume(y == 0 || hy != 0);
        d = make(st, g, fa, dl, s); d.scores(x, y, hx, hy); vm.warp(now_); vm.prank(who); (ok, ) = address(d).call(abi.encodeCall(Duel.finish, ()));
        if (!ok) { assert(address(d).balance == 2 * uint256(s)); assert(d.raw() == st); }
    }
    /// Missing secret, same score or no answer: everything goes back to the payout addresses, and only after the time limit.
    function check_refund(bool secrets, uint8 g, bool fa, uint64 dl, uint64 s, uint256 x, bytes32 hx, bytes32 hy, uint64 now_, address who) public {
        (bool ok, Bare d) = run_(secrets ? 2 : 4, g, fa, dl, s, x, x, hx, hy, now_, who); assert(ok == (now_ > dl)); if (ok) { assert(d.raw() == 5 && address(d).balance == 0); assert(PA.balance == s && PB.balance == s && U.balance == 0); }
    }
    /// Different scores: the right side wins, the shares are right, nothing stays behind. Two cases for the two winners.
    function check_aWins(uint8 g, bool fa, uint64 dl, uint8 pick, uint256 x, uint256 y, bytes32 hx, bytes32 hy, uint64 now_, address who) public { uint64 s = _stake(pick);
        bool low = g == 0 || g == 2 || g > 3; vm.assume(x != 0 && (y == 0 || (low ? x < y : x > y))); (bool ok, Bare d) = run_(4, g, fa, dl, s, x, y, hx, hy, now_, who); assert(ok == (now_ > dl)); if (ok) _paid(d, A, PA, PB, fa && hy == 0, s);
    }
    function check_bWins(uint8 g, bool fa, uint64 dl, uint8 pick, uint256 x, uint256 y, bytes32 hx, bytes32 hy, uint64 now_, address who) public { uint64 s = _stake(pick);
        bool low = g == 0 || g == 2 || g > 3; vm.assume(y != 0 && (x == 0 || (low ? x > y : x < y))); (bool ok, Bare d) = run_(4, g, fa, dl, s, x, y, hx, hy, now_, who); assert(ok == (now_ > dl)); if (ok) _paid(d, B, PB, PA, fa && hx == 0, s);
    }
    /// The solver cannot handle the division for all stakes at once, so the shares are proven for these stakes and all other values.
    /// For every stake by hand: fee = floor(2s * 20 / 100) <= 2s, and the winner gets the rest, so the sum is always 2s.
    function _stake(uint8 k) internal pure returns (uint64) { return k == 0 ? 0.0005 ether : k == 1 ? 0.0005 ether + 1 : k == 2 ? 0.01 ether : k == 3 ? 0.033333333333333333 ether : k == 4 ? 0.065 ether - 1 : 0.065 ether; }
    function _paid(Bare d, address w, address pw, address pl, bool ran, uint64 s) internal view {
        assert(d.raw() == 5 && d.winner() == w); assert(address(d).balance == 0); assert(A.balance == 0 && B.balance == 0); uint256 fee = 2 * uint256(s) * 20 / 100; uint256 r = uint256(s) * 20 / 100;
        if (ran) { assert(pw.balance == s + r); assert(pl.balance == s - r); assert(U.balance == 0); } else { assert(pw.balance == 2 * uint256(s) - fee); assert(pl.balance == 0); assert(U.balance == fee); }
    }
    /// While both still solve or open their answer (phase Solve), nobody can close the duel early.
    function check_notEarly(uint8 g, bool fa, uint64 dl, uint8 pick, uint256 x, uint256 y, bytes32 hx, bytes32 hy, uint64 now_, address who) public { uint64 s = _stake(pick);
        (bool ok, ) = run_(3, g, fa, dl, s, x, y, hx, hy, now_, who); assert(ok == (now_ > dl && ((hx == 0 && hy == 0) || uint256(now_) > uint256(dl) + 72 hours)));
    }
    /// Once a duel is accepted, cancel, withdraw, open and accept never move money, whoever calls them.
    function check_locked(uint8 st, uint8 g, bool fa, uint64 dl, uint128 s, uint64 now_, address who, address to, uint8 f) public {
        vm.assume(st >= 2 && st <= 4); Bare d = make(st, g, fa, dl, s); vm.assume(who != address(d) && who != address(this)); vm.warp(now_); vm.deal(who, 1 ether); bytes memory c = f == 0 ? abi.encodeCall(Duel.cancel, ()) : f == 1 ? abi.encodeCall(Duel.withdraw, (to)) : f == 2 ? abi.encodeCall(Duel.open, (who, to, g, fa, to, bytes32("x"))) : abi.encodeCall(Duel.accept, (who, to, bytes32("x")));
        vm.prank(who); (bool ok, ) = address(d).call(c); assert(!ok); assert(address(d).balance == 2 * uint256(s)); assert(d.raw() == st);
    }
    /// An open challenge: only A can take it back, and it goes to the payout address.
    function check_cancel(uint8 g, bool fa, uint64 dl, uint128 s, address who) public { Bare d = make(1, g, fa, dl, s); vm.deal(address(d), s); vm.prank(who); (bool ok, ) = address(d).call(abi.encodeCall(Duel.cancel, ())); assert(ok == (who == A)); assert(PA.balance == (ok ? uint256(s) : 0)); assert(address(d).balance == (ok ? 0 : uint256(s))); }
}
