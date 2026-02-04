# 1inch Deluthium Adapter

TypeScript adapter for converting Deluthium RFQ API responses to 1inch Limit Order Protocol V4 format.

## Installation

```bash
npm install 1inch-deluthium-adapter
```

## Quick Start

```typescript
import { DeluthiumAdapter, PrivateKeySigner, ChainId } from '1inch-deluthium-adapter';

const adapter = new DeluthiumAdapter({
  chainId: ChainId.BSC,
  mmVaultAddress: '0xYourMMVaultAddress',
  signer: new PrivateKeySigner(process.env.PRIVATE_KEY!)
});

const { order, signature, orderHash } = await adapter.buildAndSignOrder(deluthiumQuote);
```

## Field Mapping

| Deluthium | 1inch | Description |
|-----------|-------|-------------|
| outputToken | makerAsset | What MM provides |
| inputToken | takerAsset | What User pays |
| amountOut | makingAmount | Amount of makerAsset |
| amountIn | takingAmount | Amount of takerAsset |

## Supported Chains

- BSC (56): 0x94020Af3571f253754e5566710A89666d90Df615
- Base (8453): 0x7648CE928efa92372E2bb34086421a8a1702bD36

## Security

NEVER use raw private keys in production! Use KmsSigner or HSM.

## License

MIT
1cBaEBF2De08d9173bc095c',
  outputToken: '0x55d398326f99059fF775485246999027B3197955',
  amountIn: '1000000000000000000',
  amountOut: '300000000000000000000',
  to: '0xUserAddress',
  deadline: Math.floor(Date.now() / 1000) + 300,
  nonce: '1'
};

const { order, signature, orderHash } = await adapter.buildAndSignOrder(deluthiumQuote);
```

## Field Mapping

| Deluthium Field | 1inch Field | Description |
|-----------------|-------------|-------------|
| outputToken | makerAsset | What MM provides / User receives |
| inputToken | takerAsset | What User pays / MM receives |
| amountOut | makingAmount | Amount of makerAsset |
| amountIn | takingAmount | Amount of takerAsset |

## Supported Chains

| Chain | ID | 1inch Router | Deluthium RFQ Manager |
|-------|----|--------------|-----------------------|
| BSC | 56 | 0x111111125421ca6dc452d289314280a0f8842a65 | 0x94020Af3571f253754e5566710A89666d90Df615 |
| Base | 8453 | 0x111111125421ca6dc452d289314280a0f8842a65 | 0x7648CE928efa92372E2bb34086421a8a1702bD36 |

## Security

**NEVER use raw private keys in production!** Use KmsSigner or HSM-based solutions.

## License

MIT
