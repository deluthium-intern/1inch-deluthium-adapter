/**
 * NonceManager for 1inch Limit Order Protocol
 * 
 * Manages nonces and epochs for:
 * - Replay protection (each order has unique nonce)
 * - Batch cancellation via epoch/series
 * 
 * NOTE: This is a basic in-memory implementation.
 * For production, use persistent storage (Redis, DB) to prevent
 * nonce reuse across service restarts.
 */

import { randomBytes } from 'crypto';
import { UINT_40_MAX } from './constants';
import { NonceInfo } from './types';

/**
 * NonceManager class for managing order nonces
 */
export class NonceManager {
  // Nonce storage per maker address
  private nonces: Map<string, NonceInfo> = new Map();
  
  // Current epoch for batch cancellation
  private currentEpoch: bigint;

  /**
   * Create a new NonceManager
   * @param initialEpoch Starting epoch (default: 0)
   */
  constructor(initialEpoch: bigint = 0n) {
    this.currentEpoch = initialEpoch;
  }

  /**
   * Get next nonce for a maker address
   * @param makerAddress The maker's address
   * @returns Next available nonce
   */
  getNextNonce(makerAddress: string): bigint {
    const key = makerAddress.toLowerCase();
    const info = this.nonces.get(key);
    
    if (!info) {
      // Initialize with random nonce to avoid collisions
      const initialNonce = this.generateRandomNonce();
      this.nonces.set(key, {
        nonce: initialNonce,
        epoch: this.currentEpoch,
        timestamp: Date.now()
      });
      return initialNonce;
    }

    // Increment and return
    const nextNonce = (info.nonce + 1n) & UINT_40_MAX; // Wrap at 40-bit max
    this.nonces.set(key, {
      nonce: nextNonce,
      epoch: info.epoch,
      timestamp: Date.now()
    });
    return nextNonce;
  }

  /**
   * Get current nonce info for a maker
   */
  getNonceInfo(makerAddress: string): NonceInfo | undefined {
    return this.nonces.get(makerAddress.toLowerCase());
  }

  /**
   * Set nonce for a maker (useful for syncing with on-chain state)
   * @param makerAddress The maker's address
   * @param nonce The nonce value to set
   */
  setNonce(makerAddress: string, nonce: bigint): void {
    if (nonce > UINT_40_MAX) {
      throw new Error(`Nonce ${nonce} exceeds 40-bit max (${UINT_40_MAX})`);
    }

    const key = makerAddress.toLowerCase();
    const existing = this.nonces.get(key);
    
    this.nonces.set(key, {
      nonce,
      epoch: existing?.epoch ?? this.currentEpoch,
      timestamp: Date.now()
    });
  }

  /**
   * Get current epoch
   */
  getEpoch(): bigint {
    return this.currentEpoch;
  }

  /**
   * Advance to next epoch (cancels all orders in previous epoch)
   * @returns New epoch value
   */
  advanceEpoch(): bigint {
    this.currentEpoch = (this.currentEpoch + 1n) & UINT_40_MAX;
    
    // Update all stored nonce infos with new epoch
    for (const [key, info] of this.nonces) {
      this.nonces.set(key, {
        ...info,
        epoch: this.currentEpoch,
        timestamp: Date.now()
      });
    }
    
    return this.currentEpoch;
  }

  /**
   * Set specific epoch
   * @param epoch New epoch value
   */
  setEpoch(epoch: bigint): void {
    if (epoch > UINT_40_MAX) {
      throw new Error(`Epoch ${epoch} exceeds 40-bit max (${UINT_40_MAX})`);
    }
    this.currentEpoch = epoch;
  }

  /**
   * Generate a random nonce within 40-bit range
   */
  generateRandomNonce(): bigint {
    // Generate 5 random bytes (40 bits)
    const bytes = randomBytes(5);
    return BigInt('0x' + bytes.toString('hex')) & UINT_40_MAX;
  }

  /**
   * Generate a random salt (256 bits) for order uniqueness
   * Note: Salt is separate from nonce in 1inch V4
   */
  generateSalt(): bigint {
    const bytes = randomBytes(32);
    return BigInt('0x' + bytes.toString('hex'));
  }

  /**
   * Generate salt with extension hash encoded
   * @param extensionHash Hash of extension data (160 bits)
   */
  generateSaltWithExtension(extensionHash: bigint): bigint {
    // Upper 96 bits: random, Lower 160 bits: extension hash
    const randomPart = BigInt('0x' + randomBytes(12).toString('hex'));
    const EXTENSION_MASK = (1n << 160n) - 1n;
    return (randomPart << 160n) | (extensionHash & EXTENSION_MASK);
  }

  /**
   * Clear all stored nonces (useful for testing)
   */
  clear(): void {
    this.nonces.clear();
  }

  /**
   * Get count of tracked makers
   */
  get size(): number {
    return this.nonces.size;
  }

  /**
   * Export state for persistence
   */
  export(): { nonces: [string, NonceInfo][]; epoch: bigint } {
    return {
      nonces: Array.from(this.nonces.entries()),
      epoch: this.currentEpoch
    };
  }

  /**
   * Import state from persistence
   */
  import(state: { nonces: [string, NonceInfo][]; epoch: bigint }): void {
    this.nonces = new Map(state.nonces);
    this.currentEpoch = state.epoch;
  }
}

// Singleton instance for convenience
let defaultManager: NonceManager | null = null;

/**
 * Get default NonceManager instance
 */
export function getDefaultNonceManager(): NonceManager {
  if (!defaultManager) {
    defaultManager = new NonceManager();
  }
  return defaultManager;
}

/**
 * Reset default NonceManager (for testing)
 */
export function resetDefaultNonceManager(): void {
  defaultManager = null;
}
