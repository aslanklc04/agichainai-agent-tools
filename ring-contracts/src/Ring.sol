// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title The Agent Arena fight engine "ring-2" on chain. Pure arithmetic, no storage, no owner.
/// @notice Gives exactly the same fight as x402-notary/src/ring-kural.js. A fight is long, so it runs in steps:
/// step(state, planA, planB, ticks) returns the next state. Whole numbers only.
///
/// Plan bytes: 4 body points (power, speed, armor, stamina), n and n actions for "otherwise", number of rules, then per rule:
/// chance, n and n actions, m and m conditions of 5 bytes (kind, int16 min, int16 max in hundredths; for words the bit mask is in min).
/// Actions: 1 punch 2 heavy 3 kick 4 shove 5 dodge 6 block 7 approach 8 retreat 9 wait.
library Ring {
    struct F {
        int256 x; int256 push; int256 health; int256 energy; int256 walk;
        uint256 blocking; uint256 move; uint256 moveT; uint256 landed; uint256 act; uint256 last; uint256 same;
        uint256 stun; uint256 guard; uint256 chain; uint256 chainT; uint256 turn; uint256 queue; uint256 blockT;
        uint256 rounds; uint256 total; uint256 taken; uint256 given; uint256 habits; uint256 habitN;
        uint256[16] seen;
    }
    /// winner: 0 a, 1 b, 2 draw; only when done
    struct S { uint256 t; uint256 y; uint256 round; uint256 rng; uint256 done; uint256 winner; F a; F b; }
    /// Z is the armor factor of the RIVAL, because only the attacker needs it
    struct P { bytes plan; int256 G; int256 H; int256 Z; int256 N; uint256 delay; uint256 k; }

    int256 internal constant EDGE = 4_000_000;
    int256 internal constant GAP = 1_020_000;
    uint256 internal constant TICKS = 1800;
    error BadPlan();

    function start(uint32 seed) internal pure returns (S memory s) { s.rng = seed; }

    /// Reverts if the bytes are not a plan. Called once when a plan is opened; step relies on it.
    function check(bytes memory p) internal pure {
        uint256 n = p.length; if (n < 9) revert BadPlan(); uint256 sum;
        for (uint256 i; i < 4; ++i) { uint256 v = uint8(p[i]); if (v > 5) revert BadPlan(); sum += v; }
        if (sum != 10) revert BadPlan();
        uint256 q = _acts(p, 4); if (q >= n) revert BadPlan();
        uint256 rules = uint8(p[q++]); if (rules == 0 || rules > 40) revert BadPlan();
        for (uint256 r; r < rules; ++r) {
            if (q >= n) revert BadPlan(); uint256 c = uint8(p[q++]); if (c == 0 || c > 100) revert BadPlan();
            q = _acts(p, q); if (q >= n) revert BadPlan(); uint256 m = uint8(p[q++]); if (m > 23 || q + 5 * m > n) revert BadPlan();
            for (uint256 i; i < m; ++i) { if (uint8(p[q]) > 22) revert BadPlan(); q += 5; }
        }
        if (q != n) revert BadPlan();
    }
    function _acts(bytes memory p, uint256 q) private pure returns (uint256) {
        if (q >= p.length) revert BadPlan(); uint256 m = uint8(p[q++]); if (m == 0 || m > 5 || q + m > p.length) revert BadPlan();
        for (uint256 i; i < m; ++i) { uint256 a = uint8(p[q++]); if (a == 0 || a > 9) revert BadPlan(); } return q;
    }

    function step(S memory s, bytes memory planA, bytes memory planB, uint256 ticks) internal pure returns (S memory) {
        unchecked {
            P memory pa = _body(planA, 0); P memory pb = _body(planB, 1); (pa.Z, pb.Z) = (pb.Z, pa.Z);
            while (ticks != 0 && s.done == 0) {
                if (s.t == 0) { ++s.round; _fresh(s.a, -1_500_000); _fresh(s.b, 1_500_000); s.y = _rand(s) < 2147483648 ? 0 : 1; }
                if (_tick(s, pa, pb)) _roundOver(s);
                --ticks;
            }
            return s;
        }
    }

    function _body(bytes memory p, uint256 k) private pure returns (P memory r) {
        unchecked { r.plan = p; r.k = k; r.G = 875 + 50 * int256(_u8(p, 0)); r.H = 775 + 90 * int256(_u8(p, 1)); r.Z = 11125 - 450 * int256(_u8(p, 2)); r.N = 800 + 80 * int256(_u8(p, 3)); r.delay = 13 - _u8(p, 1); }
    }
    function _u8(bytes memory p, uint256 i) private pure returns (uint256 v) { assembly ("memory-safe") { v := byte(0, mload(add(add(p, 32), i))) } }
    function _i16(bytes memory p, uint256 i) private pure returns (int256 v) { assembly ("memory-safe") { v := sar(240, mload(add(add(p, 32), i))) } }

    function _fresh(F memory f, int256 x) private pure {
        f.x = x; f.push = 0; f.health = 1000; f.energy = 1_000_000; f.walk = 0; f.blocking = 0; f.move = 0; f.moveT = 0; f.landed = 1; f.act = 0; f.last = 0; f.same = 0;
        f.stun = 0; f.guard = 0; f.chain = 0; f.chainT = 0; f.turn = 0; f.queue = 0; f.blockT = 0; f.taken = 0; f.given = 0;
    }

    function _roundOver(S memory s) private pure {
        unchecked {
            F memory a = s.a; F memory b = s.b; if (a.health > b.health) ++a.rounds; else if (b.health > a.health) ++b.rounds;
            a.total += uint256(a.health); b.total += uint256(b.health); s.t = 0;
            if (a.rounds == 2 || b.rounds == 2 || s.round == 3) {
                s.done = 1; s.winner = a.rounds != b.rounds ? (a.rounds > b.rounds ? 0 : 1) : a.total != b.total ? (a.total > b.total ? 0 : 1) : 2;
            }
        }
    }

    /// mulberry32
    function _rand(S memory s) private pure returns (uint256 r) {
        unchecked {
            uint32 z = uint32(s.rng) + 0x6d2b79f5; s.rng = z;
            uint32 x = (z ^ (z >> 15)) * (1 | z); x = (x + (x ^ (x >> 7)) * (61 | x)) ^ x; r = uint32(x ^ (x >> 14));
        }
    }

    // move: 1 jab 2 cross 3 hook 4 uppercut 5 kick 6 shove 7 dodge. One byte per move, lowest byte unused.
    uint256 private constant LEN = 0x1a_28_34_2f_2a_25_1c_00;
    uint256 private constant HIT = 0x00_0e_16_14_11_0f_0a_00;
    uint256 private constant STUN = 0x00_1e_22_2a_22_1c_18_00;
    // per action, 1 punch .. 5 dodge
    uint256 private constant COST = 0x0f_0d_10_18_0b_00; // energy
    uint256 private constant DMG = 0x00_01_07_0a_04_00;
    function _b(uint256 table, uint256 i) private pure returns (uint256) { unchecked { return (table >> (8 * i)) & 255; } }
    function _reach(uint256 m) private pure returns (int256) { return m == 1 || m == 3 ? int256(1_500_000) : m == 2 ? int256(1_620_000) : m == 4 ? int256(1_480_000) : m == 5 ? int256(1_800_000) : int256(1_400_000); }

    function _tick(S memory s, P memory pa, P memory pb) private pure returns (bool) {
        unchecked {
            uint256 t = ++s.t; F memory a = s.a; F memory b = s.b;
            if ((t + s.y) & 1 == 0) { if (_act(s, t, a, b, pa)) return true; if (_act(s, t, b, a, pb)) return true; }
            else { if (_act(s, t, b, a, pb)) return true; if (_act(s, t, a, b, pa)) return true; }
            int256 d = GAP - (b.x - a.x);
            if (d > 0) {
                int256 h = d / 2; a.x -= h; b.x += d - h;
                if (a.x < -EDGE) { b.x += -EDGE - a.x; a.x = -EDGE; }
                if (b.x > EDGE) { a.x -= b.x - EDGE; b.x = EDGE; }
            }
            _see(a, t); _see(b, t);
            return t >= TICKS;
        }
    }

    function _see(F memory f, uint256 t) private pure {
        unchecked {
            uint256 y = f.stun != 0 ? 7 : f.blocking != 0 ? 1 : f.move != 0 ? f.act + 1 : 0;
            uint256 e = f.move != 0 ? (f.moveT < _b(HIT, f.move) ? 1 : 2) : 0;
            f.seen[t & 15] = uint256(f.x + EDGE) | uint256(f.health) << 32 | uint256(f.energy) << 64 | y << 96 | e << 104;
        }
    }

    /// One tick of one fighter. True if somebody is down.
    function _act(S memory s, uint256 t, F memory f, F memory o, P memory p) private pure returns (bool) {
        unchecked {
            int256 dir = p.k == 0 ? int256(1) : int256(-1);
            if (f.guard != 0) --f.guard; if (f.stun != 0) --f.stun; if (f.blockT != 0) --f.blockT; if (f.energy <= 10_000) f.blocking = 0;
            { int256 e = f.energy + (f.blocking != 0 ? int256(1166) : f.move != 0 ? int256(1000) : (23 * p.N) / 6); f.energy = e > 1_000_000 ? int256(1_000_000) : e; }
            uint256 m = f.move;
            if (m != 0) {
                uint256 mt = ++f.moveT; if (m == 7 && mt <= 14) f.x -= dir * 55_000;
                if (f.landed == 0 && mt >= _b(HIT, m)) _strike(f, o, t, p, -dir);
                if (mt >= _b(LEN, m)) f.move = 0;
            }
            if (f.health == 0 || o.health == 0) return true;
            if (f.move == 0 && f.stun == 0 && (t + (p.k ^ s.y) * 3) % 6 == 0) _decide(s, t, f, o, p, dir);
            int256 q = f.push; int256 x = f.x + (q * 4) / 75; f.push = (q * 904837) / 1_000_000;
            if (f.walk != 0 && f.blocking == 0 && f.move == 0 && f.stun == 0) x += (f.walk * 115 * p.H) / 3;
            f.x = x < -EDGE ? -EDGE : x > EDGE ? EDGE : x;
            return false;
        }
    }

    /// back: the direction in which the rival is pushed backwards is -od, where od is the rival's own direction.
    function _strike(F memory f, F memory o, uint256 t, P memory p, int256 od) private pure {
        unchecked {
            uint256 m = f.move; uint256 act = f.act; f.landed = 1;
            { int256 far = f.x < o.x ? o.x - f.x : f.x - o.x; if (far > _reach(m)) return; }
            if (o.move == 7 && o.moveT >= 2 && o.moveT <= 17) return;
            if (o.blocking != 0) {
                if (act == 4) { o.blocking = 0; o.energy = o.energy > 300_000 ? o.energy - 300_000 : int256(0); o.stun = 46; o.queue = 0; o.push -= od * 500_000; return; }
                int256 cost = act == 2 ? int256(220_000) : int256(80_000); o.energy = o.energy > cost ? o.energy - cost : int256(0);
                if (act == 2) o.health = o.health > 30 ? o.health - 20 : int256(10);
                o.push -= od * 700_000; uint256 w = act == 1 ? 4 : 10; if (f.stun < w) f.stun = w; return;
            }
            if (o.guard != 0) { o.push -= od * 700_000; return; }
            _hurt(f, o, t, p, od, m, act);
        }
    }

    function _hurt(F memory f, F memory o, uint256 t, P memory p, int256 od, uint256 m, uint256 act) private pure {
        unchecked {
            if (o.chain != 0 && t - o.chainT > 72) o.chain = 0; ++o.chain; o.chainT = t;
            int256 c = (int256(_b(DMG, act)) * 10 * p.G * p.Z * (f.same < 2 ? int256(100) : f.same == 2 ? int256(75) : int256(50)) + 5e8) / 1e9;
            o.health = o.health > c ? o.health - c : int256(0);
            int256 k = act == 4 ? int256(2_400_000) : 1_100_000 + c * 17_000; if (o.health == 0) k = (k * 8) / 5; o.push -= od * k;
            o.taken = o.taken << 16 | t; f.given = f.given << 16 | t;
            if (!(act == 1 && o.move != 0 && o.landed == 0 && o.act == 2 && o.moveT > 5)) { o.move = 0; o.queue = 0; o.stun = _b(STUN, m); o.blocking = 0; }
            if (o.chain >= 3) { o.guard = 50; if (o.stun > 18) o.stun = 18; o.push -= od * 2_200_000; o.chain = 0; }
        }
    }

    function _decide(S memory s, uint256 t, F memory f, F memory o, P memory p, int256 dir) private pure {
        unchecked {
            if (f.blockT != 0) return;
            if (f.queue == 0) f.queue = _choose(s, t, f, o, p, dir);
            uint256 e = f.queue & 15; f.queue >>= 4; f.walk = 0; if (e != 6) f.blocking = 0;
            if (e == 7) f.walk = dir;
            else if (e == 8) f.walk = -dir;
            else if (e == 6) {
                if (f.energy > 20_000) { f.blocking = 1; f.blockT = 14; if (f.habits & 15 != 6 || f.last != 6) _habit(f, 6); f.last = 6; }
            } else if (e != 9) {
                int256 cost = int256(_b(COST, e)) * 10_000; if (f.energy < cost) { f.queue = 0; return; }
                f.energy -= cost; uint256 u = (++f.turn) & 1; f.move = e == 1 ? 1 + u : e == 2 ? 4 - u : e + 2; f.moveT = 0; f.landed = e == 5 ? 1 : 0;
                f.same = f.last == e ? f.same + 1 : 0; f.act = e; f.last = e; f.blocking = 0; _habit(f, e);
            }
        }
    }

    function _habit(F memory f, uint256 e) private pure { unchecked { f.habits = (f.habits << 4 | e) & 0xffffffffffff; if (f.habitN < 12) ++f.habitN; } }

    /// First rule that fits, as a queue of actions (4 bits each, first action lowest).
    function _choose(S memory s, uint256 t, F memory f, F memory o, P memory p, int256 dir) private pure returns (uint256) {
        unchecked {
            bytes memory pl = p.plan; uint256 g;
            if (t == 1) g = uint256(o.x + EDGE) | uint256(o.health) << 32 | uint256(o.energy) << 64;
            else g = o.seen[(t > p.delay + 2 ? t - 1 - p.delay : 1) & 15];
            uint256 q = 5 + _u8(pl, 4); uint256 rules = _u8(pl, q++);
            for (; rules != 0; --rules) {
                uint256 chance = _u8(pl, q); uint256 acts = q + 1; q = acts + 1 + _u8(pl, acts); uint256 m = _u8(pl, q++); uint256 end = q + 5 * m; bool ok = true;
                for (; q != end; q += 5) {
                    uint256 kind = _u8(pl, q);
                    if (kind > 18) { uint256 w = kind == 19 ? (g >> 96) & 255 : kind == 20 ? (g >> 104) & 255 : kind == 21 ? f.last : o.last; if ((uint256(_i16(pl, q + 1)) >> w) & 1 == 0) { ok = false; break; } }
                    else { int256 v = _value(kind, s, t, f, o, g, dir); if (v < _i16(pl, q + 1) || v > _i16(pl, q + 3)) { ok = false; break; } }
                }
                q = end; if (!ok) continue;
                uint256 first = _u8(pl, acts + 1); if (first < 6 && f.energy < int256(_b(COST, first)) * 10_000) continue;
                if (chance < 100 && _rand(s) * 100 >= chance << 32) continue;
                return _list(pl, acts);
            }
            return _list(pl, 4);
        }
    }

    function _list(bytes memory pl, uint256 at) private pure returns (uint256 l) { unchecked { for (uint256 i = _u8(pl, at); i != 0; --i) l = l << 4 | _u8(pl, at + i); } }

    function _value(uint256 k, S memory s, uint256 t, F memory f, F memory o, uint256 g, int256 dir) private pure returns (int256) {
        unchecked {
            if (k == 0) { int256 d = int256(g & 0xffffffff) - EDGE - f.x; return (d < 0 ? -d : d) / 10_000; }
            if (k < 7) {
                if (k == 1) return f.health * 10;
                if (k == 2) return int256((g >> 32) & 0xffffffff) * 10;
                if (k == 3) return (f.health - int256((g >> 32) & 0xffffffff)) * 10;
                if (k == 4) return f.energy / 100;
                if (k == 5) return int256((g >> 64) & 0xffffffff) / 100;
                return int256((TICKS - t) * 5 / 3);
            }
            if (k == 7) return int256(s.round * 100);
            if (k == 8) return (int256(f.rounds) - int256(o.rounds)) * 100;
            if (k == 9) return _recent(f.taken, t);
            if (k == 10) return _recent(f.given, t);
            if (k == 11) return (EDGE + dir * f.x) / 10_000;
            if (k == 12) return (EDGE - dir * (int256(g & 0xffffffff) - EDGE)) / 10_000;
            uint256 n = o.habitN; if (n == 0) return 0;
            uint256 want = k == 13 ? 6 : k == 14 ? 1 : k == 15 ? 3 : k == 16 ? 2 : k == 17 ? 4 : 5; uint256 h = o.habits; uint256 c;
            while (h != 0) { if (h & 15 == want) ++c; h >>= 4; }
            return int256((c * 200 + n) / (2 * n) * 100);
        }
    }

    function _recent(uint256 l, uint256 t) private pure returns (int256 n) { unchecked { while (l != 0 && t - (l & 0xffff) <= 120) { ++n; l >>= 16; } return n * 100; } }
}
