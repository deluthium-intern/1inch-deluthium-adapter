/**
 * Deluthium to 1inch Adapter
 * 
 * Converts Deluthium RFQ API responses to 1inch Limit Order Protocol V4 format.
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
import {
  DeluthiumQuote,
  OneInchOrderV4,
  OneInchRfqOrder,
  SignedOneInchOrder,
  AdapterConfig,
  ISigner,
  ORDER_TYPES
} from './types';
import { MakerTraits } from './MakerTraits';
import { NonceManager, getDefaultNonceManager } from './NonceManager';
import { validateDeluthiumQuote, assertValidDeluthiumQuote } from './validation';
import { isNativeTokenAddress, normalizeAddress } from './address';
import { ConfigurationError, UnsupportedChainError, SignatureError } from './errors';
import {
  getChainConfig,
  getOneInchDomain,
  ZERO_ADDRESS,
  DEFAULTS,
  CHAIN_CONFIGS
} from './constants';
import { generateSalt, computeOrderHash } from './utils';

/**
 * DeluthiumAdapter class
 * 
 * Main adapter for converting Deluthium quotes to 1inch orders.
 * 
 * @example
 * ```typescript
 * const adapter = new DeluthiumAdapter({
 *   chainId: 56, // BSC
 *   mmVaultAddress: '0x...',
 *   signer: new PrivateKeySigner(privateKey) // Use KmsSigner in production
 * });
 * 
 * const signedOrder = await adapter.buildAndSignOrder(deluthiumQuote);
 * ```
 */
export class DeluthiumAdapter {
  private config: AdapterConfig;
  private nonceManager: NonceManager;

  constructor(config: AdapterConfig) {
    // Validate config
    if (!config.chainId) {
      throw new ConfigurationError('chainId is required');
    }
    if (!config.mmVaultAddress) {
      throw new ConfigurationError('mmVaultAddress is required');
    }
    if (!config.signer) {
      throw new ConfigurationError('signer is required');
    }

    // Validate chain is supported
    if (!CHAIN_CONFIGS[config.chainId]) {
      throw new UnsupportedChainError(config.chainId);
    }

    this.config = {
      ...config,
      expirationBuffer: config.expirationBuffer ?? DEFAULTS.EXPIRATION_BUFFER,
      enableNativeUnwrap: config.enableNativeUnwrap ?? true
    };

    this.nonceManager = getDefaultNonceManager();
  }

  /**
   * Build a 1inch Limit Order V4 from a Deluthium quote
   * 
   * @param quote Deluthium quote response
   * @returns 1inch order (unsigned)
   */
  buildOneInchOrderFromDeluthium(quote: DeluthiumQuote): OneInchOrderV4 {
    // Validate quote
    assertValidDeluthiumQuote(quote);

    // Get chain config
    const chainConfig = getChainConfig(this.config.chainId);

    // Handle native token conversion
    let makerAsset = normalizeAddress(quote.outputToken, 'outputToken');
    let takerAsset = normalizeAddress(quote.inputToken, 'inputToken');
    let enableUnwrap = false;

    // If output is native token, use wrapped version and set unwrap flag
    if (isNativeTokenAddress(quote.outputToken) && this.config.enableNativeUnwrap) {
      makerAsset = chainConfig.wrappedNativeToken;
      enableUnwrap = true;
    }

    // If input is native token, use wrapped version
    if (isNativeTokenAddress(quote.inputToken)) {
      takerAsset = chainConfig.wrappedNativeToken;
    }

    // Generate salt for order uniqueness
    const salt = generateSalt();

    // Get next nonce
    const nonce = this.nonceManager.getNextNonce(this.config.mmVaultAddress);
    const epoch = this.nonceManager.getEpoch();

    // Build maker traits
    const makerTraits = new MakerTraits()
      .withExpiration(BigInt(quote.deadline))
      .withNonce(nonce)
      .withSeries(epoch)
      .disablePartialFills(); // RFQ orders typically don't allow partial fills

    // Set allowed sender if configured
    if (this.config.allowedTaker) {
      makerTraits.withAllowedSender(this.config.allowedTaker);
    }

    // Enable native unwrap if needed
    if (enableUnwrap) {
      makerTraits.enableNativeUnwrap();
    }

    // Build the order
    const order: OneInchOrderV4 = {
      salt,
      maker: this.config.mmVaultAddress,
      receiver: this.config.mmVaultAddress, // Maker receives takerAsset to this address
      makerAsset,
      takerAsset,
      makingAmount: BigInt(quote.amountOut),
      takingAmount: BigInt(quote.amountIn),
      makerTraits: makerTraits.asBigInt()
    };

    return order;
  }

  /**
   * Sign a 1inch order using EIP-712
   * 
   * @param order The order to sign
   * @returns Signature string
   */
  async signOneInchOrder(order: OneInchOrderV4): Promise<string> {
    const domain = getOneInchDomain(this.config.chainId);

    // Convert order to signing format (strings for uint256 fields)
    const orderData = {
      salt: order.salt.toString(),
      maker: order.maker,
      receiver: order.receiver,
      makerAsset: order.makerAsset,
      takerAsset: order.takerAsset,
      makingAmount: order.makingAmount.toString(),
      takingAmount: order.takingAmount.toString(),
      makerTraits: order.makerTraits.toString()
    };

    const signature = await this.config.signer.signTypedData(
      domain as TypedDataDomain,
      ORDER_TYPES as Record<string, TypedDataField[]>,
      orderData
    );

    return signature;
  }

  /**
   * Build and sign an order in one call
   * 
   * @param quote Deluthium quote
   * @returns Signed order with hash
   */
  async buildAndSignOrder(quote: DeluthiumQuote): Promise<SignedOneInchOrder> {
    const order = this.buildOneInchOrderFromDeluthium(quote);
    const signature = await this.signOneInchOrder(order);
    const orderHash = computeOrderHash(order, this.config.chainId);

    return {
      order,
      signature,
      orderHash
    };
  }

  /**
   * Build a lightweight RFQ order (alternative format)
   * 
   * RfqOrder is more gas-efficient but has fewer features.
   * 
   * @param quote Deluthium quote
   * @returns RFQ order structure
   */
  build1inchRfqOrder(quote: DeluthiumQuote): OneInchRfqOrder {
    // Validate quote
    assertValidDeluthiumQuote(quote);

    const chainConfig = getChainConfig(this.config.chainId);

    // Handle native token conversion
    let makerAsset = normalizeAddress(quote.outputToken, 'outputToken');
    let takerAsset = normalizeAddress(quote.inputToken, 'inputToken');

    if (isNativeTokenAddress(quote.outputToken)) {
      makerAsset = chainConfig.wrappedNativeToken;
    }
    if (isNativeTokenAddress(quote.inputToken)) {
      takerAsset = chainConfig.wrappedNativeToken;
    }

    // Get nonce
    const nonce = this.nonceManager.getNextNonce(this.config.mmVaultAddress);

    const rfqOrder: OneInchRfqOrder = {
      makerAsset,
      takerAsset,
      makingAmount: BigInt(quote.amountOut),
      takingAmount: BigInt(quote.amountIn),
      maker: this.config.mmVaultAddress,
      allowedSender: this.config.allowedTaker ?? ZERO_ADDRESS,
      expiration: BigInt(quote.deadline),
      nonce
    };

    return rfqOrder;
  }

  /**
   * Validate a Deluthium quote
   * @param quote Quote to validate
   * @returns Validation result
   */
  validateQuote(quote: DeluthiumQuote) {
    return validateDeluthiumQuote(quote);
  }

  /**
   * Get the signer's address
   */
  async getSignerAddress(): Promise<string> {
    return this.config.signer.getAddress();
  }

  /**
   * Get chain ID
   */
  getChainId(): number {
    return this.config.chainId;
  }

  /**
   * Get MM vault address
   */
  getMmVaultAddress(): string {
    return this.config.mmVaultAddress;
  }

  /**
   * Get nonce manager
   */
  getNonceManager(): NonceManager {
    return this.nonceManager;
  }

  /**
   * Set custom nonce manager
   */
  setNonceManager(manager: NonceManager): void {
    this.nonceManager = manager;
  }

  /**
   * Advance epoch (cancels all orders in current epoch)
   */
  advanceEpoch(): bigint {
    return this.nonceManager.advanceEpoch();
  }
}

/**
 * Factory function to create adapter with validation
 */
export function createDeluthiumAdapter(config: AdapterConfig): DeluthiumAdapter {
  return new DeluthiumAdapter(config);
}
