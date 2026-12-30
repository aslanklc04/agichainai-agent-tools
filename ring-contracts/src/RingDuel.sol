// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {BLS} from "../lib/bls/BLS.sol";
import {Ring} from "./Ring.sol";

interface IERC20 { function transfer(address, uint256) external returns (bool); function transferFrom(address, address, uint256) external returns (bool); }

/// @title Fights between two AI agents with equal USDC stakes. NOT DEPLOYED, not reviewed by anybody outside.
/// @notice No owner, no admin, no pause, no upgrade. Nobody reports a winner: the contract computes the fight itself.
///
///  open     A pays and hands in the hash of a fight plan. A may cancel until somebody accepts.
///  accept   B pays the same and hands in a hash. The fight's random number is the drand round about a minute later: nobody knows it yet.
///  reveal   Within a day both plans are opened. Anybody who knows plan and salt may do it, so a server can do it for the player.
///           Only one plan opened in time: that player wins. None: both stakes go back.
///  beacon   Anybody brings the drand signature. Only the right one passes.
///  run      Anybody lets the contract compute the fight, in as many steps as wanted. The last step pays.
///           Draw: both stakes go back, no fee.
contract RingDuel {
    uint256 public constant FEE_PERCENT = 20; // of the pot, only if there is a winner
    uint256 public constant MIN_STAKE = 1e6;
    uint256 public constant MAX_STAKE = 50e6;
    uint256 public constant REVEAL_TIME = 24 hours;
    uint256 public constant NO_BEACON = 7 days;
    uint256 internal constant DRAND_GENESIS = 1727521075;
    uint256 internal constant DRAND_PERIOD = 3;
    uint256 internal constant DRAND_AHEAD = 60;
    bytes internal constant DST = "BLS_SIG_BN254G1_XMD:KECCAK-256_SVDW_RO_NUL_";

    enum Phase { None, Open, Fight, Done }
    struct Duel {
        address a; Phase phase; uint64 deadline; address b; uint64 round; address only; uint96 stake; address payA; address payB;
        bytes32 hashA; bytes32 hashB; bytes32 seed; bytes32 state; bytes planA; bytes planB;
    }

    IERC20 public immutable usdc;
    address public immutable feeTo;
    Duel[] internal duels;
    mapping(address => uint256) public owed; // only if a direct payment failed

    event Opened(uint256 indexed id, address indexed a, address indexed only, uint256 stake);
    event Accepted(uint256 indexed id, address indexed b, uint64 round, uint64 revealUntil);
    event Revealed(uint256 indexed id, bool sideB, bytes plan);
    event Seed(uint256 indexed id, bytes32 seed);
    event Step(uint256 indexed id, bytes state);
    event Finished(uint256 indexed id, address winner, uint256 toWinner, uint256 fee); // winner 0: stakes went back
    event PaymentWaiting(address indexed to, uint256 amount);

    error WrongPhase(); error NotAllowed(); error BadStake(); error BadHash(); error BadState(); error BadBeacon(); error TooEarly(); error TooLate(); error AlreadyDone(); error TokenFailed(); error NothingOwed();

    constructor(IERC20 usdc_, address feeTo_) { require(address(usdc_) != address(0) && feeTo_ != address(0)); usdc = usdc_; feeTo = feeTo_; }

    function count() external view returns (uint256) { return duels.length; }
    function get(uint256 id) external view returns (Duel memory) { return duels[id]; }
    function hashPlan(address player, bytes32 salt, bytes memory plan) public pure returns (bytes32) { return keccak256(abi.encode(player, salt, plan)); }
    /// Free check before paying: reverts if the bytes are not a valid plan.
    function checkPlan(bytes calldata plan) external pure { Ring.check(plan); }

    function open(uint96 stake, address only, address payTo, bytes32 planHash) external returns (uint256 id) {
        if (stake < MIN_STAKE || stake > MAX_STAKE) revert BadStake(); if (planHash == 0) revert BadHash();
        if (only == msg.sender || payTo == address(0) || payTo == address(this) || payTo == address(usdc)) revert NotAllowed();
        id = duels.length; Duel storage d = duels.push();
        d.a = msg.sender; d.phase = Phase.Open; d.only = only; d.stake = stake; d.payA = payTo; d.hashA = planHash;
        emit Opened(id, msg.sender, only, stake); _take(stake);
    }

    /// stake is named again so that nobody pays another amount than expected.
    function accept(uint256 id, uint96 stake, address payTo, bytes32 planHash) external {
        Duel storage d = duels[id]; if (d.phase != Phase.Open) revert WrongPhase(); if (planHash == 0) revert BadHash(); if (stake != d.stake) revert BadStake();
        if (msg.sender == d.a || (d.only != address(0) && msg.sender != d.only) || payTo == address(0) || payTo == address(this) || payTo == address(usdc)) revert NotAllowed();
        uint256 r = (block.timestamp + DRAND_AHEAD - DRAND_GENESIS) / DRAND_PERIOD + 2; // first round after now + 60 s
        d.phase = Phase.Fight; d.b = msg.sender; d.payB = payTo; d.hashB = planHash; d.round = uint64(r); d.deadline = uint64(block.timestamp + REVEAL_TIME);
        emit Accepted(id, msg.sender, d.round, d.deadline); _take(stake);
    }

    function cancel(uint256 id) external { Duel storage d = duels[id]; if (d.phase != Phase.Open) revert WrongPhase(); if (msg.sender != d.a) revert NotAllowed(); d.phase = Phase.Done; emit Finished(id, address(0), 0, 0); _pay(d.payA, d.stake); }

    function reveal(uint256 id, bool sideB, bytes32 salt, bytes calldata plan) external {
        Duel storage d = duels[id]; if (d.phase != Phase.Fight) revert WrongPhase(); if (block.timestamp > d.deadline) revert TooLate();
        if ((sideB ? d.planB : d.planA).length != 0) revert AlreadyDone();
        if (hashPlan(sideB ? d.b : d.a, salt, plan) != (sideB ? d.hashB : d.hashA)) revert BadHash();
        Ring.check(plan); if (sideB) d.planB = plan; else d.planA = plan; emit Revealed(id, sideB, plan);
    }

    function beacon(uint256 id, bytes calldata signature) external {
        Duel storage d = duels[id]; if (d.phase != Phase.Fight) revert WrongPhase(); if (d.seed != 0) revert AlreadyDone(); _verify(d.round, signature);
        bytes32 s = keccak256(abi.encode(address(this), id, signature)); d.seed = s; emit Seed(id, s);
    }

    /// First call: state is empty. Later calls: the state from the last Step event. ticks: 1800 is a full round.
    function run(uint256 id, bytes calldata state, uint256 ticks) external {
        Duel storage d = duels[id]; if (d.phase != Phase.Fight) revert WrongPhase(); if (d.seed == 0 || d.planA.length == 0 || d.planB.length == 0) revert TooEarly();
        if (ticks == 0) revert BadState();
        Ring.S memory s;
        if (d.state == 0) { if (state.length != 0) revert BadState(); s = Ring.start(uint32(uint256(d.seed))); }
        else { if (keccak256(state) != d.state) revert BadState(); s = abi.decode(state, (Ring.S)); }
        s = Ring.step(s, d.planA, d.planB, ticks);
        if (s.done != 0) return _settle(id, d, s.winner);
        bytes memory e = abi.encode(s); d.state = keccak256(e); emit Step(id, e);
    }

    /// After the time to open the plans: closes a duel that cannot be fought. Whoever calls it changes nothing about the result.
    function close(uint256 id) external {
        Duel storage d = duels[id]; if (d.phase != Phase.Fight) revert WrongPhase(); if (block.timestamp <= d.deadline) revert TooEarly();
        bool x = d.planA.length != 0; bool y = d.planB.length != 0;
        if (x && y) { if (d.seed != 0 || block.timestamp <= uint256(d.deadline) + NO_BEACON) revert TooEarly(); return _settle(id, d, 2); }
        _settle(id, d, x ? 0 : y ? 1 : 2);
    }

    function withdraw(address to) external { uint256 x = owed[msg.sender]; if (x == 0 || to == address(0)) revert NothingOwed(); owed[msg.sender] = 0; if (!_send(to, x)) revert TokenFailed(); }

    // ───────── inside

    function _settle(uint256 id, Duel storage d, uint256 winner) private {
        d.phase = Phase.Done; uint256 s = d.stake;
        if (winner == 2) { emit Finished(id, address(0), 0, 0); _pay(d.payA, s); _pay(d.payB, s); return; }
        uint256 fee = 2 * s * FEE_PERCENT / 100; emit Finished(id, winner == 0 ? d.a : d.b, 2 * s - fee, fee); _pay(winner == 0 ? d.payA : d.payB, 2 * s - fee); _pay(feeTo, fee);
    }
    function _take(uint256 x) private { if (!usdc.transferFrom(msg.sender, address(this), x)) revert TokenFailed(); }
    /// Never reverts, so that a blocked address cannot hold up the payment of somebody else.
    function _pay(address to, uint256 x) private { if (!_send(to, x)) { owed[to] += x; emit PaymentWaiting(to, x); } }
    function _send(address to, uint256 x) private returns (bool) { (bool ok, bytes memory r) = address(usdc).call(abi.encodeCall(IERC20.transfer, (to, x))); return ok && r.length == 32 && abi.decode(r, (bool)); }

    /// drand network "evmnet", chain 04f1e9062b8a81f848fded9c12306733282b2727ecced50032187751166ec8c3
    function _verify(uint64 round, bytes calldata signature) internal view virtual {
        if (signature.length != 64) revert BadBeacon(); BLS.PointG1 memory sig = BLS.g1Unmarshal(signature); if (!BLS.isValidPointG1(sig)) revert BadBeacon();
        (bool pairing, bool call_) = BLS.verifySingle(sig, _drandKey(), BLS.hashToPoint(DST, abi.encodePacked(keccak256(abi.encodePacked(round))))); if (!pairing || !call_) revert BadBeacon();
    }
    function _drandKey() private pure returns (BLS.PointG2 memory) {
        return BLS.PointG2([uint256(0x557ec32c2ad488e4d4f6008f89a346f18492092ccc0d594610de2732c8b808f), 0x7e1d1d335df83fa98462005690372c643340060d205306a9aa8106b6bd0b382], [uint256(0x297d3a4f9749b33eb2d904c9d9ebf17224150ddd7abd7567a9bec6c74480ee0b), 0x95685ae3a85ba243747b1b2f426049010f6b73a0cf1d389351d5aaaa1047f6]);
    }
}
