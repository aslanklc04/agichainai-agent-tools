// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "./ShieldVerifier.sol";

/// @title ShieldWallet — a minimal wallet for AI agents with AGIChainAI Agent Shield
/// @notice Two roles:
///         - agent: the bot's key. It can run a call only with a fresh, unused Shield approval for exactly that call.
///           If the agent's key or prompt is hijacked, a transaction the simulation flags is refused on-chain.
///         - guardian: the human owner. It can run any call, change the agent, opt in to WARN verdicts and withdraw.
/// @dev Not audited. Use small balances until an independent review is done.
contract ShieldWallet is ShieldVerifier {
    address public guardian;
    address public agent;
    bool public acceptWarn;
    bool private _entered;

    event AgentChanged(address indexed agent);
    event GuardianChanged(address indexed guardian);
    event AcceptWarnChanged(bool acceptWarn);
    event Executed(address indexed by, address indexed to, uint256 value, bytes32 dataHash, bool shielded);

    error NotAgent();
    error NotGuardian();
    error CallFailed(bytes reason);
    error Reentrant();
    error ZeroAddress();
    error SelfCall();

    modifier onlyGuardian() {
        if (msg.sender != guardian) revert NotGuardian();
        _;
    }

    modifier nonReentrant() {
        if (_entered) revert Reentrant();
        _entered = true;
        _;
        _entered = false;
    }

    constructor(address _shieldSigner, address _guardian, address _agent) ShieldVerifier(_shieldSigner) {
        if (_guardian == address(0)) revert ZeroAddress();
        guardian = _guardian;
        agent = _agent;
        emit GuardianChanged(_guardian);
        emit AgentChanged(_agent);
    }

    receive() external payable {}

    /// @notice Agent path: runs the call only with a valid Shield approval for (this wallet, to, value, data).
    function execute(
        address to,
        uint256 value,
        bytes calldata data,
        uint8 verdict,
        uint64 expiresAt,
        bytes32 requestHash,
        bytes calldata sig
    ) external nonReentrant returns (bytes memory result) {
        if (msg.sender != agent) revert NotAgent();
        if (to == address(this)) revert SelfCall();
        _consume(Approval(address(this), to, value, keccak256(data), verdict, expiresAt, requestHash), sig, acceptWarn);
        result = _call(to, value, data);
        emit Executed(msg.sender, to, value, keccak256(data), true);
    }

    /// @notice Guardian path: any call, no approval needed (settings, recovery, withdrawals).
    function guardianExecute(address to, uint256 value, bytes calldata data) external onlyGuardian nonReentrant returns (bytes memory result) {
        result = _call(to, value, data);
        emit Executed(msg.sender, to, value, keccak256(data), false);
    }

    function setAgent(address _agent) external onlyGuardian {
        agent = _agent;
        emit AgentChanged(_agent);
    }

    function setGuardian(address _guardian) external onlyGuardian {
        if (_guardian == address(0)) revert ZeroAddress();
        guardian = _guardian;
        emit GuardianChanged(_guardian);
    }

    function setAcceptWarn(bool v) external onlyGuardian {
        acceptWarn = v;
        emit AcceptWarnChanged(v);
    }

    function _call(address to, uint256 value, bytes calldata data) private returns (bytes memory r) {
        bool ok;
        (ok, r) = to.call{value: value}(data);
        if (!ok) revert CallFailed(r);
    }
}
