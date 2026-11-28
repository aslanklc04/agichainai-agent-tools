// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// Çıkış simülasyonu: bu bayt kodu eth_call içinde state override ile İZLENEN CÜZDANIN adresine konur.
// Böylece satış, tokeni gerçekten tutan adresten yapılır: kara liste, cüzdana özel vergi, max-tx ve
// "alımdan sonra vergi yükseltme" tuzakları gerçek sahibe uygulandığı gibi ölçülür. Asla dağıtılmaz.

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
}

interface IPair {
    function token0() external view returns (address);
    function getReserves() external view returns (uint112, uint112, uint32);
    function swap(uint256, uint256, address, bytes calldata) external;
}

interface IAeroPool {
    function getAmountOut(uint256 amountIn, address tokenIn) external view returns (uint256);
}

contract CikisSim {
    struct Sonuc {
        bool ok;               // satış tamamlandı ve WETH geldi
        uint256 bakiye;        // cüzdanın token bakiyesi
        uint256 gonderilen;    // satılmaya çalışılan miktar
        uint256 havuzaUlasan;  // havuzun gerçekten aldığı (vergi sonrası)
        uint256 spotWeth;      // spot fiyattan değer (fiyat etkisi yok)
        uint256 beklenenWeth;  // vergisiz, fiyat etkili beklenen WETH
        uint256 gelenWeth;     // gerçekte gelen WETH
        string hata;
    }

    function _out(address pair, bool aero, address tokenIn, uint256 amountIn, uint256 rIn, uint256 rOut) internal view returns (uint256) {
        if (aero) {
            try IAeroPool(pair).getAmountOut(amountIn, tokenIn) returns (uint256 o) { return o; } catch {}
        }
        uint256 f = amountIn * 997;
        return (f * rOut) / (rIn * 1000 + f);
    }

    /// miktar = 0 ise bakiyenin tamamı satılır.
    function cik(address pair, address token, address weth, bool aero, uint256 miktar) external returns (Sonuc memory s) {
        s.bakiye = IERC20(token).balanceOf(address(this));
        s.gonderilen = miktar == 0 || miktar > s.bakiye ? s.bakiye : miktar;
        if (s.gonderilen == 0) { s.hata = "no balance"; return s; }
        bool t0 = IPair(pair).token0() == token;
        (uint112 a, uint112 b, ) = IPair(pair).getReserves();
        (uint256 rT, uint256 rW) = t0 ? (uint256(a), uint256(b)) : (uint256(b), uint256(a));
        if (rT == 0 || rW == 0) { s.hata = "empty pool"; return s; }
        s.spotWeth = (s.gonderilen * rW) / rT;
        s.beklenenWeth = _out(pair, aero, token, s.gonderilen, rT, rW);

        uint256 havuzOnce = IERC20(token).balanceOf(pair);
        try IERC20(token).transfer(pair, s.gonderilen) returns (bool) {} catch Error(string memory r) {
            s.hata = string.concat("transfer: ", r); return s;
        } catch { s.hata = "transfer reverted"; return s; }
        s.havuzaUlasan = IERC20(token).balanceOf(pair) - havuzOnce;
        uint256 girdi = IERC20(token).balanceOf(pair) - rT;
        uint256 cikis = _out(pair, aero, token, girdi, rT, rW);
        if (cikis == 0) { s.hata = "sell output 0"; return s; }
        uint256 wOnce = IERC20(weth).balanceOf(address(this));
        try IPair(pair).swap(t0 ? 0 : cikis, t0 ? cikis : 0, address(this), new bytes(0)) {
            s.gelenWeth = IERC20(weth).balanceOf(address(this)) - wOnce;
            s.ok = s.gelenWeth > 0;
        } catch Error(string memory r) { s.hata = string.concat("swap: ", r); }
          catch { s.hata = "swap reverted"; }
    }
}
