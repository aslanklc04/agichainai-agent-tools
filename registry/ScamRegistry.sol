// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface IERC20Kayit {
    function transfer(address, uint256) external returns (bool);
    function transferFrom(address, address, uint256) external returns (bool);
}

/// @title AGIChainAI Scam Registry (draft, not audited, not deployed)
/// @notice An optimistic, bonded registry of addresses reported as scams.
///  - A reporter locks `bond` AGI and points to evidence (victim transaction hashes, kept off-chain at evidenceURI,
///    hashed on-chain). After `challengeWindow` with no challenge, the entry is accepted and Tx Check blocks it.
///  - Anyone can challenge a pending entry, or ask to remove an accepted one, by locking the same bond.
///    The arbiter decides; the loser's bond goes to the winner. Wrong entries stay challengeable for as long as
///    they are listed, because the reporter's bond stays locked while the entry is active.
///  - Revenue sharing: anyone (normally the Tx Check service) can pay a reward in any token to an entry's
///    reporter with `reward`, e.g. a share of the fee for every check the entry blocked.
contract ScamRegistry {
    enum Durum { Yok, Bekliyor, Itiraz, Kabul, KaldirmaItiraz, Reddedildi, Kaldirildi }

    struct Kayit {
        address hedef;          // reported address
        address bildiren;       // reporter (bond owner)
        address itirazci;       // current challenger, if any
        uint8 kategori;         // 1 phishing/drainer, 2 address poisoning, 3 investment/pig-butchering, 4 impersonation, 9 other
        Durum durum;
        uint64 baslangic;       // when the current phase started
        uint64 bitis;           // accepted entries stop counting after this time unless renewed
        bytes32 kanitHash;      // keccak256 of the evidence document
        string kanitURI;        // where the evidence document lives (ipfs://, https://)
    }

    IERC20Kayit public immutable agi;
    uint256 public immutable bond;
    uint64 public immutable challengeWindow;
    uint64 public constant GECERLILIK = 365 days; // stale entries expire: a listing is not forever
    address public arbiter;
    address public yonetici;    // can hand the arbiter role to a court adapter; cannot touch bonds

    Kayit[] public kayitlar;
    mapping(address => uint256) public aktifKayit; // target => id + 1 of the active entry (0 = none)

    event Bildirildi(uint256 indexed id, address indexed hedef, address indexed bildiren, uint8 kategori, bytes32 kanitHash, string kanitURI, bytes32[] kurbanIslemleri);
    event Yenilendi(uint256 indexed id, uint64 bitis);
    event ItirazEdildi(uint256 indexed id, address indexed itirazci, bytes32 gerekceHash);
    event KaldirmaIstendi(uint256 indexed id, address indexed itirazci, bytes32 gerekceHash);
    event Karar(uint256 indexed id, bool kayitDogru, address kazanan);
    event Kesinlesti(uint256 indexed id);
    event GeriCekildi(uint256 indexed id);
    event Odul(uint256 indexed id, address indexed token, address indexed bildiren, uint256 miktar);
    event HakemDegisti(address yeniHakem);

    error GecersizDurum();
    error ZatenListede();
    error SureDolmadi();
    error SureDoldu();
    error YetkiYok();
    error AktarimBasarisiz();
    error KanitGerekli();

    constructor(IERC20Kayit agi_, uint256 bond_, uint64 challengeWindow_, address arbiter_) {
        agi = agi_;
        bond = bond_;
        challengeWindow = challengeWindow_;
        arbiter = arbiter_;
        yonetici = msg.sender;
    }

    function _al(address kimden, uint256 m) internal { if (!agi.transferFrom(kimden, address(this), m)) revert AktarimBasarisiz(); }
    function _ver(address kime, uint256 m) internal { if (!agi.transfer(kime, m)) revert AktarimBasarisiz(); }

    function kayitSayisi() external view returns (uint256) { return kayitlar.length; }

    /// @notice True when `a` has an accepted entry (also while a removal request is being decided).
    function isFlagged(address a) public view returns (bool) {
        uint256 k = aktifKayit[a];
        if (k == 0) return false;
        Kayit storage x = kayitlar[k - 1];
        return (x.durum == Durum.Kabul || x.durum == Durum.KaldirmaItiraz) && block.timestamp < x.bitis;
    }

    /// @notice Batch form for Tx Check: one call for every address a transaction touches.
    function flagged(address[] calldata adresler) external view returns (bool[] memory sonuc) {
        sonuc = new bool[](adresler.length);
        for (uint256 i; i < adresler.length; ++i) sonuc[i] = isFlagged(adresler[i]);
    }

    /// @notice Status per address for Tx Check: 0 none, 1 reported (challenge window open or under challenge), 2 accepted.
    function durumlar(address[] calldata adresler) external view returns (uint8[] memory sonuc) {
        sonuc = new uint8[](adresler.length);
        for (uint256 i; i < adresler.length; ++i) {
            uint256 k = aktifKayit[adresler[i]];
            if (k == 0) continue;
            Kayit storage x = kayitlar[k - 1];
            Durum d = x.durum;
            if ((d == Durum.Kabul || d == Durum.KaldirmaItiraz) && block.timestamp < x.bitis) sonuc[i] = 2;
            else if (d == Durum.Bekliyor || d == Durum.Itiraz) sonuc[i] = 1;
        }
    }

    /// @param kurbanIslemleri Base transaction hashes in which victims sent funds to `hedef` (1–5). Anyone can
    ///        check them; the off-chain checker turns them into an accept/reject recommendation for the arbiter.
    function bildir(address hedef, uint8 kategori, bytes32 kanitHash, string calldata kanitURI, bytes32[] calldata kurbanIslemleri) external returns (uint256 id) {
        if (aktifKayit[hedef] != 0) revert ZatenListede();
        if (hedef == msg.sender || hedef == address(0)) revert GecersizDurum();
        if (kurbanIslemleri.length == 0 || kurbanIslemleri.length > 5) revert KanitGerekli();
        _al(msg.sender, bond);
        id = kayitlar.length;
        kayitlar.push(Kayit(hedef, msg.sender, address(0), kategori, Durum.Bekliyor, uint64(block.timestamp), 0, kanitHash, kanitURI));
        aktifKayit[hedef] = id + 1;
        emit Bildirildi(id, hedef, msg.sender, kategori, kanitHash, kanitURI, kurbanIslemleri);
    }

    function itirazEt(uint256 id, bytes32 gerekceHash) external {
        Kayit storage k = kayitlar[id];
        if (k.durum != Durum.Bekliyor) revert GecersizDurum();
        if (block.timestamp >= k.baslangic + challengeWindow) revert SureDoldu();
        _al(msg.sender, bond);
        k.itirazci = msg.sender;
        k.durum = Durum.Itiraz;
        emit ItirazEdildi(id, msg.sender, gerekceHash);
    }

    /// @notice Anyone can ask to remove an accepted entry (e.g. the listed party proving it is not a scam).
    function kaldirmaIste(uint256 id, bytes32 gerekceHash) external {
        Kayit storage k = kayitlar[id];
        if (k.durum != Durum.Kabul) revert GecersizDurum();
        _al(msg.sender, bond);
        k.itirazci = msg.sender;
        k.durum = Durum.KaldirmaItiraz;
        k.baslangic = uint64(block.timestamp);
        emit KaldirmaIstendi(id, msg.sender, gerekceHash);
    }

    /// @notice Unchallenged entries become accepted after the window.
    function kesinlestir(uint256 id) external {
        Kayit storage k = kayitlar[id];
        if (k.durum != Durum.Bekliyor) revert GecersizDurum();
        if (block.timestamp < k.baslangic + challengeWindow) revert SureDolmadi();
        k.durum = Durum.Kabul;
        k.bitis = uint64(block.timestamp) + GECERLILIK;
        emit Kesinlesti(id);
    }

    /// @notice Arbiter's ruling on a challenge or removal request. Winner takes both bonds.
    function karar(uint256 id, bool kayitDogru) external {
        if (msg.sender != arbiter) revert YetkiYok();
        Kayit storage k = kayitlar[id];
        if (k.durum != Durum.Itiraz && k.durum != Durum.KaldirmaItiraz) revert GecersizDurum();
        address itirazci = k.itirazci;
        k.itirazci = address(0);
        if (kayitDogru) {
            if (k.durum == Durum.Itiraz) k.bitis = uint64(block.timestamp) + GECERLILIK;
            k.durum = Durum.Kabul;
            _ver(k.bildiren, bond);                 // challenger's bond to the reporter; reporter's stays locked
            emit Karar(id, true, k.bildiren);
        } else {
            k.durum = k.durum == Durum.Itiraz ? Durum.Reddedildi : Durum.Kaldirildi;
            aktifKayit[k.hedef] = 0;
            _ver(itirazci, 2 * bond);               // both bonds to the challenger
            emit Karar(id, false, itirazci);
        }
    }

    /// @notice The reporter renews an accepted entry for another period (new evidence hash, e.g. fresh victim txs).
    function yenile(uint256 id, bytes32 yeniKanitHash) external {
        Kayit storage k = kayitlar[id];
        if (msg.sender != k.bildiren) revert YetkiYok();
        if (k.durum != Durum.Kabul) revert GecersizDurum();
        k.kanitHash = yeniKanitHash;
        k.bitis = uint64(block.timestamp) + GECERLILIK;
        emit Yenilendi(id, k.bitis);
    }

    /// @notice Anyone can close an expired entry: the bond goes back to the reporter and the address can be reported again.
    function temizle(uint256 id) external {
        Kayit storage k = kayitlar[id];
        if (k.durum != Durum.Kabul || block.timestamp < k.bitis) revert GecersizDurum();
        k.durum = Durum.Kaldirildi;
        aktifKayit[k.hedef] = 0;
        _ver(k.bildiren, bond);
        emit GeriCekildi(id);
    }

    /// @notice A reporter can withdraw an accepted entry and get the bond back (e.g. after a mistake).
    function geriCek(uint256 id) external {
        Kayit storage k = kayitlar[id];
        if (msg.sender != k.bildiren) revert YetkiYok();
        if (k.durum != Durum.Kabul && k.durum != Durum.Bekliyor) revert GecersizDurum();
        k.durum = Durum.Kaldirildi;
        aktifKayit[k.hedef] = 0;
        _ver(k.bildiren, bond);
        emit GeriCekildi(id);
    }

    /// @notice Pays a reward to the reporter of an active, accepted entry (pulls `miktar` of `token` from the caller).
    function reward(uint256 id, IERC20Kayit token, uint256 miktar) external {
        Kayit storage k = kayitlar[id];
        if (k.durum != Durum.Kabul) revert GecersizDurum();
        if (!token.transferFrom(msg.sender, k.bildiren, miktar)) revert AktarimBasarisiz();
        emit Odul(id, address(token), k.bildiren, miktar);
    }

    /// @notice Hand the arbiter role to a court adapter (e.g. Kleros). The manager cannot move bonds.
    function hakemDegistir(address yeni) external {
        if (msg.sender != yonetici) revert YetkiYok();
        arbiter = yeni;
        emit HakemDegisti(yeni);
    }
}
