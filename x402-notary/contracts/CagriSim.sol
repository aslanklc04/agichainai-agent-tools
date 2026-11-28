// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// İmza öncesi işlem simülasyonu: bu bayt kodu eth_call içinde state override ile İMZALAYACAK CÜZDANIN
// adresine konur ve işlemi o adresten yapar (msg.sender = cüzdan). Önce ve sonra ETH ve verilen tokenlerin
// bakiyelerini okuyup farkı döndürür. Asla dağıtılmaz; zincire hiçbir şey gönderilmez.
contract CagriSim {
    struct Sonuc {
        bool ok;            // hedef çağrı geri çevrilmedi
        bytes geri;         // dönüş verisi ya da geri çevirme sebebi
        uint256 gaz;        // yaklaşık gaz
        int256[] farklar;   // [0] = ETH, [i+1] = tokenler[i]
    }

    function _bakiye(address t) internal view returns (uint256 b) {
        (bool k, bytes memory r) = t.staticcall(abi.encodeWithSelector(0x70a08231, address(this)));
        if (k && r.length >= 32) b = abi.decode(r, (uint256));
    }

    function dene(address hedef, uint256 deger, bytes calldata veri, address[] calldata tokenler) external returns (Sonuc memory s) {
        uint256 n = tokenler.length;
        uint256[] memory once = new uint256[](n + 1);
        once[0] = address(this).balance;
        for (uint256 i; i < n; ++i) once[i + 1] = _bakiye(tokenler[i]);
        uint256 g = gasleft();
        (s.ok, s.geri) = hedef.call{value: deger}(veri);
        s.gaz = g - gasleft();
        s.farklar = new int256[](n + 1);
        s.farklar[0] = int256(address(this).balance) - int256(once[0]);
        for (uint256 i; i < n; ++i) s.farklar[i + 1] = int256(_bakiye(tokenler[i])) - int256(once[i + 1]);
    }

    // Cüzdan bir EOA iken bunları kabul eder; simülasyon onları reddedip yanlış "revert" göstermesin.
    receive() external payable {}
    function onERC721Received(address, address, uint256, bytes calldata) external pure returns (bytes4) { return 0x150b7a02; }
    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external pure returns (bytes4) { return 0xf23a6e61; }
    function onERC1155BatchReceived(address, address, uint256[] calldata, uint256[] calldata, bytes calldata) external pure returns (bytes4) { return 0xbc197c81; }
}
