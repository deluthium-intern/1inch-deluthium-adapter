/**
 * Signer Interface
 * 
 * Abstract interface for signing 1inch orders.
 * Implementations can use:
 * - Raw private keys (development only)
 * - AWS KMS (production recommended)
 * - Hardware security modules (HSM)
 * - Other key management solutions
 * 
 * SECURITY WARNING:
 * Never store raw private keys in code or environment variables in production.
 * Always use a proper key management solution like AWS KMS, HashiCorp Vault, etc.
 */

import { TypedDataDomain, TypedDataField } from 'ethers';

/**
 * Signer interface for EIP-712 typed data signing
 */
export interface ISigner {
  /**
   * Get the signer's address
   * @returns The Ethereum address as a hex string
   */
  getAddress(): Promise<string>;

  /**
   * Sign EIP-712 typed data
   * @param domain The EIP-712 domain
   * @param types The type definitions
   * @param value The data to sign
   * @returns The signature as a hex string
   */
  signTypedData(
    domain: TypedDataDomain,
    types: Record<string, TypedDataField[]>,
    value: Record<string, unknown>
  ): Promise<string>;
}

/**
 * Type guard to check if an object implements ISigner
 */
export function isSigner(obj: unknown): obj is ISigner {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    typeof (obj as ISigner).getAddress === 'function' &&
    typeof (obj as ISigner).signTypedData === 'function'
  );
}
