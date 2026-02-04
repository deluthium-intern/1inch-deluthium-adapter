/**
 * Chain configurations and contract addresses
 */

import { ChainConfig } from './types';

/**
 * Supported chain IDs
 */
export enum ChainId {
  ETHEREUM = 1,
  BSC = 56,
  BASE = 8453,
  ZKSYNC = 324
}

/**
 * 1inch Aggregation Router V6 (Limit Order Protocol V4)
 * Same address on all EVM chains except ZkSync
 */
export const ONEINCH_ROUTER_V6 = '0x111111125421ca6dc452d289314280a0f8842a65';
export const ONEINCH_ROUTER_V6_ZKSYNC = '0x6fd4383cb451173d5f9304f041c7bcbf27d561ff';

/**
 * Deluthium RFQ Manager addresses
 */
export const DELUTHIUM_RFQ_MANAGERS: Record<number, string> = {
  [ChainId.BSC]: '0x94020Af3571f253754e5566710A89666d90Df615',
  [ChainId.BASE]: '0x7648CE928efa92372E2bb34086421a8a1702bD36'
  // Ethereum not yet deployed
};

/**
 * Wrapped native token addresses
 */
export const WRAPPED_NATIVE_TOKENS: Record<number, string> = {
  [ChainId.ETHEREUM]: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', // WETH
  [ChainId.BSC]: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',     // WBNB
  [ChainId.BASE]: '0x4200000000000000000000000000000000000006',    // WETH
  [ChainId.ZKSYNC]: '0x5AEa5775959fBC2557Cc8789bC1bf90A239D9a91'  // WETH
};

/**
 * Native token symbols per chain
 */
export const NATIVE_SYMBOLS: Record<number, string> = {
  [ChainId.ETHEREUM]: 'ETH',
  [ChainId.BSC]: 'BNB',
  [ChainId.BASE]: 'ETH',
  [ChainId.ZKSYNC]: 'ETH'
};

/**
 * Zero address (used for native tokens in Deluthium)
 */
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

/**
 * Native token representation in some systems
 */
export const NATIVE_TOKEN_ADDRESS = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';

/**
 * Chain configurations
 */
export const CHAIN_CONFIGS: Record<number, ChainConfig> = {
  [ChainId.BSC]: {
    chainId: ChainId.BSC,
    name: 'BNB Smart Chain',
    oneInchRouter: ONEINCH_ROUTER_V6,
    deluthiumRfqManager: DELUTHIUM_RFQ_MANAGERS[ChainId.BSC],
    wrappedNativeToken: WRAPPED_NATIVE_TOKENS[ChainId.BSC],
    nativeSymbol: 'BNB'
  },
  [ChainId.BASE]: {
    chainId: ChainId.BASE,
    name: 'Base',
    oneInchRouter: ONEINCH_ROUTER_V6,
    deluthiumRfqManager: DELUTHIUM_RFQ_MANAGERS[ChainId.BASE],
    wrappedNativeToken: WRAPPED_NATIVE_TOKENS[ChainId.BASE],
    nativeSymbol: 'ETH'
  },
  [ChainId.ETHEREUM]: {
    chainId: ChainId.ETHEREUM,
    name: 'Ethereum',
    oneInchRouter: ONEINCH_ROUTER_V6,
    deluthiumRfqManager: '', // Not yet deployed
    wrappedNativeToken: WRAPPED_NATIVE_TOKENS[ChainId.ETHEREUM],
    nativeSymbol: 'ETH'
  },
  [ChainId.ZKSYNC]: {
    chainId: ChainId.ZKSYNC,
    name: 'zkSync Era',
    oneInchRouter: ONEINCH_ROUTER_V6_ZKSYNC,
    deluthiumRfqManager: '', // Not yet deployed
    wrappedNativeToken: WRAPPED_NATIVE_TOKENS[ChainId.ZKSYNC],
    nativeSymbol: 'ETH'
  }
};

/**
 * Get chain config or throw if unsupported
 */
export function getChainConfig(chainId: number): ChainConfig {
  const config = CHAIN_CONFIGS[chainId];
  if (!config) {
    throw new Error(`Unsupported chain ID: ${chainId}`);
  }
  return config;
}

/**
 * Get 1inch router address for chain
 */
export function getOneInchRouter(chainId: number): string {
  if (chainId === ChainId.ZKSYNC) {
    return ONEINCH_ROUTER_V6_ZKSYNC;
  }
  return ONEINCH_ROUTER_V6;
}

/**
 * Get wrapped native token for chain
 */
export function getWrappedNativeToken(chainId: number): string {
  const token = WRAPPED_NATIVE_TOKENS[chainId];
  if (!token) {
    throw new Error(`No wrapped native token configured for chain ${chainId}`);
  }
  return token;
}

/**
 * EIP-712 Domain for 1inch Aggregation Router V6
 */
export function getOneInchDomain(chainId: number) {
  return {
    name: '1inch Aggregation Router',
    version: '6',
    chainId: chainId,
    verifyingContract: getOneInchRouter(chainId)
  };
}

/**
 * Max values for bit fields
 */
export const UINT_40_MAX = (1n << 40n) - 1n;  // 40-bit max
export const UINT_80_MAX = (1n << 80n) - 1n;  // 80-bit max
export const UINT_160_MAX = (1n << 160n) - 1n; // 160-bit max

/**
 * Default configuration values
 */
export const DEFAULTS = {
  /** Default expiration buffer in seconds (5 minutes) */
  EXPIRATION_BUFFER: 300,
  
  /** Maximum allowed slippage percentage */
  MAX_SLIPPAGE_PERCENT: 5,
  
  /** Minimum quote validity in seconds */
  MIN_QUOTE_VALIDITY: 30,
  
  /** Maximum quote validity in seconds (1 hour) */
  MAX_QUOTE_VALIDITY: 3600
};
