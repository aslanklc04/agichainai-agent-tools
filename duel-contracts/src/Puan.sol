// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
/// Scores for the six duel games. Pure arithmetic: problem from the seed, score from the answer.
/// Answers are bytes: one byte per number; 0 separates routes and machines.
library Puan {
    error Bad();
    // 16 numbers of 16 bits per hash
    function _n(bytes32 seed, uint256 i, uint256[] memory c) private pure returns (uint256) {
        uint256 w = i >> 4;
        if (c[0] != w + 1) { c[0] = w + 1; c[1] = uint256(keccak256(abi.encodePacked(seed, w))); }
        return (c[1] >> ((i & 15) << 4)) & 0xffff;
    }
    function score(uint8 game, bytes32 seed, bytes calldata a) internal pure returns (uint256 s, bool lower) {
        if (game == 0) return (routes(seed, a), true);
        if (game == 1) return (packing(seed, a), false);
        if (game == 2) return (jobs(seed, a), true);
        if (game == 3) return (teams(seed, a), false);
        if (game == 4) return (balance(seed, a), true);
        if (game == 5) return (seating(seed, a), true);
        revert Bad();
    }
    function lowerWins(uint8 game) internal pure returns (bool) { return game == 0 || game == 2 || game > 3; }
    function routes(bytes32 seed, bytes calldata a) internal pure returns (uint256 m) {
        uint256[] memory c = new uint256[](2); uint256[] memory x = new uint256[](81); uint256[] memory y = new uint256[](81); uint256[] memory l = new uint256[](81);
        x[0] = 5000; y[0] = 5000;
        for (uint256 i = 1; i < 81; i++) { x[i] = _n(seed, i * 3 - 3, c) % 10001; y[i] = _n(seed, i * 3 - 2, c) % 10001; l[i] = 1 + _n(seed, i * 3 - 1, c) % 9; }
        uint256 g; uint256 load; uint256 p; uint256 cnt;
        if (a.length > 160) revert Bad();
        for (uint256 i = 0; i <= a.length; i++) {
            uint256 k = i == a.length ? 0 : uint8(a[i]);
            if (k > 80) revert Bad();
            if (k == 0) load = 0;
            else { if (g >> k & 1 == 1) revert Bad(); g |= 1 << k; cnt++; load += l[k]; if (load > 60) revert Bad(); }
            uint256 dx = x[p] > x[k] ? x[p] - x[k] : x[k] - x[p]; uint256 dy = y[p] > y[k] ? y[p] - y[k] : y[k] - y[p];
            m += (_sqrt(4 * (dx * dx + dy * dy)) + 1) / 2; p = k;
        }
        if (cnt != 80) revert Bad();
    }
    function packing(bytes32 seed, bytes calldata a) internal pure returns (uint256 v) {
        uint256[] memory c = new uint256[](2); uint256[5] memory top; uint256[5] memory sum; uint256 mask;
        if (a.length == 0 || a.length > 100) revert Bad();
        for (uint256 i = 0; i < a.length; i++) { uint256 k = uint8(a[i]); if (k == 0 || k > 100 || mask >> k & 1 == 1) revert Bad(); mask |= 1 << k; }
        for (uint256 i = 1; i < 101; i++) {
            bool in_ = mask >> i & 1 == 1; uint256 t; uint256 b = (i - 1) * 6;
            for (uint256 j = 0; j < 5; j++) { uint256 q = 20 + _n(seed, b + j, c) % 980; top[j] += q; t += q; if (in_) sum[j] += q; }
            uint256 e = _n(seed, b + 5, c) % 301; if (in_) v += t / 5 + e;
        }
        for (uint256 j = 0; j < 5; j++) if (sum[j] > top[j] / 2) revert Bad();
    }
    function jobs(bytes32 seed, bytes calldata a) internal pure returns (uint256 p) {
        uint256[] memory c = new uint256[](2); uint256 g; uint256 z; uint256 machines = 1;
        if (a.length != 53) revert Bad(); // 50 jobs and 3 separators
        for (uint256 i = 0; i < 53; i++) {
            uint256 k = uint8(a[i]); if (k == 0) { z = 0; machines++; continue; }
            if (k > 50 || g >> k & 1 == 1) revert Bad(); g |= 1 << k; uint256 b = (k - 1) * 3;
            uint256 s = 5 + _n(seed, b, c) % 96; z += s; uint256 d = s + _n(seed, b + 1, c) % 421;
            if (z > d) p += (z - d) * (1 + _n(seed, b + 2, c) % 9);
        }
        if (machines != 4) revert Bad();
    }
    /// Every pair has points with chance 1/5, from -40 to 99. 5,000,000 is added so that the score is never negative.
    function teams(bytes32 seed, bytes calldata a) internal pure returns (uint256 v) {
        uint256 mask; if (a.length > 80) revert Bad();
        for (uint256 i = 0; i < a.length; i++) { uint256 k = uint8(a[i]); if (k == 0 || k > 80 || mask >> k & 1 == 1) revert Bad(); mask |= 1 << k; }
        v = 5_000_000; uint256 n; uint256 w;
        unchecked { for (uint256 i = 1; i < 80; i++) { uint256 mi = mask >> i & 1; for (uint256 j = i + 1; j < 81; j++) {
            if (n & 15 == 0) w = uint256(keccak256(abi.encodePacked(seed, n >> 4)));
            uint256 r = w & 0xffff; w >>= 16; n++;
            if (r % 5 == 0 && mi != (mask >> j & 1)) v = v + (r / 5) % 140 - 40;
        } } }
    }
    /// 100 numbers of 120 bits; the list is one side, all others are the other side. Score: difference of the two sums.
    function balance(bytes32 seed, bytes calldata a) internal pure returns (uint256) {
        uint256 mask; uint256 x; uint256 y; if (a.length > 100) revert Bad();
        for (uint256 i = 0; i < a.length; i++) { uint256 k = uint8(a[i]); if (k == 0 || k > 100 || mask >> k & 1 == 1) revert Bad(); mask |= 1 << k; }
        for (uint256 i = 0; i < 50; i++) {
            uint256 w = uint256(keccak256(abi.encodePacked(seed, i))); uint256 u = w & ((1 << 120) - 1); uint256 v = (w >> 128) & ((1 << 120) - 1);
            if (mask >> (2 * i + 1) & 1 == 1) x += u; else y += u;
            if (mask >> (2 * i + 2) & 1 == 1) x += v; else y += v;
        }
        return x > y ? x - y : y - x;
    }
    /// 60 teams and 60 rooms. a[i] is the room of team i + 1. Score: contacts of each pair of teams times the way between their rooms.
    function seating(bytes32 seed, bytes calldata a) internal pure returns (uint256 s) {
        uint256[] memory c = new uint256[](2); uint256[] memory x = new uint256[](60); uint256[] memory y = new uint256[](60); uint256 mask;
        if (a.length != 60) revert Bad();
        for (uint256 i = 0; i < 60; i++) { uint256 k = uint8(a[i]); if (k == 0 || k > 60 || mask >> k & 1 == 1) revert Bad(); mask |= 1 << k; x[i] = _n(seed, 2 * k - 2, c) % 101; y[i] = _n(seed, 2 * k - 1, c) % 101; }
        uint256 n = 128; uint256 w;
        unchecked { for (uint256 i = 0; i < 59; i++) { uint256 xi = x[i]; uint256 yi = y[i]; for (uint256 j = i + 1; j < 60; j++) {
            if (n & 15 == 0) w = uint256(keccak256(abi.encodePacked(seed, n >> 4)));
            uint256 f = (w & 0xffff) % 10; w >>= 16; n++;
            if (f != 0) { uint256 xj = x[j]; uint256 yj = y[j]; s += f * ((xi > xj ? xi - xj : xj - xi) + (yi > yj ? yi - yj : yj - yi)); }
        } } }
    }
    function _sqrt(uint256 a) private pure returns (uint256 r) { if (a == 0) return 0; r = 1 << 15; unchecked { for (uint256 i = 0; i < 20; i++) { uint256 q = (r + a / r) >> 1; if (q == r) break; if (q > r && i > 0) break; r = q; } while (r * r > a) r--; while ((r + 1) * (r + 1) <= a) r++; } }
}
