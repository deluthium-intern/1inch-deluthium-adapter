/**
 * MakerTraits Encoder for 1inch Limit Order Protocol V4
 * 
 * VERIFIED BIT LAYOUT from 1inch source code:
 * 
 * Low 200 bits (data fields):
 * - [0-79]    allowedSender  - Last 10 bytes of allowed taker address (0 = any)
 * - [80-119]  expiration     - Unix timestamp in seconds (40 bits)
 * - [120-159] nonceOrEpoch   - Nonce for replay protection (40 bits)
 * - [160-199] series         - Order series for batch cancellation (40 bits)
 * 
 * High bits (flags):
 * - 247: UNWRAP_WETH_FLAG              - Unwrap WETH to native for maker
 * - 248: USE_PERMIT2_FLAG              - Use Permit2 for token approvals
 * - 249: HAS_EXTENSION_FLAG            - Order has extension data
 * - 250: NEED_CHECK_EPOCH_MANAGER_FLAG - Check epoch manager contract
 * - 251: POST_INTERACTION_CALL_FLAG    - Has post-interaction callback
 * - 252: PRE_INTERACTION_CALL_FLAG     - Has pre-interaction callback
 * - 254: ALLOW_MULTIPLE_FILLS_FLAG     - Allow multiple partial fills
 * - 255: NO_PARTIAL_FILLS_FLAG         - Disable partial fills entirely
 */

import { UINT_40_MAX, UINT_80_MAX } from './constants';

/**
 * Bit ranges for data fields
 */
interface BitRange {
  start: bigint;
  end: bigint;
}

/**
 * MakerTraits encoder class
 * Implements the correct 1inch bit layout for order traits
 */
export class MakerTraits {
  private value: bigint = 0n;

  // Data field bit ranges
  private static readonly ALLOWED_SENDER_RANGE: BitRange = { start: 0n, end: 80n };
  private static readonly EXPIRATION_RANGE: BitRange = { start: 80n, end: 120n };
  private static readonly NONCE_RANGE: BitRange = { start: 120n, end: 160n };
  private static readonly SERIES_RANGE: BitRange = { start: 160n, end: 200n };

  // Flag bit positions
  private static readonly UNWRAP_WETH_FLAG = 247n;
  private static readonly USE_PERMIT2_FLAG = 248n;
  private static readonly HAS_EXTENSION_FLAG = 249n;
  private static readonly NEED_CHECK_EPOCH_MANAGER_FLAG = 250n;
  private static readonly POST_INTERACTION_CALL_FLAG = 251n;
  private static readonly PRE_INTERACTION_CALL_FLAG = 252n;
  // Note: bit 253 is reserved/unused
  private static readonly ALLOW_MULTIPLE_FILLS_FLAG = 254n;
  private static readonly NO_PARTIAL_FILLS_FLAG = 255n;

  /**
   * Create a new MakerTraits instance
   * @param initialValue Optional initial value
   */
  constructor(initialValue: bigint = 0n) {
    this.value = initialValue;
  }

  /**
   * Set a value in a bit range
   */
  private setRange(range: BitRange, fieldValue: bigint): void {
    const bits = range.end - range.start;
    const maxValue = (1n << bits) - 1n;
    
    if (fieldValue > maxValue) {
      throw new Error(`Value ${fieldValue} exceeds max for ${bits}-bit field (max: ${maxValue})`);
    }
    
    // Clear existing bits in range
    const mask = maxValue << range.start;
    this.value = (this.value & ~mask) | (fieldValue << range.start);
  }

  /**
   * Get a value from a bit range
   */
  private getRange(range: BitRange): bigint {
    const bits = range.end - range.start;
    const mask = (1n << bits) - 1n;
    return (this.value >> range.start) & mask;
  }

  /**
   * Set a flag bit
   */
  private setFlag(bit: bigint, enabled: boolean): void {
    if (enabled) {
      this.value |= (1n << bit);
    } else {
      this.value &= ~(1n << bit);
    }
  }

  /**
   * Check if a flag is set
   */
  private getFlag(bit: bigint): boolean {
    return (this.value & (1n << bit)) !== 0n;
  }

  // ==================== Data Field Setters ====================

  /**
   * Set allowed sender (last 80 bits of address)
   * Use 0 to allow any sender
   * @param address Allowed taker address (or 0x0 for any)
   */
  withAllowedSender(address: string): this {
    if (address === '0x0000000000000000000000000000000000000000' || address === '0x0') {
      this.setRange(MakerTraits.ALLOWED_SENDER_RANGE, 0n);
    } else {
      // Extract last 10 bytes (80 bits) of the address
      const addressBigInt = BigInt(address);
      const last80Bits = addressBigInt & UINT_80_MAX;
      this.setRange(MakerTraits.ALLOWED_SENDER_RANGE, last80Bits);
    }
    return this;
  }

  /**
   * Set expiration timestamp
   * @param timestamp Unix timestamp in seconds
   */
  withExpiration(timestamp: bigint): this {
    if (timestamp > UINT_40_MAX) {
      throw new Error(`Expiration ${timestamp} exceeds 40-bit max (${UINT_40_MAX})`);
    }
    this.setRange(MakerTraits.EXPIRATION_RANGE, timestamp);
    return this;
  }

  /**
   * Set nonce for replay protection
   * @param nonce Nonce value (max 40 bits)
   */
  withNonce(nonce: bigint): this {
    if (nonce > UINT_40_MAX) {
      throw new Error(`Nonce ${nonce} exceeds 40-bit max (${UINT_40_MAX})`);
    }
    this.setRange(MakerTraits.NONCE_RANGE, nonce);
    return this;
  }

  /**
   * Set series for batch cancellation
   * @param series Series value (max 40 bits)
   */
  withSeries(series: bigint): this {
    if (series > UINT_40_MAX) {
      throw new Error(`Series ${series} exceeds 40-bit max (${UINT_40_MAX})`);
    }
    this.setRange(MakerTraits.SERIES_RANGE, series);
    return this;
  }

  // ==================== Flag Setters ====================

  /**
   * Enable unwrapping WETH to native token for maker
   */
  enableNativeUnwrap(): this {
    this.setFlag(MakerTraits.UNWRAP_WETH_FLAG, true);
    return this;
  }

  /**
   * Disable native unwrap flag
   */
  disableNativeUnwrap(): this {
    this.setFlag(MakerTraits.UNWRAP_WETH_FLAG, false);
    return this;
  }

  /**
   * Enable Permit2 for token approvals
   */
  enablePermit2(): this {
    this.setFlag(MakerTraits.USE_PERMIT2_FLAG, true);
    return this;
  }

  /**
   * Mark order as having extension data
   */
  enableExtension(): this {
    this.setFlag(MakerTraits.HAS_EXTENSION_FLAG, true);
    return this;
  }

  /**
   * Enable epoch manager check
   */
  enableEpochManagerCheck(): this {
    this.setFlag(MakerTraits.NEED_CHECK_EPOCH_MANAGER_FLAG, true);
    return this;
  }

  /**
   * Enable post-interaction callback
   */
  enablePostInteraction(): this {
    this.setFlag(MakerTraits.POST_INTERACTION_CALL_FLAG, true);
    return this;
  }

  /**
   * Enable pre-interaction callback
   */
  enablePreInteraction(): this {
    this.setFlag(MakerTraits.PRE_INTERACTION_CALL_FLAG, true);
    return this;
  }

  /**
   * Allow multiple partial fills
   */
  allowMultipleFills(): this {
    this.setFlag(MakerTraits.ALLOW_MULTIPLE_FILLS_FLAG, true);
    return this;
  }

  /**
   * Disable partial fills entirely (all-or-nothing)
   */
  disablePartialFills(): this {
    this.setFlag(MakerTraits.NO_PARTIAL_FILLS_FLAG, true);
    return this;
  }

  // ==================== Getters ====================

  /**
   * Get allowed sender value
   */
  getAllowedSender(): bigint {
    return this.getRange(MakerTraits.ALLOWED_SENDER_RANGE);
  }

  /**
   * Get expiration timestamp
   */
  getExpiration(): bigint {
    return this.getRange(MakerTraits.EXPIRATION_RANGE);
  }

  /**
   * Get nonce value
   */
  getNonce(): bigint {
    return this.getRange(MakerTraits.NONCE_RANGE);
  }

  /**
   * Get series value
   */
  getSeries(): bigint {
    return this.getRange(MakerTraits.SERIES_RANGE);
  }

  /**
   * Check if native unwrap is enabled
   */
  isNativeUnwrapEnabled(): boolean {
    return this.getFlag(MakerTraits.UNWRAP_WETH_FLAG);
  }

  /**
   * Check if Permit2 is enabled
   */
  isPermit2Enabled(): boolean {
    return this.getFlag(MakerTraits.USE_PERMIT2_FLAG);
  }

  /**
   * Check if order has extension
   */
  hasExtension(): boolean {
    return this.getFlag(MakerTraits.HAS_EXTENSION_FLAG);
  }

  /**
   * Check if partial fills are disabled
   */
  isPartialFillsDisabled(): boolean {
    return this.getFlag(MakerTraits.NO_PARTIAL_FILLS_FLAG);
  }

  /**
   * Check if multiple fills are allowed
   */
  isMultipleFillsAllowed(): boolean {
    return this.getFlag(MakerTraits.ALLOW_MULTIPLE_FILLS_FLAG);
  }

  // ==================== Output ====================

  /**
   * Get the packed uint256 value as bigint
   */
  asBigInt(): bigint {
    return this.value;
  }

  /**
   * Get the packed uint256 value as hex string
   */
  asHex(): string {
    return '0x' + this.value.toString(16).padStart(64, '0');
  }

  /**
   * Get string representation for debugging
   */
  toString(): string {
    return `MakerTraits(expiration=${this.getExpiration()}, nonce=${this.getNonce()}, series=${this.getSeries()}, flags=${this.value >> 200n})`;
  }

  // ==================== Static Factory Methods ====================

  /**
   * Create MakerTraits from bigint value
   */
  static fromBigInt(value: bigint): MakerTraits {
    return new MakerTraits(value);
  }

  /**
   * Create MakerTraits from hex string
   */
  static fromHex(hex: string): MakerTraits {
    return new MakerTraits(BigInt(hex));
  }

  /**
   * Create default MakerTraits for RFQ order
   * - Sets expiration, nonce
   * - Disables partial fills (common for RFQ)
   */
  static forRfq(expiration: bigint, nonce: bigint): MakerTraits {
    return new MakerTraits()
      .withExpiration(expiration)
      .withNonce(nonce)
      .disablePartialFills();
  }
}
