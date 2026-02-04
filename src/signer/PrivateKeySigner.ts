/**
 * Private Key Signer
 * 
 * DEVELOPMENT ONLY - Do not use in production!
 * 
 * This signer uses a raw private key for signing.
 * For production, use KmsSigner or a proper HSM-based solution.
 */

import { Wallet, TypedDataDomain, TypedDataField } from 'ethers';
import { ISigner } from './ISigner';

/**
 * Private key signer for development/testing
 * 
 * @example
 * ```typescript
 * // DEVELOPMENT ONLY
 * const signer = new PrivateKeySigner(process.env.DEV_PRIVATE_KEY!);
 * ```
 */
export class PrivateKeySigner implements ISigner {
  private wallet: Wallet;

  /**
   * Create a private key signer
   * @param privateKey The private key (hex string with or without 0x prefix)
   */
  constructor(privateKey: string) {
    if (!privateKey || privateKey.length < 64) {
      throw new Error('Invalid private key');
    }
    
    // Normalize private key format
    const normalizedKey = privateKey.startsWith('0x') ? privateKey : `0x${privateKey}`;
    this.wallet = new Wallet(normalizedKey);
  }

  /**
   * Get the signer's address
   */
  async getAddress(): Promise<string> {
    return this.wallet.address;
  }

  /**
   * Sign EIP-712 typed data
   */
  async signTypedData(
    domain: TypedDataDomain,
    types: Record<string, TypedDataField[]>,
    value: Record<string, unknown>
  ): Promise<string> {
    return this.wallet.signTypedData(domain, types, value);
  }
}

/**
 * Create a random wallet signer (for testing)
 */
export function createRandomSigner(): PrivateKeySigner {
  const wallet = Wallet.createRandom();
  return new PrivateKeySigner(wallet.privateKey);
}
