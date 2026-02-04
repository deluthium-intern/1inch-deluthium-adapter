# Deluthium Price Updater Service

Off-chain service that fetches prices from the Deluthium RFQ API and pushes them to the DeluthiumOracle contract on-chain.

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Deluthium API  │────▶│  Price Updater  │────▶│ DeluthiumOracle │
│ /listing-pairs  │     │   (this service)│     │   (on-chain)    │
│ /indicative-    │     │                 │     │                 │
│  quote          │     │                 │     │                 │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

## Setup

```bash
# Install dependencies
npm install

# Build
npm run build
```

## Configuration

Set the following environment variables:

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `ORACLE_ADDRESS` | Yes | DeluthiumOracle contract address | - |
| `RPC_URL` | Yes | JSON-RPC endpoint URL | - |
| `UPDATER_PRIVATE_KEY` | Yes | Private key for updater account | - |
| `DELUTHIUM_API_URL` | No | Deluthium API base URL | https://rfq-api.deluthium.ai |
| `DELUTHIUM_JWT` | No | JWT token for API auth | - |
| `UPDATE_INTERVAL_MS` | No | Update interval in ms | 60000 |
| `CHAIN_ID` | No | Chain ID | 56 (BSC) |

## Running

```bash
# Development
npm run dev

# Production
npm run build
npm start
```

## Docker

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY dist ./dist
CMD ["node", "dist/index.js"]
```

## Security

- **Never commit private keys** - Use environment variables or secrets manager
- The updater account should have minimal funds for gas only
- Consider using AWS KMS or similar for production key management

## Monitoring

The service logs:
- Startup configuration
- Each update cycle (pairs fetched, prices updated)
- Transaction hashes and confirmations
- Errors and warnings

Example output:
```
Deluthium Price Updater Service
================================
Oracle Address: 0x...
Chain ID: 56
Update Interval: 60000ms

[2024-01-15T10:00:00.000Z] Starting price update...
  Found 5 trading pairs
  WBNB -> USDT: rate=300.0
  USDT -> WBNB: rate=0.00333
  Updating 2 prices on-chain...
  Transaction submitted: 0x...
  Confirmed in block 12345678 (gas: 150000)
  Update completed in 5234ms
```

## License

MIT
