// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {Test} from "../lib/forge-std/src/Test.sol";
import {Duel} from "../src/Duel.sol";
import {DuelFactory} from "../src/DuelFactory.sol";

contract Kapali { receive() external payable { revert("no"); } function yap(address t, bytes calldata d) external payable returns (bytes memory r) { bool ok; (ok, r) = t.call{value: msg.value}(d); require(ok, "yap"); } }
contract Sarmal { // para gelince yeniden girmeye çalışır
    uint256 public n; address public hedef;
    receive() external payable { n++; (bool x, ) = hedef.call(abi.encodeCall(Duel.finish, ())); (bool y, ) = hedef.call(abi.encodeCall(Duel.withdraw, (address(this)))); (bool z, ) = hedef.call(abi.encodeCall(Duel.cancel, ())); require(!x && !y && !z, "girdi"); }
    function yap(address t, bytes calldata d) external payable returns (bytes memory r) { hedef = t; bool ok; (ok, r) = t.call{value: msg.value}(d); require(ok, "yap"); }
    function ayarla(address h) external { hedef = h; }
}

contract DuelTest is Test {
    DuelFactory F; address A = makeAddr("A"); address B = makeAddr("B"); address C = makeAddr("C"); address U = makeAddr("fee");
    uint256 constant S = 0.05 ether; bytes32 constant SA = keccak256("a"); bytes32 constant SB = keccak256("b");
    uint64 constant ROUND = 9337227; uint256 constant T0 = 1727521075 + (uint256(ROUND) - 1) * 3 - 61; // ikinci sır bu anda açılırsa tur ROUND olur
    bytes constant SIG = hex"01d65d6128f4b2df3d08de85543d8efe06b0281d0770246ae3672e8ddd3efda0269373123458f0b5c0073eeed1c816a06809e127421513e34ee07df6987910b3";
    function setUp() public { vm.warp(T0 - 100); F = new DuelFactory(U); vm.deal(A, 10 ether); vm.deal(B, 10 ether); vm.deal(C, 10 ether); }
    function hs(address w, bytes32 s) internal pure returns (bytes32) { return keccak256(abi.encode(w, s)); }
    function ha(address w, bytes memory x) internal pure returns (bytes32) { return keccak256(abi.encode(w, bytes32("tuz"), x)); }
    function ac(uint8 g) internal returns (Duel d) { vm.prank(A); d = Duel(F.open{value: S}(g, false, address(0), A, hs(A, SA))); }
    function kabul(uint8 g) internal returns (Duel d) { d = ac(g); vm.prank(B); F.accept{value: S}(address(d), B, hs(B, SB)); }
    function sirlar(uint8 g) internal returns (Duel d) { d = kabul(g); vm.warp(T0); vm.prank(A); d.revealSecret(SA); vm.prank(B); d.revealSecret(SB); }
    function soru(uint8 g) internal returns (Duel d) { d = sirlar(g); d.beacon(SIG); }
    function iyi(uint8 g, uint256 n) internal pure returns (bytes memory x) {
        if (g == 0) { x = new bytes(159); for (uint256 i = 0; i < 80; i++) x[2 * i] = bytes1(uint8((i + n) % 80 + 1)); } // her durak ayrı tur
        else if (g == 1) { x = new bytes(3); for (uint256 i = 0; i < 3; i++) x[i] = bytes1(uint8(i + 1 + n)); }
        else if (g == 2) { x = new bytes(53); uint256 k = 1; for (uint256 i = 0; i < 53; i++) x[i] = i == 13 || i == 27 || i == 40 ? bytes1(0) : bytes1(uint8((k++ + n) % 50 + 1)); }
        else if (g == 5) { x = new bytes(60); for (uint256 i = 0; i < 60; i++) x[i] = bytes1(uint8((i + n) % 60 + 1)); }
        else { x = new bytes(10); for (uint256 i = 0; i < 10; i++) x[i] = bytes1(uint8(i + 1 + n)); }
    }
    function test_TamDuello() public {
        for (uint8 g = 0; g < 6; g++) {
            uint256 a0 = A.balance; uint256 b0 = B.balance; uint256 u0 = U.balance; vm.warp(T0 - 100);
            Duel d = soru(g); assertEq(d.round(), ROUND); assertTrue(d.seed() != 0);
            bytes memory x = iyi(g, 0); bytes memory y = iyi(g, 7);
            vm.prank(A); d.commitAnswer(ha(A, x)); vm.prank(B); d.commitAnswer(ha(B, y)); assertEq(uint8(d.phase()), uint8(Duel.Phase.Reveal));
            vm.prank(A); d.revealAnswer(x, "tuz"); uint256 gz = gasleft(); vm.prank(B); d.revealAnswer(y, "tuz"); emit log_named_uint("son cevap gaz", gz - gasleft());
            (uint256 sx, bool lo) = d.scoreOf(g, d.seed(), x); (uint256 sy, ) = d.scoreOf(g, d.seed(), y);
            assertEq(address(d).balance, 0); assertEq(uint8(d.phase()), uint8(Duel.Phase.Done));
            if (sx == sy) { assertEq(A.balance, a0); assertEq(B.balance, b0); assertEq(U.balance, u0); }
            else { bool aw = lo ? sx < sy : sx > sy; assertEq(d.winner(), aw ? A : B); assertEq(A.balance, aw ? a0 + S * 6 / 10 : a0 - S); assertEq(B.balance, aw ? b0 - S : b0 + S * 6 / 10); assertEq(U.balance, u0 + S * 4 / 10); }
        }
    }
    function test_GeriAlma() public {
        Duel d = ac(1); vm.expectRevert(Duel.NotAllowed.selector); vm.prank(C); d.cancel(); vm.prank(A); d.cancel(); assertEq(A.balance, 10 ether);
        vm.expectRevert(Duel.WrongPhase.selector); vm.prank(A); d.cancel(); vm.expectRevert(Duel.WrongPhase.selector); vm.prank(B); F.accept{value: S}(address(d), B, hs(B, SB));
        d = kabul(1); vm.expectRevert(Duel.WrongPhase.selector); vm.prank(A); d.cancel(); vm.expectRevert(Duel.WrongPhase.selector); vm.prank(C); F.accept{value: S}(address(d), C, hs(C, SB)); assertEq(address(d).balance, 2 * S, unicode"para kilitli");
    }
    function test_SirVermeyenIade() public { Duel d = kabul(1); vm.prank(B); d.revealSecret(SB); vm.expectRevert(Duel.TooEarly.selector); d.finish(); vm.warp(d.deadline() + 1); vm.expectRevert(Duel.WrongPhase.selector); vm.prank(A); d.revealSecret(SA); d.finish(); assertEq(A.balance, 10 ether); assertEq(B.balance, 10 ether); assertEq(U.balance, 0); vm.expectRevert(Duel.TooEarly.selector); d.finish(); }
    function test_CevapVermeyenKaybeder() public {
        Duel d = soru(1); bytes memory x = iyi(1, 0); vm.prank(A); d.commitAnswer(ha(A, x)); vm.expectRevert(Duel.WrongPhase.selector); vm.prank(A); d.revealAnswer(x, "tuz");
        vm.warp(d.deadline() + 1); vm.expectRevert(Duel.TooEarly.selector); d.finish(); vm.expectRevert(Duel.WrongPhase.selector); vm.prank(B); d.commitAnswer(ha(B, x));
        vm.prank(A); d.revealAnswer(x, "tuz"); assertEq(A.balance, 10 ether + S * 6 / 10); assertEq(address(d).balance, 0);
    }
    function test_AcmayanKaybeder() public { Duel d = soru(1); bytes memory x = iyi(1, 0); vm.prank(A); d.commitAnswer(ha(A, x)); vm.prank(B); d.commitAnswer(ha(B, x)); vm.prank(B); d.revealAnswer(x, "tuz"); vm.expectRevert(Duel.TooEarly.selector); d.finish(); vm.warp(d.deadline() + 1); vm.expectRevert(Duel.WrongPhase.selector); vm.prank(A); d.revealAnswer(x, "tuz"); vm.prank(C); d.finish(); assertEq(d.winner(), B); assertEq(B.balance, 10 ether + S * 6 / 10); }
    function test_KimseCevaplamazsaIade() public { Duel d = soru(1); vm.warp(d.deadline() + 1); d.finish(); assertEq(A.balance, 10 ether); assertEq(B.balance, 10 ether); }
    function test_DrandDurursaIade() public { Duel d = sirlar(1); bytes memory x = iyi(1, 0); vm.prank(A); d.commitAnswer(ha(A, x)); vm.prank(B); d.commitAnswer(ha(B, x)); vm.expectRevert(Duel.TooEarly.selector); vm.prank(A); d.revealAnswer(x, "tuz"); vm.warp(d.deadline() + 1); d.finish(); assertEq(A.balance, 10 ether); assertEq(B.balance, 10 ether); }
    function test_EsitPuanIade() public { Duel d = soru(3); bytes memory x = iyi(3, 0); vm.prank(A); d.commitAnswer(ha(A, x)); vm.prank(B); d.commitAnswer(ha(B, x)); vm.prank(A); d.revealAnswer(x, "tuz"); vm.prank(B); d.revealAnswer(x, "tuz"); assertEq(A.balance, 10 ether); assertEq(B.balance, 10 ether); assertEq(U.balance, 0); assertEq(d.winner(), address(0)); }
    function test_GecersizCevapSayilmaz() public { Duel d = soru(1); bytes memory k = hex"0101"; bytes memory x = iyi(1, 0); vm.prank(A); d.commitAnswer(ha(A, k)); vm.prank(B); d.commitAnswer(ha(B, x)); vm.expectRevert(); vm.prank(A); d.revealAnswer(k, "tuz"); vm.expectRevert(Duel.WrongHash.selector); vm.prank(A); d.revealAnswer(x, "tuz"); vm.prank(B); d.revealAnswer(x, "tuz"); vm.warp(d.deadline() + 1); d.finish(); assertEq(d.winner(), B); }
    function test_KopyaCekilemez() public {
        vm.prank(A); Duel d = Duel(F.open{value: S}(1, false, address(0), A, hs(A, SA))); vm.prank(B); F.accept{value: S}(address(d), B, hs(A, SA)); // özeti kopyalar
        vm.warp(T0); vm.prank(A); d.revealSecret(SA); vm.expectRevert(Duel.WrongHash.selector); vm.prank(B); d.revealSecret(SA);
        d = soru2(); bytes memory x = iyi(1, 0); vm.prank(A); d.commitAnswer(ha(A, x)); vm.prank(B); d.commitAnswer(ha(A, x)); vm.prank(A); d.revealAnswer(x, "tuz"); vm.expectRevert(Duel.WrongHash.selector); vm.prank(B); d.revealAnswer(x, "tuz");
    }
    function soru2() internal returns (Duel d) { d = kabul(1); vm.warp(T0); vm.prank(B); d.revealSecret(SB); vm.prank(A); d.revealSecret(SA); d.beacon(SIG); }
    function test_Yabancilar() public {
        Duel d = soru(1); vm.startPrank(C); vm.expectRevert(Duel.NotAllowed.selector); d.commitAnswer("x"); vm.expectRevert(Duel.NotAllowed.selector); d.revealSecret(SA); vm.expectRevert(Duel.NotAllowed.selector); d.revealAnswer("", ""); vm.expectRevert(Duel.NothingOwed.selector); d.withdraw(C); vm.expectRevert(Duel.NotAllowed.selector); d.open(C, address(0), 1, false, C, "x"); vm.expectRevert(Duel.NotAllowed.selector); d.accept(C, C, "x");
        Duel I = F.implementation(); vm.expectRevert(Duel.NotAllowed.selector); I.open(C, address(0), 1, false, C, "x"); vm.expectRevert(Duel.TooEarly.selector); I.finish(); vm.expectRevert(DuelFactory.UnknownDuel.selector); F.accept{value: S}(address(I), C, "x"); (bool ok, ) = address(F).call{value: 1}(""); assertFalse(ok, "factory takes no ETH"); vm.stopPrank();
        vm.startPrank(A); d.commitAnswer("x"); vm.expectRevert(Duel.AlreadyDone.selector); d.commitAnswer("y"); vm.expectRevert(Duel.WrongPhase.selector); d.revealSecret(SA); vm.stopPrank();
    }
    function test_SahteRastgeleSayi() public {
        Duel d = sirlar(1); bytes memory s = SIG; s[63] = bytes1(uint8(s[63]) ^ 1); vm.expectRevert(Duel.BadBeacon.selector); d.beacon(s); vm.expectRevert(Duel.BadBeacon.selector); d.beacon(new bytes(64)); vm.expectRevert(Duel.BadBeacon.selector); d.beacon(hex"01"); vm.expectRevert(Duel.BadBeacon.selector); d.beacon(abi.encode(uint256(1), uint256(2)));
        uint256 p = 21888242871839275222246405745257275088696311157297823662689037894645226208583; (uint256 x, uint256 y) = abi.decode(SIG, (uint256, uint256)); vm.expectRevert(Duel.BadBeacon.selector); d.beacon(abi.encode(x, p - y)); vm.expectRevert(Duel.BadBeacon.selector); d.beacon(abi.encode(x + p, y)); vm.expectRevert(Duel.BadBeacon.selector); d.beacon(abi.encode(x, y + p));
        d.beacon(SIG); vm.expectRevert(Duel.AlreadyDone.selector); d.beacon(SIG);
        vm.warp(T0 - 100); d = kabul(1); vm.warp(T0 + 3); vm.prank(A); d.revealSecret(SA); vm.prank(B); d.revealSecret(SB); assertEq(d.round(), ROUND + 1); vm.expectRevert(Duel.BadBeacon.selector); d.beacon(SIG);
    }
    function test_TurHepGelecekte(uint32 dt) public { vm.warp(T0 - 100); Duel d = kabul(1); vm.warp(T0 - 100 + uint256(dt) % 250000); vm.prank(A); d.revealSecret(SA); vm.prank(B); d.revealSecret(SB); uint256 t = 1727521075 + (uint256(d.round()) - 1) * 3; assertGt(t, vm.getBlockTimestamp() + 60); assertLe(t, vm.getBlockTimestamp() + 64); }
    function test_OzelRakipVeSinirlar() public {
        vm.startPrank(A); vm.expectRevert(DuelFactory.BadStake.selector); F.open{value: 0.0004 ether}(1, false, address(0), A, "x"); vm.expectRevert(DuelFactory.BadStake.selector); F.open{value: 0.0651 ether}(1, false, address(0), A, "x"); vm.expectRevert(DuelFactory.BadGame.selector); F.open{value: S}(6, false, address(0), A, "x"); vm.expectRevert(DuelFactory.BadGame.selector); F.open{value: S}(1, false, A, A, "x"); vm.expectRevert(DuelFactory.BadGame.selector); F.open{value: S}(1, false, address(0), A, 0);
        Duel d = Duel(F.open{value: S}(1, false, B, A, hs(A, SA))); vm.expectRevert(Duel.NotAllowed.selector); F.accept{value: S}(address(d), A, "x"); vm.stopPrank(); vm.expectRevert(Duel.NotAllowed.selector); vm.prank(C); F.accept{value: S}(address(d), C, "x"); vm.expectRevert(Duel.NotAllowed.selector); vm.prank(B); F.accept{value: S - 1}(address(d), B, "x"); vm.prank(B); F.accept{value: S}(address(d), B, hs(B, SB)); assertEq(F.count(), 1); assertEq(address(F).balance, 0);
    }
    function test_ParayiReddedenBaskasiniEngelleyemez() public {
        Kapali k = new Kapali(); vm.deal(address(this), 1 ether); Duel d = ac(1); k.yap{value: S}(address(F), abi.encodeCall(F.accept, (address(d), address(k), hs(address(k), SB)))); vm.warp(d.deadline() + 1); d.finish(); assertEq(A.balance, 10 ether); assertEq(d.owed(address(k)), S); assertEq(address(d).balance, S); vm.expectRevert(Duel.NothingOwed.selector); vm.prank(A); d.withdraw(A); k.yap(address(d), abi.encodeCall(Duel.withdraw, (C))); assertEq(C.balance, 10 ether + S); assertEq(address(d).balance, 0); vm.expectRevert(bytes("yap")); k.yap(address(d), abi.encodeCall(Duel.withdraw, (C)));
    }
    function test_YenidenGirisYok() public { Sarmal k = new Sarmal(); vm.deal(address(this), 1 ether); Duel d = ac(1); k.yap{value: S}(address(F), abi.encodeCall(F.accept, (address(d), address(k), hs(address(k), SB)))); k.ayarla(address(d)); vm.warp(d.deadline() + 1); d.finish(); uint256 toplam = address(k).balance + d.owed(address(k)); assertEq(toplam, S); assertEq(A.balance, 10 ether); assertEq(address(d).balance, d.owed(address(k))); }

    function test_KendiyleOynayamaz() public { Duel d = ac(1); vm.expectRevert(Duel.NotAllowed.selector); vm.prank(A); F.accept{value: S}(address(d), A, hs(A, SB)); }
    function test_BekleyenParaBirKezCekilir() public {
        Kapali k = new Kapali(); Kapali m = new Kapali(); vm.deal(address(this), 1 ether); Duel d = Duel(abi.decode(k.yap{value: S}(address(F), abi.encodeCall(F.open, (1, false, address(0), address(k), "x"))), (address))); m.yap{value: S}(address(F), abi.encodeCall(F.accept, (address(d), address(m), "y"))); vm.warp(d.deadline() + 1); d.finish();
        assertEq(d.owed(address(k)), S); assertEq(d.owed(address(m)), S); k.yap(address(d), abi.encodeCall(Duel.withdraw, (C))); vm.expectRevert(bytes("yap")); k.yap(address(d), abi.encodeCall(Duel.withdraw, (C))); assertEq(address(d).balance, S); m.yap(address(d), abi.encodeCall(Duel.withdraw, (C))); assertEq(C.balance, 10 ether + 2 * S);
    }

    /// Rastgele hamleler: para hiçbir sırada kaybolmaz, yabancıya gitmez, sonunda hep dağılır.
    function testFuzz_ParaKaybolmaz(uint256 r, uint8 g, bool hz) public {
        g = g % 6; vm.warp(T0 - 100); address[3] memory P = [A, B, C]; address[3] memory Q = [makeAddr("PA"), makeAddr("PB"), makeAddr("PC")]; bytes memory x = iyi(g, 0); bytes memory y = iyi(g, 5);
        vm.prank(A); Duel d = Duel(F.open{value: S}(g, hz, address(0), Q[0], hs(A, SA)));
        for (uint256 i = 0; i < 60; i++) {
            r = uint256(keccak256(abi.encode(r, i))); uint256 k = (r >> 8) % 3; address p = P[k]; uint256 h = r % 12; bytes memory z = (r >> 40) % 8 == 0 ? bytes(hex"0101") : p == A ? x : y; vm.prank(p);
            if (h == 0) try F.accept{value: S}(address(d), Q[k], hs(p, p == A ? SA : SB)) {} catch {}
            else if (h == 1 && (r >> 16) % 6 == 0) try d.cancel() {} catch {}
            else if (h < 5) try d.revealSecret(p == A ? SA : SB) {} catch {}
            else if (h < 7) try d.commitAnswer(ha(p, z)) {} catch {}
            else if (h < 9) try d.revealAnswer(z, "tuz") {} catch {}
            else if (h == 9) try d.finish() {} catch {}
            else if (h == 10) { if (d.round() != 0 && d.seed() == 0) vm.store(address(d), bytes32(uint256(SEED_SLOT)), keccak256(abi.encode(r))); }
            else vm.warp(vm.getBlockTimestamp() + ((r >> 24) % 5 == 0 ? 40 hours : hz ? 6 minutes : 1 hours));
            assertEq(A.balance + B.balance + C.balance + U.balance + Q[0].balance + Q[1].balance + Q[2].balance + address(d).balance, 30 ether);
            if (d.info().closed) assertEq(address(d).balance, 0); else assertEq(address(d).balance, d.b() == address(0) ? S : 2 * S);
        }
        vm.warp(vm.getBlockTimestamp() + 400 hours); if (!d.info().closed) { if (d.b() == address(0)) { vm.prank(A); d.cancel(); } else d.finish(); }
        assertEq(address(d).balance, 0); assertEq(A.balance, 10 ether - S, "players' own wallets get nothing"); address w = d.winner(); address b = d.b(); address qb = b == B ? Q[1] : Q[2];
        if (b == address(0)) { assertEq(Q[0].balance, S); return; } assertEq(b.balance, 10 ether - S);
        if (w == address(0)) { assertEq(Q[0].balance, S); assertEq(qb.balance, S); assertEq(U.balance, 0); return; }
        address qw = w == A ? Q[0] : qb; address ql = w == A ? qb : Q[0]; bool kacti = hz && d.answerHash(w == A ? b : A) == 0;
        if (kacti) { assertEq(qw.balance, S * 12 / 10); assertEq(ql.balance, S * 8 / 10); assertEq(U.balance, 0); } else { assertEq(qw.balance, S * 16 / 10); assertEq(ql.balance, 0); assertEq(U.balance, S * 4 / 10); }
    }
    function hizli(address pa, address pb) internal returns (Duel d) { vm.prank(A); d = Duel(F.open{value: S}(4, true, address(0), pa, hs(A, SA))); vm.prank(B); F.accept{value: S}(address(d), pb, hs(B, SB)); vm.warp(T0); vm.prank(A); d.revealSecret(SA); vm.prank(B); d.revealSecret(SB); d.beacon(SIG); }
    function test_HizliKacanYuzde20Oder() public {
        Duel d = hizli(A, B); assertEq(d.deadline(), T0 + 61 + 30 minutes); bytes memory x = hex"0102"; vm.prank(A); d.commitAnswer(ha(A, x)); vm.warp(d.deadline() + 1); vm.expectRevert(Duel.WrongPhase.selector); vm.prank(B); d.commitAnswer(ha(B, x)); vm.warp(d.deadline() + 71 hours); vm.prank(A); d.revealAnswer(x, "tuz");
        assertEq(A.balance, 10 ether + S / 5); assertEq(B.balance, 10 ether - S / 5); assertEq(U.balance, 0); assertEq(address(d).balance, 0);
    }
    function test_HizliCevabiAcmayanHepsiniKaybeder() public { Duel d = hizli(A, B); bytes memory x = hex"0102"; vm.prank(A); d.commitAnswer(ha(A, x)); vm.prank(B); d.commitAnswer(ha(B, x)); assertEq(d.deadline(), vm.getBlockTimestamp() + 72 hours); vm.prank(A); d.revealAnswer(x, "tuz"); vm.warp(d.deadline()); vm.expectRevert(Duel.TooEarly.selector); d.finish(); vm.warp(d.deadline() + 1); d.finish(); assertEq(A.balance, 10 ether + S * 6 / 10); assertEq(U.balance, S * 4 / 10); }
    function test_HizliBosTaahhutKazandirmaz() public { Duel d = hizli(A, B); vm.prank(A); d.commitAnswer("cop"); vm.warp(d.deadline() + 73 hours); d.finish(); assertEq(A.balance, 10 ether); assertEq(B.balance, 10 ether); }
    function test_CalinanAnahtarParayiAlamaz() public { // hirsiz A'nin anahtariyla her seyi dener; para yine A'nin guvenli adresine gider
        address kasa = makeAddr("kasa"); Duel d = hizli(kasa, B); bytes memory x = hex"0102"; vm.startPrank(A); d.commitAnswer(ha(A, x)); vm.expectRevert(Duel.WrongPhase.selector); d.cancel(); vm.expectRevert(Duel.NothingOwed.selector); d.withdraw(C); vm.stopPrank(); vm.warp(d.deadline() + 1); vm.prank(A); d.revealAnswer(x, "tuz"); assertEq(kasa.balance, S * 12 / 10); assertEq(A.balance, 10 ether - S);
    }
    function test_GecersizOdemeAdresi() public { address[4] memory K = [address(0), address(F), address(F.implementation()), address(F.WETH())]; for (uint256 i = 0; i < 4; i++) { vm.expectRevert(DuelFactory.BadPayTo.selector); vm.prank(A); F.open{value: S}(1, false, address(0), K[i], "x"); } Duel d = ac(1); vm.expectRevert(DuelFactory.BadPayTo.selector); vm.prank(B); F.accept{value: S}(address(d), address(d), "x"); }
    uint256 constant SEED_SLOT = 11;
    function test_SeedYeri() public { Duel d = soru(1); assertEq(vm.load(address(d), bytes32(SEED_SLOT)), d.seed()); assertTrue(d.seed() != 0); }
}
