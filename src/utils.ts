/**
 * Utility functions for the 1inch-Deluthium adapter
 */

import { keccak256, AbiCoder, TypedDataEncoder, TypedDataDomain, TypedDataField } from 'ethers';
import { randomBytes } from 'crypto';
import { OneInchOrderV4, ORDER_TYPES } from './types';
import { ZERO_ADDRESS, NATIVE_TOKEN_ADDRESS, getOneInchDomain } from './constants';

/**
 * Generate a random 256-bit salt for order uniqueness
 */
export function generateSalt(): bigint {
  const bytes = randomBytes(32);
  return BigInt('0x' + bytes.toString('hex'));
}

/**
 * Generate salt with extension hash encoded in lower 160 bits
 * @param extensionHash Hash of extension data
 */
export function generateSaltWithExtension(extensionHash: bigint): bigint {
  const randomPart = BigInt('0x' + randomBytes(12).toString('hex')); // 96 bits
  const EXTENSION_MASK = (1n << 160n) - 1n;
  return (randomPart << 160n) | (extensionHash & EXTENSION_MASK);
}

/**
 * Check if address represents native token (ETH/BNB)
 * @param address Token address
 */
export function isNativeToken(address: string): boolean {
  const normalized = address.toLowerCase();
  return (
    normalized === ZERO_ADDRESS.toLowerCase() ||
    normalized === NATIVE_TOKEN_ADDRESS.toLowerCase()
  );
}

/**
 * Normalize address to checksum format
 * @param address Ethereum address
 */
export function normalizeAddress(address: string): string {
  if (!address || address.length !== 42) {
    throw new Error(`Invalid address: ${address}`);
  }
  return address.toLowerCase();
}

/**
 * Compute order hash using EIP-712
 * @param order The order to hash
 * @param chainId Chain ID for domain
 */
export function computeOrderHash(order: OneInchOrderV4, chainId: number): string {
  const domain = getOneInchDomain(chainId);
  
  // Convert order to signing format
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

  return TypedDataEncoder.hash(
    domain as TypedDataDomain,
    ORDER_TYPES as Record<string, TypedDataField[]>,
    orderData
  );
}

/**
 * Convert bigint to hex string with proper padding
 * @param value BigInt value
 * @param bytes Number of bytes (for padding)
 */
export function bigintToHex(value: bigint, bytes: number = 32): string {
  const hex = value.toString(16);
  return '0x' + hex.padStart(bytes * 2, '0');
}

/**
 * Parse hex string to bigint
 * @param hex Hex string
 */
export function hexToBigint(hex: string): bigint {
  return BigInt(hex);
}

/**
 * Get current timestamp in seconds
 */
export function currentTimestamp(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * Calculate deadline from current time plus buffer
 * @param bufferSeconds Seconds to add (default: 300 = 5 minutes)
 */
export function calculateDeadline(bufferSeconds: number = 300): number {
  return currentTimestamp() + bufferSeconds;
}

/**
 * Check if a deadline has passed
 * @param deadline Unix timestamp
 */
export function isExpired(deadline: number): boolean {
  return currentTimestamp() >= deadline;
}

/**
 * Format amount with decimals for display
 * @param amount Amount in wei
 * @param decimals Token decimals
 */
export function formatAmount(amount: bigint, decimals: number = 18): string {
  const divisor = 10n ** BigInt(decimals);
  const integerPart = amount / divisor;
  const fractionalPart = amount % divisor;
  
  if (fractionalPart === 0n) {
    return integerPart.toString();
  }
  
  const fractionalStr = fractionalPart.toString().padStart(decimals, '0');
  const trimmedFractional = fractionalStr.replace(/0+$/, '');
  
  return `${integerPart}.${trimmedFractional}`;
}

/**
 * Parse amount string to wei
 * @param amount Amount string (e.g., "1.5")
 * @param decimals Token decimals
 */
export function parseAmount(amount: string, decimals: number = 18): bigint {
  const [integerPart, fractionalPart = ''] = amount.split('.');
  const paddedFractional = fractionalPart.padEnd(decimals, '0').slice(0, decimals);
  return BigInt(integerPart + paddedFractional);
}

/**
 * Sleep for specified milliseconds
 * @param ms Milliseconds to sleep
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 * @param fn Function to retry
 * @param maxRetries Maximum retry attempts
 * @param baseDelayMs Base delay in milliseconds
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): Promise<T> {
  let lastError: Error | undefined;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxRetries) {
        const delay = baseDelayMs * Math.pow(2, attempt);
        await sleep(delay);
      }
    }
  }
  
  throw lastError;
}

/**
 * Deep clone an object
 */
export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj, (_, value) =>
    typeof value === 'bigint' ? value.toString() : value
  ));
}

/**
 * Compact signature format (used by 1inch)
 * Combines r, s, v into a single bytes string
 */
export function compactSignature(signature: string): string {
  // Signature should already be in compact format from ethers
  // This is a passthrough but could handle conversion if needed
  return signature;
}
