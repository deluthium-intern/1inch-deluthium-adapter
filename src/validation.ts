/**
 * Order Validation Layer
 * 
 * Validates Deluthium quotes and 1inch orders for:
 * - Amount sanity checks
 * - Deadline/expiration validity
 * - Token address format
 * - Slippage bounds
 */

import { DeluthiumQuote, OneInchOrderV4, ValidationError as ValidationErrorInfo } from './types';
import { ValidationError, QuoteExpiredError } from './errors';
import { DEFAULTS, ZERO_ADDRESS, NATIVE_TOKEN_ADDRESS } from './constants';
import { isValidAddress as checkAddress, isNativeTokenAddress } from './address';

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationErrorInfo[];
}

/**
 * Check if a string is a valid Ethereum address
 */
export function isValidAddress(address: string): boolean {
  return checkAddress(address);
}

/**
 * Check if address represents native token
 */
export function isNativeToken(address: string): boolean {
  return isNativeTokenAddress(address);
}

/**
 * Validate a Deluthium quote
 * @throws Error if quote is invalid
 */
export function validateDeluthiumQuote(quote: DeluthiumQuote): ValidationResult {
  const errors: ValidationError[] = [];

  // Check quoteId
  if (!quote.quoteId || quote.quoteId.trim() === '') {
    errors.push({
      field: 'quoteId',
      message: 'Quote ID is required'
    });
  }

  // Check amountIn
  try {
    const amountIn = BigInt(quote.amountIn);
    if (amountIn <= 0n) {
      errors.push({
        field: 'amountIn',
        message: 'Amount in must be greater than 0',
        value: quote.amountIn
      });
    }
  } catch {
    errors.push({
      field: 'amountIn',
      message: 'Invalid amountIn format',
      value: quote.amountIn
    });
  }

  // Check amountOut
  try {
    const amountOut = BigInt(quote.amountOut);
    if (amountOut <= 0n) {
      errors.push({
        field: 'amountOut',
        message: 'Amount out must be greater than 0',
        value: quote.amountOut
      });
    }
  } catch {
    errors.push({
      field: 'amountOut',
      message: 'Invalid amountOut format',
      value: quote.amountOut
    });
  }

  // Check deadline
  const now = Math.floor(Date.now() / 1000);
  if (quote.deadline <= now) {
    errors.push({
      field: 'deadline',
      message: 'Quote has expired',
      value: quote.deadline.toString()
    });
  }

  // Check deadline is not too far in the future
  if (quote.deadline > now + DEFAULTS.MAX_QUOTE_VALIDITY) {
    errors.push({
      field: 'deadline',
      message: `Quote deadline too far in the future (max ${DEFAULTS.MAX_QUOTE_VALIDITY}s)`,
      value: quote.deadline.toString()
    });
  }

  // Check input token address
  if (!isValidAddress(quote.inputToken)) {
    errors.push({
      field: 'inputToken',
      message: 'Invalid input token address',
      value: quote.inputToken
    });
  }

  // Check output token address
  if (!isValidAddress(quote.outputToken)) {
    errors.push({
      field: 'outputToken',
      message: 'Invalid output token address',
      value: quote.outputToken
    });
  }

  // Check recipient address
  if (!isValidAddress(quote.to)) {
    errors.push({
      field: 'to',
      message: 'Invalid recipient address',
      value: quote.to
    });
  }

  // Check nonce
  try {
    const nonce = BigInt(quote.nonce);
    if (nonce < 0n) {
      errors.push({
        field: 'nonce',
        message: 'Nonce cannot be negative',
        value: quote.nonce
      });
    }
  } catch {
    errors.push({
      field: 'nonce',
      message: 'Invalid nonce format',
      value: quote.nonce
    });
  }

  // Check chain IDs
  if (quote.srcChainId <= 0) {
    errors.push({
      field: 'srcChainId',
      message: 'Invalid source chain ID',
      value: quote.srcChainId.toString()
    });
  }

  if (quote.dstChainId <= 0) {
    errors.push({
      field: 'dstChainId',
      message: 'Invalid destination chain ID',
      value: quote.dstChainId.toString()
    });
  }

  // Same-chain check (1inch limit orders are same-chain only)
  if (quote.srcChainId !== quote.dstChainId) {
    errors.push({
      field: 'chainId',
      message: '1inch limit orders only support same-chain swaps',
      value: `src=${quote.srcChainId}, dst=${quote.dstChainId}`
    });
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Validate a 1inch order
 */
export function validateOneInchOrder(order: OneInchOrderV4): ValidationResult {
  const errors: ValidationError[] = [];

  // Check maker address
  if (!isValidAddress(order.maker)) {
    errors.push({
      field: 'maker',
      message: 'Invalid maker address',
      value: order.maker
    });
  }

  // Check receiver address
  if (!isValidAddress(order.receiver)) {
    errors.push({
      field: 'receiver',
      message: 'Invalid receiver address',
      value: order.receiver
    });
  }

  // Check makerAsset
  if (!isValidAddress(order.makerAsset)) {
    errors.push({
      field: 'makerAsset',
      message: 'Invalid makerAsset address',
      value: order.makerAsset
    });
  }

  // Check takerAsset
  if (!isValidAddress(order.takerAsset)) {
    errors.push({
      field: 'takerAsset',
      message: 'Invalid takerAsset address',
      value: order.takerAsset
    });
  }

  // Check amounts
  if (order.makingAmount <= 0n) {
    errors.push({
      field: 'makingAmount',
      message: 'Making amount must be greater than 0',
      value: order.makingAmount.toString()
    });
  }

  if (order.takingAmount <= 0n) {
    errors.push({
      field: 'takingAmount',
      message: 'Taking amount must be greater than 0',
      value: order.takingAmount.toString()
    });
  }

  // Check salt
  if (order.salt <= 0n) {
    errors.push({
      field: 'salt',
      message: 'Salt must be greater than 0',
      value: order.salt.toString()
    });
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Calculate slippage percentage between expected and actual amounts
 */
export function calculateSlippage(expected: bigint, actual: bigint): number {
  if (expected === 0n) return 0;
  const diff = expected > actual ? expected - actual : actual - expected;
  return Number((diff * 10000n) / expected) / 100; // Returns percentage with 2 decimals
}

/**
 * Check if slippage is within acceptable bounds
 */
export function isSlippageAcceptable(
  expected: bigint,
  actual: bigint,
  maxSlippagePercent: number = DEFAULTS.MAX_SLIPPAGE_PERCENT
): boolean {
  const slippage = calculateSlippage(expected, actual);
  return slippage <= maxSlippagePercent;
}

/**
 * Strict validation that throws on first error
 */
export function assertValidDeluthiumQuote(quote: DeluthiumQuote): void {
  const result = validateDeluthiumQuote(quote);
  if (!result.valid) {
    const firstError = result.errors[0];
    
    // Check for specific error types
    if (firstError.field === 'deadline' && firstError.message.includes('expired')) {
      throw new QuoteExpiredError(quote.deadline);
    }
    
    throw new ValidationError(
      `Invalid Deluthium quote: ${firstError.message}`,
      firstError.field,
      firstError.value
    );
  }
}

/**
 * Strict validation for 1inch order
 */
export function assertValidOneInchOrder(order: OneInchOrderV4): void {
  const result = validateOneInchOrder(order);
  if (!result.valid) {
    const firstError = result.errors[0];
    throw new ValidationError(
      `Invalid 1inch order: ${firstError.message}`,
      firstError.field,
      firstError.value
    );
  }
}
