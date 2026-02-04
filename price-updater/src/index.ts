/**
 * Deluthium Price Updater Service
 * 
 * Production-ready off-chain service that fetches prices from Deluthium RFQ API
 * and pushes them to the DeluthiumOracle contract on-chain.
 * 
 * Features:
 * - Token provider pattern (supports refresh)
 * - Retry logic with exponential backoff
 * - Structured logging
 * - Proper error handling
 * - Graceful shutdown
 * 
 * Environment Variables:
 *   ORACLE_ADDRESS       - Address of deployed DeluthiumOracle contract
 *   RPC_URL              - JSON-RPC endpoint URL
 *   UPDATER_PRIVATE_KEY  - Private key for the price updater account
 *   DELUTHIUM_API_URL    - Deluthium API base URL (optional)
 *   DELUTHIUM_JWT        - JWT token for Deluthium API authentication
 *   UPDATE_INTERVAL_MS   - Update interval in milliseconds (default: 60000)
 *   CHAIN_ID             - Chain ID (default: 56 for BSC)
 *   LOG_LEVEL            - Logging level: debug|info|warn|error (default: info)
 */

import { ethers, JsonRpcProvider, Wallet, Contract } from 'ethers';

// Configuration from environment variables
interface Config {
  oracleAddress: string;
  rpcUrl: string;
  updaterPrivateKey: string;
  deluthiumApiUrl: string;
  deluthiumJwt: string;
  updateIntervalMs: number;
  chainId: number;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  maxRetries: number;
  timeoutMs: number;
}

function loadConfig(): Config {
  const required = ['ORACLE_ADDRESS', 'RPC_URL', 'UPDATER_PRIVATE_KEY'];
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  return {
    oracleAddress: process.env.ORACLE_ADDRESS!,
    rpcUrl: process.env.RPC_URL!,
    updaterPrivateKey: process.env.UPDATER_PRIVATE_KEY!,
    deluthiumApiUrl: process.env.DELUTHIUM_API_URL || 'https://rfq-api.deluthium.ai',
    deluthiumJwt: process.env.DELUTHIUM_JWT || '',
    updateIntervalMs: parseInt(process.env.UPDATE_INTERVAL_MS || '60000'),
    chainId: parseInt(process.env.CHAIN_ID || '56'),
    logLevel: (process.env.LOG_LEVEL as Config['logLevel']) || 'info',
    maxRetries: parseInt(process.env.MAX_RETRIES || '3'),
    timeoutMs: parseInt(process.env.TIMEOUT_MS || '10000'),
  };
}

// Structured Logger
class Logger {
  private serviceName = 'price-updater';
  private minLevel: number;
  
  private static LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };

  constructor(level: string) {
    this.minLevel = Logger.LEVELS[level as keyof typeof Logger.LEVELS] ?? 1;
  }

  private log(level: string, message: string, meta?: Record<string, unknown>): void {
    const levelNum = Logger.LEVELS[level as keyof typeof Logger.LEVELS];
    if (levelNum < this.minLevel) return;

    const timestamp = new Date().toISOString();
    const metaStr = meta ? ` ${JSON.stringify(meta)}` : '';
    const output = `[${timestamp}] [${level.toUpperCase()}] [${this.serviceName}] ${message}${metaStr}`;
    
    if (level === 'error') console.error(output);
    else if (level === 'warn') console.warn(output);
    else console.log(output);
  }

  debug(msg: string, meta?: Record<string, unknown>) { this.log('debug', msg, meta); }
  info(msg: string, meta?: Record<string, unknown>) { this.log('info', msg, meta); }
  warn(msg: string, meta?: Record<string, unknown>) { this.log('warn', msg, meta); }
  error(msg: string, meta?: Record<string, unknown>) { this.log('error', msg, meta); }
}

// DeluthiumOracle ABI (minimal interface)
const ORACLE_ABI = [
  'function batchUpdatePrices(address[] srcTokens, address[] dstTokens, uint256[] rates, uint256[] weights) external',
  'function updatePrice(address srcToken, address dstToken, uint256 rate, uint256 weight) external',
  'function priceUpdater() view returns (address)',
  'function maxPriceAge() view returns (uint256)',
];

// Types
interface TokenInfo {
  address: string;
  decimals: number;
  symbol: string;
}

interface TokenPair {
  baseToken: TokenInfo;
  quoteToken: TokenInfo;
}

interface APIResponse<T> {
  code: number | string;
  message?: string;
  data?: T;
  pairs?: TokenPair[];
}

// API Client with retry logic
class APIClient {
  constructor(
    private baseUrl: string,
    private getToken: () => string,
    private logger: Logger,
    private maxRetries: number,
    private timeoutMs: number
  ) {}

  private async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async request<T>(method: string, endpoint: string, body?: object): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

        const response = await fetch(url, {
          method,
          headers: {
            'Authorization': `Bearer ${this.getToken()}`,
            'Content-Type': 'application/json',
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        // Handle HTTP errors
        if (!response.ok) {
          if (response.status === 401) {
            throw new Error('Authentication failed - check JWT token');
          }
          if (response.status === 429) {
            const retryAfter = parseInt(response.headers.get('Retry-After') || '5');
            this.logger.warn('Rate limited', { retryAfter, attempt });
            await this.sleep(retryAfter * 1000);
            continue;
          }
          if (response.status >= 500 && attempt < this.maxRetries) {
            this.logger.warn('Server error, retrying', { status: response.status, attempt });
            await this.sleep(Math.pow(2, attempt) * 1000);
            continue;
          }
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data: APIResponse<T> = await response.json();

        if (data.code !== 10000 && data.code !== '10000') {
          throw new Error(`API error [${data.code}]: ${data.message || 'Unknown'}`);
        }

        return (data.data ?? data) as T;

      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          this.logger.warn('Request timeout', { attempt });
          if (attempt < this.maxRetries) {
            await this.sleep(Math.pow(2, attempt) * 1000);
            continue;
          }
          throw new Error(`Request timed out after ${this.timeoutMs}ms`);
        }

        if (attempt === this.maxRetries) throw error;
        
        this.logger.warn('Request failed, retrying', {
          error: error instanceof Error ? error.message : 'Unknown',
          attempt,
        });
        await this.sleep(Math.pow(2, attempt) * 1000);
      }
    }

    throw new Error('Max retries exceeded');
  }

  async getListingPairs(chainId: number): Promise<TokenPair[]> {
    const response = await this.request<APIResponse<{ pairs: TokenPair[] }>>(
      'GET',
      `/api/v1/listing-pairs?chain_id=${chainId}`
    );
    return (response as any).pairs || [];
  }

  async getIndicativeQuote(
    chainId: number,
    tokenIn: string,
    tokenOut: string,
    amountIn: string
  ): Promise<{ amount_out: string } | null> {
    try {
      return await this.request<{ amount_out: string }>(
        'POST',
        '/api/v1/indicative-quote',
        {
          src_chain_id: chainId,
          dst_chain_id: chainId,
          token_in: tokenIn,
          token_out: tokenOut,
          amount_in: amountIn,
        }
      );
    } catch (error) {
      this.logger.debug('Quote failed', {
        tokenIn,
        tokenOut,
        error: error instanceof Error ? error.message : 'Unknown',
      });
      return null;
    }
  }
}

// Price Updater Service
class PriceUpdaterService {
  private config: Config;
  private logger: Logger;
  private apiClient: APIClient;
  private provider: JsonRpcProvider;
  private wallet: Wallet;
  private oracle: Contract;
  private isRunning = false;
  private updateTimer?: NodeJS.Timeout;

  constructor(config: Config) {
    this.config = config;
    this.logger = new Logger(config.logLevel);
    this.apiClient = new APIClient(
      config.deluthiumApiUrl,
      () => config.deluthiumJwt,
      this.logger,
      config.maxRetries,
      config.timeoutMs
    );
    this.provider = new JsonRpcProvider(config.rpcUrl);
    this.wallet = new Wallet(config.updaterPrivateKey, this.provider);
    this.oracle = new Contract(config.oracleAddress, ORACLE_ABI, this.wallet);
  }

  async initialize(): Promise<void> {
    this.logger.info('Initializing price updater service');

    // Verify wallet authorization
    const authorizedUpdater = await this.oracle.priceUpdater();
    if (authorizedUpdater.toLowerCase() !== this.wallet.address.toLowerCase()) {
      throw new Error(
        `Wallet ${this.wallet.address} is not authorized. ` +
        `Expected: ${authorizedUpdater}`
      );
    }

    this.logger.info('Wallet authorized', { address: this.wallet.address });
  }

  private calculateRate(
    amountIn: bigint,
    amountOut: bigint,
    decimalsIn: number,
    decimalsOut: number
  ): bigint {
    const PRECISION = 10n ** 18n;
    const adjustedOut = amountOut * PRECISION * (10n ** BigInt(decimalsIn));
    const adjustedIn = amountIn * (10n ** BigInt(decimalsOut));
    return adjustedOut / adjustedIn;
  }

  async updatePrices(): Promise<void> {
    const startTime = Date.now();
    this.logger.info('Starting price update');

    try {
      // Fetch trading pairs
      const pairs = await this.apiClient.getListingPairs(this.config.chainId);
      this.logger.info('Fetched trading pairs', { count: pairs.length });

      if (pairs.length === 0) {
        this.logger.warn('No trading pairs available');
        return;
      }

      // Collect price data
      const srcTokens: string[] = [];
      const dstTokens: string[] = [];
      const rates: bigint[] = [];
      const weights: bigint[] = [];

      for (const pair of pairs) {
        const refAmount = (10n ** BigInt(pair.baseToken.decimals)).toString();

        const quote = await this.apiClient.getIndicativeQuote(
          this.config.chainId,
          pair.baseToken.address,
          pair.quoteToken.address,
          refAmount
        );

        if (quote?.amount_out) {
          try {
            const rate = this.calculateRate(
              BigInt(refAmount),
              BigInt(quote.amount_out),
              pair.baseToken.decimals,
              pair.quoteToken.decimals
            );

            srcTokens.push(pair.baseToken.address);
            dstTokens.push(pair.quoteToken.address);
            rates.push(rate);
            weights.push(ethers.parseEther('1'));

            this.logger.debug('Price calculated', {
              pair: `${pair.baseToken.symbol}/${pair.quoteToken.symbol}`,
              rate: ethers.formatEther(rate),
            });
          } catch (error) {
            this.logger.warn('Rate calculation failed', {
              pair: `${pair.baseToken.symbol}/${pair.quoteToken.symbol}`,
              error: error instanceof Error ? error.message : 'Unknown',
            });
          }
        }

        // Rate limiting
        await new Promise(r => setTimeout(r, 100));
      }

      if (srcTokens.length === 0) {
        this.logger.warn('No valid quotes received');
        return;
      }

      // Submit transaction
      this.logger.info('Submitting price update transaction', {
        pairsCount: srcTokens.length,
      });

      const tx = await this.oracle.batchUpdatePrices(
        srcTokens,
        dstTokens,
        rates,
        weights
      );

      this.logger.info('Transaction submitted', { hash: tx.hash });

      const receipt = await tx.wait();

      const latencyMs = Date.now() - startTime;
      this.logger.info('Price update completed', {
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        pairsUpdated: srcTokens.length,
        latencyMs,
      });

    } catch (error) {
      const latencyMs = Date.now() - startTime;
      this.logger.error('Price update failed', {
        error: error instanceof Error ? error.message : 'Unknown',
        latencyMs,
      });
      throw error;
    }
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn('Service already running');
      return;
    }

    this.isRunning = true;
    this.logger.info('Starting price updater service', {
      chainId: this.config.chainId,
      intervalMs: this.config.updateIntervalMs,
      oracleAddress: this.config.oracleAddress,
    });

    // Initial update
    try {
      await this.updatePrices();
    } catch (error) {
      this.logger.error('Initial update failed', {
        error: error instanceof Error ? error.message : 'Unknown',
      });
    }

    // Schedule periodic updates
    this.updateTimer = setInterval(async () => {
      if (!this.isRunning) return;
      
      try {
        await this.updatePrices();
      } catch (error) {
        this.logger.error('Scheduled update failed', {
          error: error instanceof Error ? error.message : 'Unknown',
        });
      }
    }, this.config.updateIntervalMs);

    this.logger.info('Service started successfully');
  }

  async stop(): Promise<void> {
    if (!this.isRunning) return;

    this.logger.info('Stopping price updater service');
    this.isRunning = false;

    if (this.updateTimer) {
      clearInterval(this.updateTimer);
      this.updateTimer = undefined;
    }

    this.logger.info('Service stopped');
  }
}

// Main entry point
async function main(): Promise<void> {
  console.log('='.repeat(60));
  console.log('Deluthium Price Updater Service');
  console.log('='.repeat(60));

  const config = loadConfig();
  const service = new PriceUpdaterService(config);

  // Graceful shutdown handlers
  const shutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}, shutting down gracefully...`);
    await service.stop();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Initialize and start
  await service.initialize();
  await service.start();
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
