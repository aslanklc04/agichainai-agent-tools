// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title ShieldVerifier — checks AGIChainAI Agent Shield approvals (EIP-712)
/// @notice The AGIChainAI service simulates a transaction from the wallet's own address and, when the verdict is
///         ALLOW (or WARN), signs an approval for exactly that call: account, target, value, calldata hash, verdict
///         and an expiry. Contracts that inherit this run a call only with a valid, unused approval.
abstract contract ShieldVerifier {
    uint8 internal constant VERDICT_ALLOW = 1;
    uint8 internal constant VERDICT_WARN = 2;

    bytes32 internal constant DOMAIN_TYPEHASH = keccak256("EIP712Domain(string name,string version,uint256 chainId)");
    bytes32 internal constant APPROVAL_TYPEHASH = keccak256(
        "ShieldApproval(address account,address to,uint256 value,bytes32 dataHash,uint8 verdict,uint64 expiresAt,bytes32 requestHash)"
    );
    bytes32 internal constant NAME_HASH = keccak256("AGIChainAI Agent Shield");
    bytes32 internal constant VERSION_HASH = keccak256("1");

    /// @notice Address whose approvals are accepted (the AGIChainAI service wallet).
    address public immutable shieldSigner;

    /// @notice Digests already used; an approval works once.
    mapping(bytes32 => bool) public usedApproval;

    error BadSigner();
    error ApprovalExpired();
    error ApprovalUsed();
    error VerdictNotAccepted();

    event ApprovalUsedFor(bytes32 indexed digest, address indexed account, address indexed to, uint8 verdict, bytes32 requestHash);

    constructor(address _shieldSigner) {
        shieldSigner = _shieldSigner;
    }

    function domainSeparator() public view returns (bytes32) {
        return keccak256(abi.encode(DOMAIN_TYPEHASH, NAME_HASH, VERSION_HASH, block.chainid));
    }

    function approvalDigest(address account, address to, uint256 value, bytes32 dataHash, uint8 verdict, uint64 expiresAt, bytes32 requestHash)
        public
        view
        returns (bytes32)
    {
        bytes32 structHash = keccak256(abi.encode(APPROVAL_TYPEHASH, account, to, value, dataHash, verdict, expiresAt, requestHash));
        return keccak256(abi.encodePacked("\x19\x01", domainSeparator(), structHash));
    }

    function recover(bytes32 digest, bytes calldata sig) public pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0) return address(0);
        if (v != 27 && v != 28) return address(0);
        return ecrecover(digest, v, r, s);
    }

    struct Approval {
        address account;
        address to;
        uint256 value;
        bytes32 dataHash;
        uint8 verdict;
        uint64 expiresAt;
        bytes32 requestHash;
    }

    /// @dev Verifies and consumes an approval. `acceptWarn` lets the wallet's guardian opt in to WARN verdicts.
    function _consume(Approval memory a, bytes calldata sig, bool acceptWarn) internal returns (bytes32 digest) {
        if (a.verdict != VERDICT_ALLOW && !(acceptWarn && a.verdict == VERDICT_WARN)) revert VerdictNotAccepted();
        if (block.timestamp > a.expiresAt) revert ApprovalExpired();
        digest = keccak256(
            abi.encodePacked(
                "\x19\x01",
                domainSeparator(),
                keccak256(abi.encode(APPROVAL_TYPEHASH, a.account, a.to, a.value, a.dataHash, a.verdict, a.expiresAt, a.requestHash))
            )
        );
        if (usedApproval[digest]) revert ApprovalUsed();
        address got = recover(digest, sig);
        if (got == address(0) || got != shieldSigner) revert BadSigner();
        usedApproval[digest] = true;
        emit ApprovalUsedFor(digest, a.account, a.to, a.verdict, a.requestHash);
    }
}
