/**
 * Validation unit tests
 */

import {
  validateDeluthiumQuote,
  validateOneInchOrder,
  assertValidDeluthiumQuote,
  isValidAddress,
  isNativeToken,
  calculateSlippage,
  isSlippageAcceptable
} from '../src/validation';
import { DeluthiumQuote, OneInchOrderV4 } from '../src/types';
import { ZERO_ADDRESS, NATIVE_TOKEN_ADDRESS } from '../src/constants';

describe('validation', () => {
  const validQuote: DeluthiumQuote = {
    quoteId: 'quote-123',
    srcChainId: 56,
    dstChainId: 56,
    inputToken: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
    outputToken: '0x55d398326f99059fF775485246999027B3197955',
    amountIn: '1000000000000000000',
    amountOut: '100000000',
    to: '0x1234567890123456789012345678901234567890',
    deadline: Math.floor(Date.now() / 1000) + 300,
    nonce: '1'
  };

  describe('validateDeluthiumQuote', () => {
    it('should pass for valid quote', () => {
      const result = validateDeluthiumQuote(validQuote);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail for empty quoteId', () => {
      const quote = { ...validQuote, quoteId: '' };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'quoteId')).toBe(true);
    });

    it('should fail for zero amountIn', () => {
      const quote = { ...validQuote, amountIn: '0' };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'amountIn')).toBe(true);
    });

    it('should fail for negative amountIn', () => {
      const quote = { ...validQuote, amountIn: '-100' };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
    });

    it('should fail for zero amountOut', () => {
      const quote = { ...validQuote, amountOut: '0' };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'amountOut')).toBe(true);
    });

    it('should fail for expired quote', () => {
      const quote = { ...validQuote, deadline: Math.floor(Date.now() / 1000) - 100 };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'deadline')).toBe(true);
    });

    it('should fail for deadline too far in future', () => {
      const quote = { ...validQuote, deadline: Math.floor(Date.now() / 1000) + 7200 };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'deadline')).toBe(true);
    });

    it('should fail for invalid inputToken address', () => {
      const quote = { ...validQuote, inputToken: 'not-an-address' };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'inputToken')).toBe(true);
    });

    it('should fail for invalid outputToken address', () => {
      const quote = { ...validQuote, outputToken: '0x123' };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'outputToken')).toBe(true);
    });

    it('should fail for invalid recipient address', () => {
      const quote = { ...validQuote, to: 'invalid' };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'to')).toBe(true);
    });

    it('should fail for cross-chain swap', () => {
      const quote = { ...validQuote, srcChainId: 56, dstChainId: 1 };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'chainId')).toBe(true);
    });

    it('should collect all errors', () => {
      const quote = {
        ...validQuote,
        quoteId: '',
        amountIn: '0',
        amountOut: '0'
      };
      const result = validateDeluthiumQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('assertValidDeluthiumQuote', () => {
    it('should not throw for valid quote', () => {
      expect(() => assertValidDeluthiumQuote(validQuote)).not.toThrow();
    });

    it('should throw for invalid quote', () => {
      const quote = { ...validQuote, amountIn: '0' };
      expect(() => assertValidDeluthiumQuote(quote)).toThrow('Invalid Deluthium quote');
    });
  });

  describe('validateOneInchOrder', () => {
    const validOrder: OneInchOrderV4 = {
      salt: 12345n,
      maker: '0x1234567890123456789012345678901234567890',
      receiver: '0x1234567890123456789012345678901234567890',
      makerAsset: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
      takerAsset: '0x55d398326f99059fF775485246999027B3197955',
      makingAmount: 1000000000000000000n,
      takingAmount: 100000000n,
      makerTraits: 0n
    };

    it('should pass for valid order', () => {
      const result = validateOneInchOrder(validOrder);
      expect(result.valid).toBe(true);
    });

    it('should fail for zero makingAmount', () => {
      const order = { ...validOrder, makingAmount: 0n };
      const result = validateOneInchOrder(order);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'makingAmount')).toBe(true);
    });

    it('should fail for invalid maker address', () => {
      const order = { ...validOrder, maker: 'invalid' };
      const result = validateOneInchOrder(order);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'maker')).toBe(true);
    });
  });

  describe('isValidAddress', () => {
    it('should return true for valid address', () => {
      expect(isValidAddress('0x1234567890123456789012345678901234567890')).toBe(true);
    });

    it('should return true for lowercase address', () => {
      expect(isValidAddress('0xabcdef1234567890123456789012345678901234')).toBe(true);
    });

    it('should return true for uppercase address', () => {
      expect(isValidAddress('0xABCDEF1234567890123456789012345678901234')).toBe(true);
    });

    it('should return false for short address', () => {
      expect(isValidAddress('0x1234567890')).toBe(false);
    });

    it('should return false for address without 0x', () => {
      expect(isValidAddress('1234567890123456789012345678901234567890')).toBe(false);
    });

    it('should return false for invalid characters', () => {
      expect(isValidAddress('0xGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG')).toBe(false);
    });
  });

  describe('isNativeToken', () => {
    it('should return true for zero address', () => {
      expect(isNativeToken(ZERO_ADDRESS)).toBe(true);
    });

    it('should return true for native token address', () => {
      expect(isNativeToken(NATIVE_TOKEN_ADDRESS)).toBe(true);
    });

    it('should return true for lowercase native token', () => {
      expect(isNativeToken(NATIVE_TOKEN_ADDRESS.toLowerCase())).toBe(true);
    });

    it('should return false for regular token', () => {
      expect(isNativeToken('0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c')).toBe(false);
    });
  });

  describe('calculateSlippage', () => {
    it('should return 0 for equal values', () => {
      expect(calculateSlippage(1000n, 1000n)).toBe(0);
    });

    it('should calculate correct positive slippage', () => {
      // 10% slippage: expected 1000, got 900
      const slippage = calculateSlippage(1000n, 900n);
      expect(slippage).toBe(10);
    });

    it('should calculate correct negative slippage', () => {
      // 10% slippage: expected 1000, got 1100
      const slippage = calculateSlippage(1000n, 1100n);
      expect(slippage).toBe(10);
    });

    it('should handle zero expected', () => {
      expect(calculateSlippage(0n, 1000n)).toBe(0);
    });
  });

  describe('isSlippageAcceptable', () => {
    it('should return true for slippage within bounds', () => {
      expect(isSlippageAcceptable(1000n, 960n, 5)).toBe(true);
    });

    it('should return false for slippage exceeding bounds', () => {
      expect(isSlippageAcceptable(1000n, 900n, 5)).toBe(false);
    });

    it('should use default max slippage', () => {
      // Default is 5%, 6% slippage should fail
      expect(isSlippageAcceptable(1000n, 940n)).toBe(false);
    });
  });
});
