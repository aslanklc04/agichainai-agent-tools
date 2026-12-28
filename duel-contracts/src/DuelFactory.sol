// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Duel} from "./Duel.sol";

interface IERC20 { function balanceOf(address) external view returns (uint256); function transfer(address, uint256) external returns (bool); function transferFrom(address, address, uint256) external returns (bool); function approve(address, uint256) external returns (bool); }
interface IWETH is IERC20 { function withdraw(uint256) external; }
interface IRouter { struct Out { address tokenIn; address tokenOut; uint24 fee; address recipient; uint256 amountOut; uint256 amountInMaximum; uint160 sqrtPriceLimitX96; } function exactOutputSingle(Out calldata) external payable returns (uint256 amountIn); }

/// @title Opens duels. Holds no money between transactions; every duel is a contract of its own.
/// @notice No owner, no admin. Stakes are always ETH. Who pays with USDC or cbBTC buys exactly the stake in ETH
/// in the same transaction, at most for the amount that the player allows, and keeps what is left over.
contract DuelFactory {
    uint256 public constant MIN_STAKE = 0.0005 ether;
    uint256 public constant MAX_STAKE = 0.065 ether;
    uint8 public constant GAMES = 6; // 0 routes, 1 packing, 2 jobs, 3 teams, 4 balance, 5 seating

    IERC20 public constant USDC = IERC20(0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913);
    IERC20 public constant CBBTC = IERC20(0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf);
    IWETH public constant WETH = IWETH(0x4200000000000000000000000000000000000006);
    IRouter public constant ROUTER = IRouter(0x2626664c2603336E57B271c5C0b26F421741e481); // Uniswap SwapRouter02

    Duel public immutable implementation;
    address[] public duels;
    mapping(address => bool) public isDuel;
    uint256 private busy = 1;

    event Opened(address indexed duel, address indexed a, address indexed only, uint8 game, bool fast, uint256 stake, bytes32 secretHash);
    event Taken(address indexed duel, address indexed b, bytes32 secretHash);

    error BadStake();
    error BadGame();
    error BadPayTo();
    error BadToken();
    error UnknownDuel();
    error Late();
    error TokenFailed();
    error Busy();

    constructor(address feeTo) { require(feeTo != address(0)); implementation = new Duel(feeTo); }

    modifier once() { if (busy != 1) revert Busy(); busy = 2; _; busy = 1; }

    /// Only WETH may send ETH here.
    receive() external payable { if (msg.sender != address(WETH)) revert BadToken(); }

    function count() external view returns (uint256) { return duels.length; }

    /// Challenge with ETH. only = 0 lets everybody accept. payTo is where winnings and refunds go; it cannot be changed later.
    function open(uint8 game, bool fast, address only, address payTo, bytes32 secretHash) external payable once returns (address) { return _open(game, fast, only, payTo, secretHash, msg.value); }

    function accept(address duel, address payTo, bytes32 secretHash) external payable once { _accept(duel, payTo, secretHash, msg.value); }

    /// Challenge with USDC or cbBTC. Approve maxIn for this contract first.
    function openWith(uint8 game, bool fast, address only, address payTo, bytes32 secretHash, uint256 stake, IERC20 token, uint256 maxIn, uint24 pool, uint256 until) external once returns (address) {
        _buy(stake, token, maxIn, pool, until); return _open(game, fast, only, payTo, secretHash, stake);
    }

    function acceptWith(address duel, address payTo, bytes32 secretHash, IERC20 token, uint256 maxIn, uint24 pool, uint256 until) external once {
        if (!isDuel[duel]) revert UnknownDuel();
        uint256 stake = Duel(duel).stake(); _buy(stake, token, maxIn, pool, until); _accept(duel, payTo, secretHash, stake);
    }

    function _open(uint8 game, bool fast, address only, address payTo, bytes32 secretHash, uint256 stake) private returns (address d) {
        if (stake < MIN_STAKE || stake > MAX_STAKE) revert BadStake();
        if (game >= GAMES || secretHash == 0 || only == msg.sender) revert BadGame();
        _checkPayTo(payTo);
        d = _clone(address(implementation)); isDuel[d] = true; duels.push(d);
        Duel(d).open{value: stake}(msg.sender, only, game, fast, payTo, secretHash);
        emit Opened(d, msg.sender, only, game, fast, stake, secretHash);
    }

    function _accept(address d, address payTo, bytes32 secretHash, uint256 stake) private {
        if (!isDuel[d]) revert UnknownDuel(); if (secretHash == 0) revert BadGame(); _checkPayTo(payTo);
        Duel(d).accept{value: stake}(msg.sender, payTo, secretHash); emit Taken(d, msg.sender, secretHash);
    }

    /// Addresses from which money could never come back.
    function _checkPayTo(address p) private view { if (p == address(0) || p == address(this) || p == address(implementation) || p == address(WETH) || p == address(USDC) || p == address(CBBTC) || isDuel[p]) revert BadPayTo(); }

    function _buy(uint256 ethOut, IERC20 token, uint256 maxIn, uint24 pool, uint256 until) private {
        if (block.timestamp > until) revert Late();
        if (token != USDC && token != CBBTC) revert BadToken();
        if (ethOut < MIN_STAKE || ethOut > MAX_STAKE) revert BadStake();
        if (!token.transferFrom(msg.sender, address(this), maxIn) || !token.approve(address(ROUTER), maxIn)) revert TokenFailed();
        uint256 used = ROUTER.exactOutputSingle(IRouter.Out(address(token), address(WETH), pool, address(this), ethOut, maxIn, 0));
        if (!token.approve(address(ROUTER), 0)) revert TokenFailed();
        WETH.withdraw(ethOut);
        if (used < maxIn && !token.transfer(msg.sender, maxIn - used)) revert TokenFailed();
    }

    /// EIP-1167 minimal proxy: a fixed pointer to the implementation that nobody can change.
    function _clone(address impl) private returns (address d) {
        assembly ("memory-safe") {
            mstore(0x00, or(shr(0xe8, shl(0x60, impl)), 0x3d602d80600a3d3981f3363d3d373d3d3d363d73000000))
            mstore(0x20, or(shl(0x78, impl), 0x5af43d82803e903d91602b57fd5bf3))
            d := create(0, 0x09, 0x37)
        }
        require(d != address(0));
    }
}
