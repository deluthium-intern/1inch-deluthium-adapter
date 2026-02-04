/**
 * MakerTraits unit tests
 */

import { MakerTraits } from '../src/MakerTraits';
import { UINT_40_MAX } from '../src/constants';

describe('MakerTraits', () => {
  describe('constructor', () => {
    it('should create empty traits by default', () => {
      const traits = new MakerTraits();
      expect(traits.asBigInt()).toBe(0n);
    });

    it('should accept initial value', () => {
      const traits = new MakerTraits(12345n);
      expect(traits.asBigInt()).toBe(12345n);
    });
  });

  describe('expiration', () => {
    it('should set expiration in bits 80-119', () => {
      const traits = new MakerTraits();
      const expiration = 1700000000n; // Unix timestamp

      traits.withExpiration(expiration);

      // Verify expiration is in correct bit range
      const value = traits.asBigInt();
      const extracted = (value >> 80n) & ((1n << 40n) - 1n);
      expect(extracted).toBe(expiration);
    });

    it('should preserve other fields when setting expiration', () => {
      const traits = new MakerTraits();
      const nonce = 12345n;
      const expiration = 1700000000n;

      traits.withNonce(nonce).withExpiration(expiration);

      expect(traits.getNonce()).toBe(nonce);
      expect(traits.getExpiration()).toBe(expiration);
    });

    it('should throw if expiration exceeds 40-bit max', () => {
      const traits = new MakerTraits();
      const tooLarge = UINT_40_MAX + 1n;

      expect(() => traits.withExpiration(tooLarge)).toThrow();
    });
  });

  describe('nonce', () => {
    it('should set nonce in bits 120-159', () => {
      const traits = new MakerTraits();
      const nonce = 54321n;

      traits.withNonce(nonce);

      const value = traits.asBigInt();
      const extracted = (value >> 120n) & ((1n << 40n) - 1n);
      expect(extracted).toBe(nonce);
    });

    it('should throw if nonce exceeds 40-bit max', () => {
      const traits = new MakerTraits();
      const tooLarge = UINT_40_MAX + 1n;

      expect(() => traits.withNonce(tooLarge)).toThrow();
    });
  });

  describe('series', () => {
    it('should set series in bits 160-199', () => {
      const traits = new MakerTraits();
      const series = 999n;

      traits.withSeries(series);

      const value = traits.asBigInt();
      const extracted = (value >> 160n) & ((1n << 40n) - 1n);
      expect(extracted).toBe(series);
    });

    it('should throw if series exceeds 40-bit max', () => {
      const traits = new MakerTraits();
      const tooLarge = UINT_40_MAX + 1n;

      expect(() => traits.withSeries(tooLarge)).toThrow();
    });
  });

  describe('allowedSender', () => {
    it('should set allowed sender (last 80 bits of address)', () => {
      const traits = new MakerTraits();
      const address = '0x1234567890123456789012345678901234567890';

      traits.withAllowedSender(address);

      const extracted = traits.getAllowedSender();
      // Should match last 10 bytes (80 bits) of address
      const expected = BigInt(address) & ((1n << 80n) - 1n);
      expect(extracted).toBe(expected);
    });

    it('should set zero for zero address', () => {
      const traits = new MakerTraits();
      traits.withAllowedSender('0x0000000000000000000000000000000000000000');

      expect(traits.getAllowedSender()).toBe(0n);
    });
  });

  describe('flags', () => {
    it('should set UNWRAP_WETH flag at bit 247', () => {
      const traits = new MakerTraits();
      traits.enableNativeUnwrap();

      const value = traits.asBigInt();
      const flagSet = (value & (1n << 247n)) !== 0n;
      expect(flagSet).toBe(true);
      expect(traits.isNativeUnwrapEnabled()).toBe(true);
    });

    it('should disable UNWRAP_WETH flag', () => {
      const traits = new MakerTraits();
      traits.enableNativeUnwrap().disableNativeUnwrap();

      expect(traits.isNativeUnwrapEnabled()).toBe(false);
    });

    it('should set NO_PARTIAL_FILLS flag at bit 255', () => {
      const traits = new MakerTraits();
      traits.disablePartialFills();

      const value = traits.asBigInt();
      const flagSet = (value & (1n << 255n)) !== 0n;
      expect(flagSet).toBe(true);
      expect(traits.isPartialFillsDisabled()).toBe(true);
    });

    it('should set ALLOW_MULTIPLE_FILLS flag at bit 254', () => {
      const traits = new MakerTraits();
      traits.allowMultipleFills();

      const value = traits.asBigInt();
      const flagSet = (value & (1n << 254n)) !== 0n;
      expect(flagSet).toBe(true);
      expect(traits.isMultipleFillsAllowed()).toBe(true);
    });

    it('should set Permit2 flag', () => {
      const traits = new MakerTraits();
      traits.enablePermit2();

      expect(traits.isPermit2Enabled()).toBe(true);
    });

    it('should set extension flag', () => {
      const traits = new MakerTraits();
      traits.enableExtension();

      expect(traits.hasExtension()).toBe(true);
    });
  });

  describe('chaining', () => {
    it('should support method chaining', () => {
      const traits = new MakerTraits()
        .withExpiration(1700000000n)
        .withNonce(12345n)
        .withSeries(1n)
        .enableNativeUnwrap()
        .disablePartialFills();

      expect(traits.getExpiration()).toBe(1700000000n);
      expect(traits.getNonce()).toBe(12345n);
      expect(traits.getSeries()).toBe(1n);
      expect(traits.isNativeUnwrapEnabled()).toBe(true);
      expect(traits.isPartialFillsDisabled()).toBe(true);
    });
  });

  describe('static factory methods', () => {
    it('should create from bigint', () => {
      const original = new MakerTraits()
        .withExpiration(1700000000n)
        .withNonce(12345n);

      const recreated = MakerTraits.fromBigInt(original.asBigInt());

      expect(recreated.getExpiration()).toBe(1700000000n);
      expect(recreated.getNonce()).toBe(12345n);
    });

    it('should create from hex', () => {
      const hex = '0x1234';
      const traits = MakerTraits.fromHex(hex);

      expect(traits.asBigInt()).toBe(BigInt(hex));
    });

    it('should create for RFQ with defaults', () => {
      const expiration = 1700000000n;
      const nonce = 54321n;

      const traits = MakerTraits.forRfq(expiration, nonce);

      expect(traits.getExpiration()).toBe(expiration);
      expect(traits.getNonce()).toBe(nonce);
      expect(traits.isPartialFillsDisabled()).toBe(true);
    });
  });

  describe('output formats', () => {
    it('should output as hex with proper padding', () => {
      const traits = new MakerTraits();
      const hex = traits.asHex();

      expect(hex).toMatch(/^0x[0-9a-f]{64}$/);
    });

    it('should output debug string', () => {
      const traits = new MakerTraits()
        .withExpiration(1700000000n)
        .withNonce(12345n);

      const str = traits.toString();

      expect(str).toContain('expiration=1700000000');
      expect(str).toContain('nonce=12345');
    });
  });

  describe('bit layout verification', () => {
    it('should have non-overlapping bit ranges', () => {
      // Set all fields and verify they don't interfere
      const traits = new MakerTraits()
        .withAllowedSender('0xFFFFFFFFFFFFFFFFFFFF') // Max 80-bit address portion
        .withExpiration(UINT_40_MAX) // Max expiration
        .withNonce(UINT_40_MAX) // Max nonce
        .withSeries(UINT_40_MAX) // Max series
        .enableNativeUnwrap()
        .disablePartialFills();

      // Verify each field independently
      expect(traits.getAllowedSender()).toBe((1n << 80n) - 1n);
      expect(traits.getExpiration()).toBe(UINT_40_MAX);
      expect(traits.getNonce()).toBe(UINT_40_MAX);
      expect(traits.getSeries()).toBe(UINT_40_MAX);
      expect(traits.isNativeUnwrapEnabled()).toBe(true);
      expect(traits.isPartialFillsDisabled()).toBe(true);
    });
  });
});
