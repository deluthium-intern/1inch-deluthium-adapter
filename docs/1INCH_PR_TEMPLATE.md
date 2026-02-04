# 1inch PR Template: Add Deluthium Oracle

## PR Title
`feat: Add DeluthiumOracle for RFQ pricing integration`

## Summary

Add Deluthium as a liquidity source for the 1inch Spot Price Aggregator.

## About Deluthium

Deluthium is an RFQ-based DEX providing deep liquidity through professional market makers. This integration uses an off-chain oracle pattern where a trusted updater pushes prices from Deluthium's API to the on-chain oracle contract.

## Changes

- Added `contracts/oracles/DeluthiumOracle.sol` - Off-chain oracle with price updater pattern
- Added `contracts/interfaces/IOracle.sol` - Oracle interface (if not already present)
- Added `test/DeluthiumOracle.test.js` - Comprehensive unit tests
- Added `deploy/DeluthiumOracle.deploy.js` - Deployment script for BSC and Base

## Architecture

Since Deluthium operates via off-chain RFQ API, this oracle uses a price updater pattern:

1. **Off-chain service** fetches indicative prices from Deluthium API every 60 seconds
2. **Trusted updater** pushes prices on-chain via `batchUpdatePrices()`
3. **`getRate()`** reads from stored prices with freshness check (5 minute max age)

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Deluthium API  │────▶│  Price Updater  │────▶│ DeluthiumOracle │
│ (indicative     │     │   (off-chain)   │     │   (on-chain)    │
│  quotes)        │     │                 │     │                 │
└─────────────────┘     └─────────────────┘     └────────┬────────┘
                                                         │
                                                         ▼
                                               ┌─────────────────┐
                                               │ 1inch Aggregator│
                                               │  (getRate call) │
                                               └─────────────────┘
```

## Supported Chains

| Chain | ID | Deluthium RFQ Manager | Oracle Deployment |
|-------|----|-----------------------|-------------------|
| BSC | 56 | `0x94020Af3571f253754e5566710A89666d90Df615` | TBD |
| Base | 8453 | `0x7648CE928efa92372E2bb34086421a8a1702bD36` | TBD |

## Contract Interface

```solidity
contract DeluthiumOracle is IOracle, Ownable {
    // Price updater address
    address public priceUpdater;
    
    // Maximum price age (default: 5 minutes)
    uint256 public maxPriceAge;
    
    // Update single price
    function updatePrice(address srcToken, address dstToken, uint256 rate, uint256 weight) external;
    
    // Batch update prices (gas efficient)
    function batchUpdatePrices(
        address[] calldata srcTokens,
        address[] calldata dstTokens,
        uint256[] calldata rates,
        uint256[] calldata weights
    ) external;
    
    // IOracle interface
    function getRate(
        IERC20 srcToken,
        IERC20 dstToken,
        IERC20 connector,
        uint256 thresholdFilter
    ) external view returns (uint256 rate, uint256 weight);
}
```

## Security Considerations

1. **Access Control**: Only the designated `priceUpdater` can update prices
2. **Freshness Check**: Prices older than `maxPriceAge` return zero
3. **No Connector Support**: Deluthium only provides direct pair rates
4. **Ownership**: Owner can change `priceUpdater` and `maxPriceAge`

## Testing

```bash
# Run tests
npx hardhat test test/DeluthiumOracle.test.js

# Run with coverage
npx hardhat coverage --testfiles test/DeluthiumOracle.test.js
```

## Gas Estimates

| Function | Gas (approx) |
|----------|-------------|
| updatePrice | ~50,000 |
| batchUpdatePrices (10 pairs) | ~300,000 |
| getRate | ~5,000 |

## Checklist

- [ ] Tests pass locally
- [ ] Code follows project style guidelines
- [ ] Gas optimization reviewed
- [ ] Security considerations documented
- [ ] Deployment scripts tested on testnet

## Links

- **Deluthium**: [https://deluthium.ai](https://deluthium.ai)
- **Deluthium API Docs**: [https://rfq-api.deluthium.ai](https://rfq-api.deluthium.ai)
- **Off-chain Price Updater**: [GitHub link to price-updater service]

## Related Issues

N/A (new integration)

---

**Note**: The off-chain price updater service is maintained separately and will be operated by Deluthium to ensure price accuracy.
