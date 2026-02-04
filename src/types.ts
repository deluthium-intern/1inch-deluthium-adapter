/**
 * Type definitions for the 1inch-Deluthium Adapter
 * 
 * PERSPECTIVE CLARIFICATION:
 * - User = TAKER (initiates trade, receives output)
 * - MM = MAKER (provides liquidity, receives input)
 * 
 * Field Mapping (Deluthium -> 1inch):
 * - outputToken -> makerAsset (what MM provides / User RECEIVES)
 * - inputToken -> takerAsset (what User pays / MM RECEIVES)
 * - amountOut -> makingAmount (amount of makerAsset)
 * - amountIn -> takingAmount (amount of takerAsset)
 */

import { TypedDataDomain, TypedDataField } from 'ethers';

/**
 * Deluthium RFQ Quote Response
 * Represents a quote from Deluthium's RFQ API
 */
export interface DeluthiumQuote {
  /** Quote identifier */
  quoteId: string;
  
  /** Source chain ID (e.g., 56 for BSC) */
  srcChainId: number;
  
  /** Destination chain ID (same as srcChainId for same-chain swaps) */
  dstChainId: number;
  
  /** Input token address (what user pays) */
  inputToken: string;
  
  /** Output token address (what user receives) */
  outputToken: string;
  
  /** Input amount in wei (what user pays) */
  amountIn: string;
  
  /** Output amount in wei (what user receives) */
  amountOut: string;
  
  /** User's wallet address (where output goes) */
  to: string;
  
  /** Unix timestamp when quote expires */
  deadline: number;
  
  /** Nonce for replay protection */
  nonce: string;
  
  /** Optional: Quote signature from MM */
  signature?: string;
  
  /** Optional: Market maker identifier */
  makerId?: string;
  
  /** Optional: Gas estimate */
  gasEstimate?: string;
}

/**
 * 1inch Limit Order V4 Structure
 * Matches the on-chain LimitOrderV4Struct
 */
export interface OneInchOrderV4 {
  /** Random 256-bit value for order uniqueness */
  salt: bigint;
  
  /** Maker address (MM vault address) */
  maker: string;
  
  /** Receiver address (where maker receives assets, often same as maker) */
  receiver: string;
  
  /** Asset provided by maker (what user receives) */
  makerAsset: string;
  
  /** Asset provided by taker (what user pays) */
  takerAsset: string;
  
  /** Amount of makerAsset */
  makingAmount: bigint;
  
  /** Amount of takerAsset */
  takingAmount: bigint;
  
  /** Packed uint256 with expiration, nonce, series, and flags */
  makerTraits: bigint;
}

/**
 * 1inch RFQ Order (lightweight variant)
 * Used for gas-efficient RFQ transactions
 */
export interface OneInchRfqOrder {
  /** Asset provided by maker */
  makerAsset: string;
  
  /** Asset provided by taker */
  takerAsset: string;
  
  /** Amount of makerAsset */
  makingAmount: bigint;
  
  /** Amount of takerAsset */
  takingAmount: bigint;
  
  /** Maker address */
  maker: string;
  
  /** Allowed taker address (0x0 for any) */
  allowedSender: string;
  
  /** Expiration timestamp */
  expiration: bigint;
  
  /** Nonce for replay protection */
  nonce: bigint;
}

/**
 * Adapter configuration options
 */
export interface AdapterConfig {
  /** Chain ID */
  chainId: number;
  
  /** MM vault address (will be the maker) */
  mmVaultAddress: string;
  
  /** Signer for order signing */
  signer: ISigner;
  
  /** Optional: Allowed taker address (default: any) */
  allowedTaker?: string;
  
  /** Optional: Default expiration buffer in seconds (default: 300) */
  expirationBuffer?: number;
  
  /** Optional: Enable native token unwrapping (default: true) */
  enableNativeUnwrap?: boolean;
}

/**
 * Signer interface for flexibility (supports KMS, HSM, etc.)
 */
export interface ISigner {
  /** Get signer address */
  getAddress(): Promise<string>;
  
  /** Sign typed data (EIP-712) */
  signTypedData(
    domain: TypedDataDomain,
    types: Record<string, TypedDataField[]>,
    value: Record<string, unknown>
  ): Promise<string>;
}

/**
 * Signed 1inch order (order + signature)
 */
export interface SignedOneInchOrder {
  /** The order data */
  order: OneInchOrderV4;
  
  /** EIP-712 signature */
  signature: string;
  
  /** Order hash */
  orderHash: string;
}

/**
 * Chain configuration
 */
export interface ChainConfig {
  /** Chain ID */
  chainId: number;
  
  /** Chain name */
  name: string;
  
  /** 1inch Limit Order Protocol V4 address */
  oneInchRouter: string;
  
  /** Deluthium RFQ Manager address */
  deluthiumRfqManager: string;
  
  /** Wrapped native token address (WETH/WBNB) */
  wrappedNativeToken: string;
  
  /** Native token symbol */
  nativeSymbol: string;
}

/**
 * Validation error with context
 */
export interface ValidationError {
  /** Field that failed validation */
  field: string;
  
  /** Error message */
  message: string;
  
  /** Provided value (if safe to log) */
  value?: string;
}

/**
 * Nonce info for tracking
 */
export interface NonceInfo {
  /** Current nonce value */
  nonce: bigint;
  
  /** Epoch/series for batch cancellation */
  epoch: bigint;
  
  /** Last update timestamp */
  timestamp: number;
}

/**
 * EIP-712 types for 1inch V4 orders
 */
export const ORDER_TYPES = {
  Order: [
    { name: 'salt', type: 'uint256' },
    { name: 'maker', type: 'address' },
    { name: 'receiver', type: 'address' },
    { name: 'makerAsset', type: 'address' },
    { name: 'takerAsset', type: 'address' },
    { name: 'makingAmount', type: 'uint256' },
    { name: 'takingAmount', type: 'uint256' },
    { name: 'makerTraits', type: 'uint256' }
  ]
} as const;
