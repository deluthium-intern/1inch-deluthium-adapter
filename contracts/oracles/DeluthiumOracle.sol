// SPDX-License-Identifier: MIT
pragma solidity 0.8.23;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../interfaces/IOracle.sol";

/**
 * @title DeluthiumOracle
 * @notice Off-chain oracle for Deluthium RFQ pricing
 * @dev Prices are pushed by trusted updater from Deluthium API
 */
contract DeluthiumOracle is IOracle, Ownable {
    struct PriceData {
        uint256 rate;
        uint256 weight;
        uint256 timestamp;
    }
    
    address public priceUpdater;
    mapping(bytes32 => PriceData) public prices;
    uint256 public maxPriceAge = 300;
    IERC20 private constant _NONE = IERC20(0xFFfFfFffFFfffFFfFFfFFFFFffFFFffffFfFFFfF);
    
    event PriceUpdated(address indexed srcToken, address indexed dstToken, uint256 rate, uint256 weight);
    event PriceUpdaterChanged(address indexed oldUpdater, address indexed newUpdater);
    
    error UnauthorizedUpdater();
    error InvalidArrayLength();
    error ZeroAddress();
    
    constructor(address _priceUpdater) Ownable(msg.sender) {
        if (_priceUpdater == address(0)) revert ZeroAddress();
        priceUpdater = _priceUpdater;
    }
    
    modifier onlyPriceUpdater() {
        if (msg.sender != priceUpdater) revert UnauthorizedUpdater();
        _;
    }
    
    function updatePrice(address srcToken, address dstToken, uint256 rate, uint256 weight) external onlyPriceUpdater {
        bytes32 key = keccak256(abi.encodePacked(srcToken, dstToken));
        prices[key] = PriceData({ rate: rate, weight: weight, timestamp: block.timestamp });
        emit PriceUpdated(srcToken, dstToken, rate, weight);
    }
    
    function batchUpdatePrices(address[] calldata srcTokens, address[] calldata dstTokens, uint256[] calldata rates, uint256[] calldata weights) external onlyPriceUpdater {
        uint256 length = srcTokens.length;
        if (length != dstTokens.length || length != rates.length || length != weights.length) revert InvalidArrayLength();
        for (uint256 i = 0; i < length; ) {
            bytes32 key = keccak256(abi.encodePacked(srcTokens[i], dstTokens[i]));
            prices[key] = PriceData({ rate: rates[i], weight: weights[i], timestamp: block.timestamp });
            emit PriceUpdated(srcTokens[i], dstTokens[i], rates[i], weights[i]);
            unchecked { ++i; }
        }
    }
    
    function getRate(IERC20 srcToken, IERC20 dstToken, IERC20 connector, uint256 thresholdFilter) external view override returns (uint256 rate, uint256 weight) {
        if (connector != IERC20(address(0)) && connector != _NONE) revert ConnectorShouldBeNone();
        bytes32 key = keccak256(abi.encodePacked(address(srcToken), address(dstToken)));
        PriceData memory data = prices[key];
        if (data.timestamp == 0 || block.timestamp - data.timestamp > maxPriceAge) return (0, 0);
        if (data.weight < thresholdFilter) return (0, 0);
        return (data.rate, data.weight);
    }
    
    function setPriceUpdater(address _priceUpdater) external onlyOwner {
        if (_priceUpdater == address(0)) revert ZeroAddress();
        emit PriceUpdaterChanged(priceUpdater, _priceUpdater);
        priceUpdater = _priceUpdater;
    }
    
    function setMaxPriceAge(uint256 _maxPriceAge) external onlyOwner {
        maxPriceAge = _maxPriceAge;
    }
}
