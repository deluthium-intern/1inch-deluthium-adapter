/**
 * Address Utilities
 * 
 * Handles Ethereum address validation, normalization, and checksumming.
 */

import { getAddress as ethersGetAddress, isAddress as ethersIsAddress } from 'ethers';
import { ValidationError } from './errors';
import { ZERO_ADDRESS, NATIVE_TOKEN_ADDRESS } from './constants';

/**
 * Validate and normalize an Ethereum address to checksummed format
 * @param address Address string
 * @param fieldName Optional field name for error messages
 * @returns Checksummed address
 * @throws ValidationError if address is invalid
 */
export function normalizeAddress(address: string, fieldName?: string): string {
  if (!address) {
    throw new ValidationError(
      `${fieldName || 'Address'} is required`,
      fieldName
    );
  }

  const trimmed = address.trim();

  // Special case for zero address and native token
  if (isNativeTokenAddress(trimmed)) {
    return ZERO_ADDRESS; // Normalize to zero address
  }

  try {
    return ethersGetAddress(trimmed);
  } catch {
    throw new ValidationError(
      `Invalid ${fieldName || 'address'}: ${trimmed}`,
      fieldName,
      trimmed
    );
  }
}

/**
 * Check if a string is a valid Ethereum address
 */
export function isValidAddress(address: string): boolean {
  if (!address) return false;
  const trimmed = address.trim();
  
  // Accept native token representations
  if (isNativeTokenAddress(trimmed)) {
    return true;
  }

  return ethersIsAddress(trimmed);
}

/**
 * Check if address represents native token (ETH/BNB)
 */
export function isNativeTokenAddress(address: string): boolean {
  if (!address) return false;
  
  const normalized = address.toLowerCase().trim();
  
  return (
    normalized === ZERO_ADDRESS.toLowerCase() ||
    normalized === NATIVE_TOKEN_ADDRESS.toLowerCase() ||
    normalized === '0x0' ||
    normalized === '0x'
  );
}

/**
 * Compare two addresses for equality (case-insensitive)
 */
export function addressEquals(a: string, b: string): boolean {
  if (!a || !b) return false;
  return a.toLowerCase() === b.toLowerCase();
}

/**
 * Extract last N bytes of an address as bigint
 * Used for encoding allowedSender in MakerTraits
 * @param address Ethereum address
 * @param bytes Number of bytes to extract (default: 10 for 80 bits)
 */
export function extractAddressBytes(address: string, bytes: number = 10): bigint {
  if (isNativeTokenAddress(address)) {
    return 0n;
  }
  
  const normalized = normalizeAddress(address);
  const addressBigInt = BigInt(normalized);
  const mask = (1n << BigInt(bytes * 8)) - 1n;
  
  return addressBigInt & mask;
}

/**
 * Format address for display (shortened form)
 * @param address Full address
 * @param chars Number of characters to show at start and end (default: 4)
 * @returns Formatted address like "0x1234...5678"
 */
export function formatAddress(address: string, chars: number = 4): string {
  if (!address || address.length < 10) return address;
  
  const normalized = normalizeAddress(address);
  return `${normalized.slice(0, 2 + chars)}...${normalized.slice(-chars)}`;
}

/**
 * Batch normalize multiple addresses
 * @param addresses Array of addresses
 * @returns Array of checksummed addresses
 */
export function normalizeAddresses(addresses: string[]): string[] {
  return addresses.map((addr, i) => normalizeAddress(addr, `address[${i}]`));
}
