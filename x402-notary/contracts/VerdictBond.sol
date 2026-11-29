// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title VerdictBond — AGI teminatlı güvenlik kararları (TASLAK, yalnızca yerel test; hukuki görüş olmadan dağıtılmaz)
/// @notice AGIChainAI servis cüzdanının imzaladığı bir karar makbuzu yanlış çıkarsa, makbuz sahibi talep açar;
///         hakem talebi inceleyip havuzdan tavanlı bir ödeme yapar ya da reddeder. Her adım zincirde herkese açıktır.
///         Teminat çekilmek istenirse önce duyurulur ve bekleme süresi dolmadan çekilemez: garanti son anda boşaltılamaz.
contract VerdictBond {
    using SafeERC20 for IERC20;

    IERC20 public immutable agi;
    address public immutable servisImzaci;   // makbuzları imzalayan servis cüzdanı
    address public hakem;                    // talepleri sonuçlandıran adres (çoklu imza önerilir)
    address public operator;                 // teminatı yöneten adres
    uint256 public immutable talepTavani;    // talep başına en yüksek ödeme (AGI, 18 ondalık)
    uint256 public immutable cekmeBeklemesi; // çekme duyurusu ile çekme arasındaki süre (saniye)
    uint256 public immutable talepSuresi;    // makbuzdan sonra talep açılabilecek süre (saniye)

    enum Durum { Yok, Acik, Odendi, Reddedildi }
    struct Talep { address talepEden; uint64 acilis; Durum durum; uint256 odenen; string kanit; }
    mapping(bytes32 => Talep) public talepler; // makbuz özeti → talep (makbuz başına bir talep)

    uint256 public bekleyenCekme;
    uint64 public cekmeZamani;

    event Yatirildi(address indexed kimden, uint256 miktar);
    event TalepAcildi(bytes32 indexed makbuz, address indexed talepEden, string kanit);
    event TalepOdendi(bytes32 indexed makbuz, address indexed alici, uint256 miktar);
    event TalepReddedildi(bytes32 indexed makbuz, string sebep);
    event CekmeDuyuruldu(uint256 miktar, uint64 zaman);
    event Cekildi(uint256 miktar);

    error YetkiYok();
    error GecersizMakbuz();
    error TalepVar();
    error SureDoldu();
    error TalepAcikDegil();
    error TavanAsildi();
    error BeklemeSurmekte();

    constructor(IERC20 _agi, address _servisImzaci, address _hakem, address _operator, uint256 _talepTavani, uint256 _cekmeBeklemesi, uint256 _talepSuresi) {
        agi = _agi; servisImzaci = _servisImzaci; hakem = _hakem; operator = _operator;
        talepTavani = _talepTavani; cekmeBeklemesi = _cekmeBeklemesi; talepSuresi = _talepSuresi;
    }

    /// @notice Herkes teminat havuzuna AGI ekleyebilir.
    function yatir(uint256 miktar) external {
        agi.safeTransferFrom(msg.sender, address(this), miktar);
        emit Yatirildi(msg.sender, miktar);
    }

    /// @notice Havuzda talepler için kullanılabilir teminat (duyurulmuş çekme hariç değil: çekme bekleme süresince de ödeme yapılabilir).
    function havuz() public view returns (uint256) { return agi.balanceOf(address(this)); }

    /// @dev Servisin makbuz imzası: EIP-191 "AGIChainAI verdict receipt\n" + 0x… (66 karakterlik onaltılık özet).
    function makbuzImzacisi(bytes32 makbuz, bytes calldata imza) public pure returns (address) {
        bytes memory mesaj = abi.encodePacked("AGIChainAI verdict receipt\n", _hex(makbuz));
        bytes32 h = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n", _uz(mesaj.length), mesaj));
        if (imza.length != 65) return address(0);
        bytes32 r; bytes32 s; uint8 v;
        assembly { r := calldataload(imza.offset) s := calldataload(add(imza.offset, 32)) v := byte(0, calldataload(add(imza.offset, 64))) }
        if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0) return address(0);
        return ecrecover(h, v, r, s);
    }

    /// @notice Yanlış çıktığı düşünülen imzalı bir karar için talep açar. Makbuz zamanı imzalı gövdede olduğundan
    ///         `makbuzZamani` beyan edilir; hakem gövdeyle karşılaştırır.
    function talepAc(bytes32 makbuz, bytes calldata imza, uint64 makbuzZamani, string calldata kanit) external {
        if (makbuzImzacisi(makbuz, imza) != servisImzaci) revert GecersizMakbuz();
        if (talepler[makbuz].durum != Durum.Yok) revert TalepVar();
        if (block.timestamp > uint256(makbuzZamani) + talepSuresi) revert SureDoldu();
        talepler[makbuz] = Talep(msg.sender, uint64(block.timestamp), Durum.Acik, 0, kanit);
        emit TalepAcildi(makbuz, msg.sender, kanit);
    }

    function talepOde(bytes32 makbuz, uint256 miktar) external {
        if (msg.sender != hakem) revert YetkiYok();
        Talep storage t = talepler[makbuz];
        if (t.durum != Durum.Acik) revert TalepAcikDegil();
        if (miktar > talepTavani) revert TavanAsildi();
        t.durum = Durum.Odendi; t.odenen = miktar;
        agi.safeTransfer(t.talepEden, miktar);
        emit TalepOdendi(makbuz, t.talepEden, miktar);
    }

    function talepReddet(bytes32 makbuz, string calldata sebep) external {
        if (msg.sender != hakem) revert YetkiYok();
        Talep storage t = talepler[makbuz];
        if (t.durum != Durum.Acik) revert TalepAcikDegil();
        t.durum = Durum.Reddedildi;
        emit TalepReddedildi(makbuz, sebep);
    }

    /// @notice Operatör teminat çekmeden önce duyurur; bekleme dolmadan çekemez.
    function cekmeDuyur(uint256 miktar) external {
        if (msg.sender != operator) revert YetkiYok();
        bekleyenCekme = miktar; cekmeZamani = uint64(block.timestamp + cekmeBeklemesi);
        emit CekmeDuyuruldu(miktar, cekmeZamani);
    }

    function cek() external {
        if (msg.sender != operator) revert YetkiYok();
        if (bekleyenCekme == 0 || block.timestamp < cekmeZamani) revert BeklemeSurmekte();
        uint256 m = bekleyenCekme > havuz() ? havuz() : bekleyenCekme;
        bekleyenCekme = 0; cekmeZamani = 0;
        agi.safeTransfer(operator, m);
        emit Cekildi(m);
    }

    function _hex(bytes32 x) internal pure returns (bytes memory o) {
        bytes16 abc = "0123456789abcdef";
        o = new bytes(66); o[0] = "0"; o[1] = "x";
        for (uint256 i; i < 32; ++i) { o[2 + i * 2] = abc[uint8(x[i]) >> 4]; o[3 + i * 2] = abc[uint8(x[i]) & 0x0f]; }
    }

    function _uz(uint256 v) internal pure returns (bytes memory) {
        if (v == 0) return "0";
        uint256 j = v; uint256 len;
        while (j != 0) { len++; j /= 10; }
        bytes memory b = new bytes(len);
        while (v != 0) { len--; b[len] = bytes1(uint8(48 + v % 10)); v /= 10; }
        return b;
    }
}
