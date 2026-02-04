import { NonceManager, getDefaultNonceManager, resetDefaultNonceManager } from '../src/NonceManager';
import { UINT_40_MAX } from '../src/constants';

describe('NonceManager', () => {
  afterEach(() => { resetDefaultNonceManager(); });

  describe('constructor', () => {
    it('should create with default epoch 0', () => {
      const manager = new NonceManager();
      expect(manager.getEpoch()).toBe(0n);
    });

    it('should accept initial epoch', () => {
      const manager = new NonceManager(100n);
      expect(manager.getEpoch()).toBe(100n);
    });
  });

  describe('getNextNonce', () => {
    it('should return random nonce for new address', () => {
      const manager = new NonceManager();
      const nonce = manager.getNextNonce('0x1234567890123456789012345678901234567890');
      expect(nonce).toBeGreaterThanOrEqual(0n);
      expect(nonce).toBeLessThanOrEqual(UINT_40_MAX);
    });

    it('should increment nonce for same address', () => {
      const manager = new NonceManager();
      const address = '0x1234567890123456789012345678901234567890';
      const nonce1 = manager.getNextNonce(address);
      const nonce2 = manager.getNextNonce(address);
      expect(nonce2).toBe((nonce1 + 1n) & UINT_40_MAX);
    });

    it('should wrap at 40-bit max', () => {
      const manager = new NonceManager();
      const address = '0x1234567890123456789012345678901234567890';
      manager.setNonce(address, UINT_40_MAX);
      const nonce = manager.getNextNonce(address);
      expect(nonce).toBe(0n);
    });
  });

  describe('epoch management', () => {
    it('should advance epoch', () => {
      const manager = new NonceManager();
      const newEpoch = manager.advanceEpoch();
      expect(newEpoch).toBe(1n);
    });

    it('should wrap epoch at max', () => {
      const manager = new NonceManager(UINT_40_MAX);
      expect(manager.advanceEpoch()).toBe(0n);
    });
  });

  describe('singleton', () => {
    it('should return same instance', () => {
      const m1 = getDefaultNonceManager();
      const m2 = getDefaultNonceManager();
      expect(m1).toBe(m2);
    });
  });
});
