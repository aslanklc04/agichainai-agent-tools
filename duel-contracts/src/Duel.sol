// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {BLS} from "../lib/bls/BLS.sol";
import {Puan} from "./Puan.sol";

/// @title One duel between two players. Holds nothing but the two equal ETH stakes of this duel.
/// @notice No owner, no admin, no upgrade, no pause. The contract makes the problem, scores the answers and pays.
///
/// Course of a duel:
///  Open     player A has paid. A may take the stake back until somebody accepts.
///  Secrets  B has paid. Both reveal the secret number that they fixed when they paid.
///           Not both within STEP: everybody gets the stake back (the problem does not exist yet, so nobody learned anything).
///  Solve    The problem is fixed by both secrets and by a drand round that lies in the future. Both hand in the hash of an answer.
///  Reveal   Both open their answer. The contract scores it. An answer that is missing or breaks the rules counts as none.
///  Done     Better score wins. Same score, or no valid answer at all: stakes go back, no fee.
///           Only one valid answer: that player wins.
///
/// Each player names a payout address when paying. Everything that comes back goes there and nowhere else, so a wallet key
/// that is stolen during the duel cannot take the money.
///
/// Fast duel: secrets and answer hashes within FAST. Who hands in no hash in time pays RUNAWAY_PERCENT of the stake to an opponent
/// with a valid answer and gets the rest back; there is no fee. So a blocked network can never cost more than that.
/// The time to open an answer is always STEP, because the whole stake depends on it.
contract Duel {
    enum Phase { None, Open, Secrets, Solve, Reveal, Done }

    /// Much longer than the 12 hours that a censored transaction needs at most through Ethereum.
    uint256 public constant STEP = 72 hours;
    uint256 public constant FAST = 30 minutes;
    uint256 public constant RUNAWAY_PERCENT = 20;
    /// Our share of each stake in percent. It is taken from both stakes, and only if there is a winner.
    uint256 public constant FEE_PERCENT = 20;
    uint256 internal constant DRAND_GENESIS = 1727521075;
    uint256 internal constant DRAND_PERIOD = 3;
    /// The round lies at least this far ahead of the block in which the second secret appears.
    uint256 internal constant DRAND_AHEAD = 60;
    bytes internal constant DST = "BLS_SIG_BN254G1_XMD:KECCAK-256_SVDW_RO_NUL_";

    address public immutable factory;
    address public immutable feeTo;

    Phase internal stored;
    uint8 public game;
    bool public fast;
    uint64 public deadline; // end of the stored phase
    uint64 public round; // drand round, set when both secrets are known
    uint128 public stake;
    address public a;
    address public b;
    address public only; // if set, only this address can accept
    mapping(address => address) public payTo; // player => payout address
    mapping(address => bytes32) public secretHash;
    mapping(address => bytes32) public secret;
    mapping(address => bytes32) public answerHash;
    mapping(address => uint256) internal scorePlus1;
    mapping(address => uint256) public owed; // only if a direct payment failed
    bytes32 public seed;
    address public winner;

    event Accepted(address indexed b);
    event SecretRevealed(address indexed player);
    event RoundFixed(uint64 round, uint64 solveUntil);
    event SeedFixed(bytes32 seed);
    event AnswerHashed(address indexed player);
    event AnswerRevealed(address indexed player, uint256 score, bytes answer);
    event Finished(address indexed winner, uint256 toWinner, uint256 fee);
    event RanAway(address indexed player, uint256 paidToOpponent);
    event Refunded();
    event PaymentWaiting(address indexed to, uint256 amount);

    error WrongPhase();
    error NotAllowed();
    error WrongHash();
    error AlreadyDone();
    error BadBeacon();
    error TooEarly();
    error NothingOwed();

    constructor(address feeTo_) { factory = msg.sender; feeTo = feeTo_; }

    modifier player() { if (msg.sender != a && msg.sender != b) revert NotAllowed(); _; }

    // ───────── called by the factory

    function open(address a_, address only_, uint8 game_, bool fast_, address payTo_, bytes32 secretHash_) external payable {
        if (msg.sender != factory || stored != Phase.None) revert NotAllowed();
        stored = Phase.Open; a = a_; only = only_; game = game_; fast = fast_; payTo[a_] = payTo_; stake = uint128(msg.value); secretHash[a_] = secretHash_;
    }

    function accept(address b_, address payTo_, bytes32 secretHash_) external payable {
        if (msg.sender != factory) revert NotAllowed();
        if (stored != Phase.Open) revert WrongPhase();
        if (b_ == a || (only != address(0) && b_ != only) || msg.value != stake) revert NotAllowed();
        b = b_; payTo[b_] = payTo_; secretHash[b_] = secretHash_; stored = Phase.Secrets; deadline = uint64(block.timestamp + (fast ? FAST : STEP));
        emit Accepted(b_);
    }

    // ───────── called by the players

    /// Take an open challenge back.
    function cancel() external {
        if (stored != Phase.Open) revert WrongPhase();
        if (msg.sender != a) revert NotAllowed();
        stored = Phase.Done; emit Refunded(); _pay(payTo[a], stake);
    }

    function revealSecret(bytes32 secret_) external player {
        if (phase() != Phase.Secrets || block.timestamp > deadline) revert WrongPhase();
        if (secret[msg.sender] != 0) revert AlreadyDone();
        if (secret_ == 0 || hashSecret(msg.sender, secret_) != secretHash[msg.sender]) revert WrongHash();
        secret[msg.sender] = secret_; emit SecretRevealed(msg.sender);
        if (secret[a] != 0 && secret[b] != 0) {
            uint256 r = (block.timestamp + DRAND_AHEAD - DRAND_GENESIS) / DRAND_PERIOD + 2; // first round after now + 60 s
            round = uint64(r); stored = Phase.Solve;
            deadline = uint64(DRAND_GENESIS + (r - 1) * DRAND_PERIOD + (fast ? FAST : STEP));
            emit RoundFixed(round, deadline);
        }
    }

    /// Bring the drand signature of the fixed round. Anybody can do it; there is exactly one that passes.
    function beacon(bytes calldata signature) external {
        if (round == 0) revert WrongPhase();
        if (seed != 0) revert AlreadyDone();
        if (signature.length != 64) revert BadBeacon();
        BLS.PointG1 memory sig = BLS.g1Unmarshal(signature);
        if (!BLS.isValidPointG1(sig)) revert BadBeacon();
        (bool pairing, bool call_) = BLS.verifySingle(sig, _drandKey(), BLS.hashToPoint(DST, abi.encodePacked(keccak256(abi.encodePacked(round)))));
        if (!pairing || !call_) revert BadBeacon();
        seed = keccak256(abi.encode(address(this), signature, secret[a], secret[b]));
        emit SeedFixed(seed);
    }

    /// One hash per player, final. hash = hashAnswer(player, salt, answer).
    function commitAnswer(bytes32 hash) external player {
        if (stored != Phase.Solve || block.timestamp > deadline) revert WrongPhase();
        if (hash == 0) revert WrongHash();
        if (answerHash[msg.sender] != 0) revert AlreadyDone();
        answerHash[msg.sender] = hash; emit AnswerHashed(msg.sender);
        if (answerHash[a] != 0 && answerHash[b] != 0) { stored = Phase.Reveal; deadline = uint64(block.timestamp + STEP); }
    }

    function revealAnswer(bytes calldata answer, bytes32 salt) external player {
        if (phase() != Phase.Reveal) revert WrongPhase();
        if (seed == 0) revert TooEarly();
        if (scorePlus1[msg.sender] != 0) revert AlreadyDone();
        if (hashAnswer(msg.sender, salt, answer) != answerHash[msg.sender]) revert WrongHash();
        (uint256 s, ) = Puan.score(game, seed, answer); // reverts if the answer breaks the rules
        scorePlus1[msg.sender] = s + 1; emit AnswerRevealed(msg.sender, s, answer);
        address other = msg.sender == a ? b : a;
        if (scorePlus1[other] != 0 || answerHash[other] == 0) _settle(); // in this phase nobody can hand in a hash any more
    }

    /// After a deadline anybody can close the duel. Whoever calls it changes nothing about the result.
    function finish() external {
        if (stored == Phase.Secrets && block.timestamp > deadline) return _refund();
        if (phase() != Phase.Done || stored == Phase.Done || stored == Phase.None) revert TooEarly();
        _settle();
    }

    /// Fetch a payment that could not be delivered directly. Only the payout address itself can do it.
    function withdraw(address to) external {
        uint256 x = owed[msg.sender]; if (x == 0 || to == address(0)) revert NothingOwed();
        owed[msg.sender] = 0; (bool ok, ) = to.call{value: x}(""); if (!ok) revert NothingOwed();
    }

    // ───────── reading

    /// The phase right now, with passed deadlines taken into account.
    function phase() public view returns (Phase) {
        if (stored == Phase.Secrets && block.timestamp > deadline) return Phase.Done;
        if (stored == Phase.Solve && block.timestamp > deadline) {
            if (answerHash[a] == 0 && answerHash[b] == 0) return Phase.Done;
            return block.timestamp > deadline + STEP ? Phase.Done : Phase.Reveal;
        }
        if (stored == Phase.Reveal && block.timestamp > deadline) return Phase.Done;
        return stored;
    }

    function hashSecret(address who, bytes32 secret_) public pure returns (bytes32) { return keccak256(abi.encode(who, secret_)); }
    function hashAnswer(address who, bytes32 salt, bytes memory answer) public pure returns (bytes32) { return keccak256(abi.encode(who, salt, answer)); }

    /// Free check of an answer. Reverts if it breaks the rules.
    function scoreOf(uint8 game_, bytes32 seed_, bytes calldata answer) external pure returns (uint256 score, bool lowerWins) { return Puan.score(game_, seed_, answer); }

    struct Info { Phase phase; bool closed; uint8 game; uint256 stake; address a; address b; address only; uint64 deadline; uint64 round; bytes32 seed; bytes32 secretHashA; bytes32 secretHashB; bool secretA; bool secretB; bool committedA; bool committedB; bool revealedA; bool revealedB; uint256 scoreA; uint256 scoreB; address winner; bool fast; address payToA; address payToB; }
    function info() external view returns (Info memory i) {
        i.phase = phase(); i.closed = stored == Phase.Done; i.game = game; i.stake = stake; i.a = a; i.b = b; i.only = only; i.round = round; i.seed = seed; i.winner = winner; i.fast = fast; i.payToA = payTo[a]; i.payToB = b == address(0) ? address(0) : payTo[b];
        i.deadline = stored == Phase.Solve && i.phase == Phase.Reveal ? uint64(deadline + STEP) : deadline;
        i.secretHashA = secretHash[a]; i.secretHashB = b == address(0) ? bytes32(0) : secretHash[b]; i.secretA = secret[a] != 0; i.secretB = secret[b] != 0; i.committedA = answerHash[a] != 0; i.committedB = answerHash[b] != 0;
        uint256 x = scorePlus1[a]; uint256 y = scorePlus1[b]; i.revealedA = x != 0; i.revealedB = y != 0; i.scoreA = x == 0 ? 0 : x - 1; i.scoreB = y == 0 ? 0 : y - 1;
    }

    // ───────── inside

    function _settle() internal {
        uint256 x = scorePlus1[a]; uint256 y = scorePlus1[b];
        if (x == y) return _refund(); // same score, or no valid answer at all
        bool aWins;
        if (x == 0 || y == 0) aWins = y == 0;
        else aWins = Puan.lowerWins(game) ? x < y : x > y;
        address w = aWins ? a : b; address l = aWins ? b : a; stored = Phase.Done; winner = w;
        if (fast && answerHash[l] == 0) {
            uint256 run = uint256(stake) * RUNAWAY_PERCENT / 100;
            emit RanAway(l, run); emit Finished(w, stake + run, 0); _pay(payTo[w], stake + run); _pay(payTo[l], stake - run); return;
        }
        uint256 all = 2 * uint256(stake); uint256 fee = all * FEE_PERCENT / 100;
        emit Finished(w, all - fee, fee);
        _pay(payTo[w], all - fee); _pay(feeTo, fee);
    }

    function _refund() internal { stored = Phase.Done; emit Refunded(); uint256 s = stake; _pay(payTo[a], s); _pay(payTo[b], s); }

    /// Never reverts, so that nobody can block the payment of somebody else.
    function _pay(address to, uint256 x) private {
        bool ok; assembly ("memory-safe") { ok := call(50000, to, x, 0, 0, 0, 0) }
        if (!ok) { owed[to] += x; emit PaymentWaiting(to, x); }
    }

    /// Group key of the drand network "evmnet", chain 04f1e9062b8a81f848fded9c12306733282b2727ecced50032187751166ec8c3.
    function _drandKey() private pure returns (BLS.PointG2 memory) {
        return BLS.PointG2([uint256(0x557ec32c2ad488e4d4f6008f89a346f18492092ccc0d594610de2732c8b808f), 0x7e1d1d335df83fa98462005690372c643340060d205306a9aa8106b6bd0b382], [uint256(0x297d3a4f9749b33eb2d904c9d9ebf17224150ddd7abd7567a9bec6c74480ee0b), 0x95685ae3a85ba243747b1b2f426049010f6b73a0cf1d389351d5aaaa1047f6]);
    }
}
