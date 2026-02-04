/**
 * DeluthiumAdapter unit tests
 */

import { DeluthiumAdapter, createDeluthiumAdapter } from '../src/DeluthiumAdapter';
import { PrivateKeySigner } from '../src/signer';
import { NonceManager } from '../src/NonceManager';
import { MakerTraits } from '../src/MakerTraits';
import { DeluthiumQuote } from '../src/types';
import { ChainId, WRAPPED_NATIVE_TOKENS, ZERO_ADDRESS } from '../src/constants';

describe('DeluthiumAdapter', () => {
  const testPrivateKey = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
  const testMmVault = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
  
  let signer: PrivateKeySigner;
  let adapter: DeluthiumAdapter;

  const createValidQuote = (overrides?: Partial<DeluthiumQuote>): DeluthiumQuote => ({
    quoteId: 'test-quote-123',
    srcChainId: ChainId.BSC,
    dstChainId: ChainId.BSC,
    inputToken: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
    outputToken: '0x55d398326f99059fF775485246999027B3197955',
    amountIn: '1000000000000000000',
    amountOut: '300000000000000000000',
    to: '0x1234567890123456789012345678901234567890',
    deadline: Math.floor(Date.now() / 1000) + 300,
    nonce: '1',
    ...overrides
  });

  beforeEach(() => {
    signer = new PrivateKeySigner(testPrivateKey);
    adapter = new DeluthiumAdapter({
      chainId: ChainId.BSC,
      mmVaultAddress: testMmVault,
      signer
    });
  });

  describe('constructor', () => {
    it('should create adapter with valid config', () => {
      expect(adapter).toBeInstanceOf(DeluthiumAdapter);
      expect(adapter.getChainId()).toBe(ChainId.BSC);
      expect(adapter.getMmVaultAddress()).toBe(testMmVault);
    });

    it('should throw for missing mmVaultAddress', () => {
      expect(() => new DeluthiumAdapter({
        chainId: ChainId.BSC,
        mmVaultAddress: '',
        signer
      })).toThrow();
    });

    it('should throw for unsupported chain', () => {
      expect(() => new DeluthiumAdapter({
        chainId: 99999,
        mmVaultAddress: testMmVault,
        signer
      })).toThrow();
    });
  });

  describe('buildOneInchOrderFromDeluthium', () => {
    it('should transform Deluthium quote to 1inch order', () => {
      const quote = createValidQuote();
      const order = adapter.buildOneInchOrderFromDeluthium(quote);

      expect(order.makerAsset).toBe(quote.outputToken);
      expect(order.takerAsset).toBe(quote.inputToken);
      expect(order.makingAmount).toBe(BigInt(quote.amountOut));
      expect(order.takingAmount).toBe(BigInt(quote.amountIn));
      expect(order.maker).toBe(testMmVault);
    });

    it('should generate random salt for each order', () => {
      const quote = createValidQuote();
      const order1 = adapter.buildOneInchOrderFromDeluthium(quote);
      const order2 = adapter.buildOneInchOrderFromDeluthium(quote);

      expect(order1.salt).not.toBe(order2.salt);
    });

    it('should set expiration in makerTraits', () => {
      const deadline = Math.floor(Date.now() / 1000) + 300;
      const quote = createValidQuote({ deadline });
      const order = adapter.buildOneInchOrderFromDeluthium(quote);

      const traits = MakerTraits.fromBigInt(order.makerTraits);
      expect(traits.getExpiration()).toBe(BigInt(deadline));
    });

    it('should handle native token output', () => {
      const quote = createValidQuote({
        outputToken: ZERO_ADDRESS
      });
      const order = adapter.buildOneInchOrderFromDeluthium(quote);

      expect(order.makerAsset).toBe(WRAPPED_NATIVE_TOKENS[ChainId.BSC]);

      const traits = MakerTraits.fromBigInt(order.makerTraits);
      expect(traits.isNativeUnwrapEnabled()).toBe(true);
    });

    it('should handle native token input', () => {
      const quote = createValidQuote({
        inputToken: ZERO_ADDRESS
      });
      const order = adapter.buildOneInchOrderFromDeluthium(quote);

      expect(order.takerAsset).toBe(WRAPPED_NATIVE_TOKENS[ChainId.BSC]);
    });

    it('should disable partial fills for RFQ', () => {
      const quote = createValidQuote();
      const order = adapter.buildOneInchOrderFromDeluthium(quote);

      const traits = MakerTraits.fromBigInt(order.makerTraits);
      expect(traits.isPartialFillsDisabled()).toBe(true);
    });

    it('should throw for invalid quote', () => {
      const quote = createValidQuote({ amountIn: '0' });
      expect(() => adapter.buildOneInchOrderFromDeluthium(quote)).toThrow();
    });

    it('should throw for expired quote', () => {
      const quote = createValidQuote({
        deadline: Math.floor(Date.now() / 1000) - 100
      });
      expect(() => adapter.buildOneInchOrderFromDeluthium(quote)).toThrow();
    });
  });

  describe('signOneInchOrder', () => {
    it('should generate valid EIP-712 signature', async () => {
      const quote = createValidQuote();
      const order = adapter.buildOneInchOrderFromDeluthium(quote);
      const signature = await adapter.signOneInchOrder(order);

      expect(signature).toMatch(/^0x[0-9a-fA-F]{130}$/);
    });
  });

  describe('buildAndSignOrder', () => {
    it('should return order, signature, and hash', async () => {
      const quote = createValidQuote();
      const result = await adapter.buildAndSignOrder(quote);

      expect(result.order).toBeDefined();
      expect(result.signature).toMatch(/^0x[0-9a-fA-F]{130}$/);
      expect(result.orderHash).toMatch(/^0x[0-9a-fA-F]{64}$/);
    });
  });

  describe('build1inchRfqOrder', () => {
    it('should build lightweight RFQ order', () => {
      const quote = createValidQuote();
      const rfqOrder = adapter.build1inchRfqOrder(quote);

      expect(rfqOrder.makerAsset).toBe(quote.outputToken);
      expect(rfqOrder.takerAsset).toBe(quote.inputToken);
      expect(rfqOrder.makingAmount).toBe(BigInt(quote.amountOut));
      expect(rfqOrder.takingAmount).toBe(BigInt(quote.amountIn));
      expect(rfqOrder.maker).toBe(testMmVault);
      expect(rfqOrder.expiration).toBe(BigInt(quote.deadline));
    });

    it('should set allowedSender to zero by default', () => {
      const quote = createValidQuote();
      const rfqOrder = adapter.build1inchRfqOrder(quote);

      expect(rfqOrder.allowedSender).toBe(ZERO_ADDRESS);
    });
  });

  describe('nonce management', () => {
    it('should increment nonces', () => {
      const quote = createValidQuote();
      
      const order1 = adapter.buildOneInchOrderFromDeluthium(quote);
      const order2 = adapter.buildOneInchOrderFromDeluthium(quote);

      const traits1 = MakerTraits.fromBigInt(order1.makerTraits);
      const traits2 = MakerTraits.fromBigInt(order2.makerTraits);

      expect(traits2.getNonce()).not.toBe(traits1.getNonce());
    });

    it('should support custom nonce manager', () => {
      const customManager = new NonceManager(100n);
      adapter.setNonceManager(customManager);

      expect(adapter.getNonceManager().getEpoch()).toBe(100n);
    });

    it('should advance epoch', () => {
      const initialEpoch = adapter.getNonceManager().getEpoch();
      const newEpoch = adapter.advanceEpoch();

      expect(newEpoch).toBe(initialEpoch + 1n);
    });
  });

  describe('validateQuote', () => {
    it('should return valid for valid quote', () => {
      const quote = createValidQuote();
      const result = adapter.validateQuote(quote);

      expect(result.valid).toBe(true);
    });

    it('should return errors for invalid quote', () => {
      const quote = createValidQuote({ amountIn: '0' });
      const result = adapter.validateQuote(quote);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('getSignerAddress', () => {
    it('should return signer address', async () => {
      const address = await adapter.getSignerAddress();
      expect(address).toMatch(/^0x[0-9a-fA-F]{40}$/);
    });
  });

  describe('createDeluthiumAdapter factory', () => {
    it('should create adapter via factory function', () => {
      const factoryAdapter = createDeluthiumAdapter({
        chainId: ChainId.BASE,
        mmVaultAddress: testMmVault,
        signer
      });

      expect(factoryAdapter).toBeInstanceOf(DeluthiumAdapter);
      expect(factoryAdapter.getChainId()).toBe(ChainId.BASE);
    });
  });
});
