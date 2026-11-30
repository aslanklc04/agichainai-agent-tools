// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "./ShieldVerifier.sol";

/// @dev Safe (v1.3+/v1.4) transaction guard interface.
interface ISafeGuard {
    function checkTransaction(
        address to,
        uint256 value,
        bytes memory data,
        uint8 operation,
        uint256 safeTxGas,
        uint256 baseGas,
        uint256 gasPrice,
        address gasToken,
        address payable refundReceiver,
        bytes memory signatures,
        address msgSender
    ) external;

    function checkAfterExecution(bytes32 txHash, bool success) external;
}

interface IERC165Like {
    function supportsInterface(bytes4 interfaceId) external view returns (bool);
}

/// @title ShieldGuard — AGIChainAI Agent Shield as a Safe transaction guard
/// @notice One shared guard for any number of Safes. Before a Safe transaction, anyone (the agent, a relayer)
///         submits the Shield approval for it with `submit`. When the Safe executes, the guard lets the call through
///         only if a submitted, unexpired approval for exactly (safe, to, value, data) exists, and uses it up.
///         Delegatecalls are refused. Each Safe can set a guardian (a human address) that can pre-approve any
///         call without the service, e.g. to change owners or remove the guard.
/// @dev Not audited. Test on a Safe with small balances first. Setting a guard on a Safe is done by the Safe itself
///      (setGuard), and a wrong guard can lock a Safe: set the guardian before enabling the guard.
contract ShieldGuard is ShieldVerifier, ISafeGuard, IERC165Like {
    struct Pending {
        uint64 expiresAt;
        uint8 verdict;
        bool byGuardian;
    }

    /// @notice key = keccak256(safe, to, value, keccak256(data)) → pending approval
    mapping(bytes32 => Pending) public pending;
    mapping(address => address) public guardianOf;
    mapping(address => bool) public acceptWarn;

    event Submitted(address indexed safe, address indexed to, bytes32 indexed key, uint8 verdict, uint64 expiresAt);
    event GuardianApproved(address indexed safe, address indexed to, bytes32 indexed key, uint64 expiresAt);
    event Passed(address indexed safe, address indexed to, bytes32 indexed key);
    event GuardianSet(address indexed safe, address indexed guardian);
    event AcceptWarnSet(address indexed safe, bool acceptWarn);

    error NoApproval();
    error DelegateCallBlocked();
    error NotAllowed();

    constructor(address _shieldSigner) ShieldVerifier(_shieldSigner) {}

    function keyOf(address safe, address to, uint256 value, bytes32 dataHash) public pure returns (bytes32) {
        return keccak256(abi.encode(safe, to, value, dataHash));
    }

    /// @notice Registers a service approval for a Safe call. Anyone can submit; the signature decides.
    function submit(
        address safe,
        address to,
        uint256 value,
        bytes32 dataHash,
        uint8 verdict,
        uint64 expiresAt,
        bytes32 requestHash,
        bytes calldata sig
    ) external {
        _consume(Approval(safe, to, value, dataHash, verdict, expiresAt, requestHash), sig, acceptWarn[safe]);
        bytes32 key = keyOf(safe, to, value, dataHash);
        pending[key] = Pending(expiresAt, verdict, false);
        emit Submitted(safe, to, key, verdict, expiresAt);
    }

    /// @notice The Safe's guardian approves one call directly (admin changes, recovery).
    function guardianApprove(address safe, address to, uint256 value, bytes32 dataHash, uint64 expiresAt) external {
        address g = guardianOf[safe];
        if (g == address(0) || msg.sender != g) revert NotAllowed();
        bytes32 key = keyOf(safe, to, value, dataHash);
        pending[key] = Pending(expiresAt, VERDICT_ALLOW, true);
        emit GuardianApproved(safe, to, key, expiresAt);
    }

    /// @notice The Safe sets its guardian once (do it before enabling the guard); after that only the
    ///         current guardian can replace it. A hijacked agent therefore cannot install its own guardian.
    function setGuardian(address safe, address guardian) external {
        address g = guardianOf[safe];
        if (g == address(0) ? msg.sender != safe : msg.sender != g) revert NotAllowed();
        guardianOf[safe] = guardian;
        emit GuardianSet(safe, guardian);
    }

    function setAcceptWarn(address safe, bool v) external {
        if (msg.sender != guardianOf[safe] || msg.sender == address(0)) revert NotAllowed();
        acceptWarn[safe] = v;
        emit AcceptWarnSet(safe, v);
    }

    /// @inheritdoc ISafeGuard
    function checkTransaction(
        address to,
        uint256 value,
        bytes memory data,
        uint8 operation,
        uint256,
        uint256,
        uint256,
        address,
        address payable,
        bytes memory,
        address
    ) external override {
        if (operation != 0) revert DelegateCallBlocked();
        bytes32 key = keyOf(msg.sender, to, value, keccak256(data));
        Pending memory p = pending[key];
        if (p.expiresAt == 0 || block.timestamp > p.expiresAt) revert NoApproval();
        // Calls to the Safe itself (owners, modules, guard) or to this guard need the guardian, never a service approval.
        if ((to == msg.sender || to == address(this)) && !p.byGuardian) revert NotAllowed();
        delete pending[key];
        emit Passed(msg.sender, to, key);
    }

    /// @inheritdoc ISafeGuard
    function checkAfterExecution(bytes32, bool) external pure override {}

    function supportsInterface(bytes4 interfaceId) external pure override returns (bool) {
        return interfaceId == type(ISafeGuard).interfaceId || interfaceId == type(IERC165Like).interfaceId;
    }
}
