/**
 * DeluthiumOracle Hardhat Tests
 * 
 * Run with: npx hardhat test test/DeluthiumOracle.test.js
 */

const { expect } = require('chai');
const { ethers } = require('hardhat');

describe('DeluthiumOracle', function () {
  let oracle;
  let owner;
  let priceUpdater;
  let user;
  
  const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';
  const USDT = '0x55d398326f99059fF775485246999027B3197955';
  const NONE = '0xFFfFfFffFFfffFFfFFfFFFFFffFFFffffFfFFFfF';

  beforeEach(async function () {
    [owner, priceUpdater, user] = await ethers.getSigners();
    
    const DeluthiumOracle = await ethers.getContractFactory('DeluthiumOracle');
    oracle = await DeluthiumOracle.deploy(priceUpdater.address);
    await oracle.waitForDeployment();
  });

  describe('Deployment', function () {
    it('should set the correct owner', async function () {
      expect(await oracle.owner()).to.equal(owner.address);
    });

    it('should set the correct price updater', async function () {
      expect(await oracle.priceUpdater()).to.equal(priceUpdater.address);
    });

    it('should set default max price age to 300 seconds', async function () {
      expect(await oracle.maxPriceAge()).to.equal(300);
    });

    it('should revert with zero address for price updater', async function () {
      const DeluthiumOracle = await ethers.getContractFactory('DeluthiumOracle');
      await expect(
        DeluthiumOracle.deploy(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(oracle, 'ZeroAddress');
    });
  });

  describe('updatePrice', function () {
    const rate = ethers.parseEther('300'); // 1 WBNB = 300 USDT
    const weight = ethers.parseEther('1000');

    it('should update price successfully', async function () {
      await oracle.connect(priceUpdater).updatePrice(WBNB, USDT, rate, weight);
      
      const [returnedRate, returnedWeight] = await oracle.getRate(
        WBNB, USDT, ethers.ZeroAddress, 0
      );
      
      expect(returnedRate).to.equal(rate);
      expect(returnedWeight).to.equal(weight);
    });

    it('should emit PriceUpdated event', async function () {
      await expect(oracle.connect(priceUpdater).updatePrice(WBNB, USDT, rate, weight))
        .to.emit(oracle, 'PriceUpdated')
        .withArgs(WBNB, USDT, rate, weight);
    });

    it('should revert when called by non-updater', async function () {
      await expect(
        oracle.connect(user).updatePrice(WBNB, USDT, rate, weight)
      ).to.be.revertedWithCustomError(oracle, 'UnauthorizedUpdater');
    });
  });

  describe('batchUpdatePrices', function () {
    const srcTokens = [WBNB, USDT];
    const dstTokens = [USDT, WBNB];
    const rates = [ethers.parseEther('300'), ethers.parseEther('0.00333')];
    const weights = [ethers.parseEther('1000'), ethers.parseEther('1000')];

    it('should batch update prices successfully', async function () {
      await oracle.connect(priceUpdater).batchUpdatePrices(
        srcTokens, dstTokens, rates, weights
      );
      
      const [rate1] = await oracle.getRate(WBNB, USDT, ethers.ZeroAddress, 0);
      const [rate2] = await oracle.getRate(USDT, WBNB, ethers.ZeroAddress, 0);
      
      expect(rate1).to.equal(rates[0]);
      expect(rate2).to.equal(rates[1]);
    });

    it('should revert with mismatched array lengths', async function () {
      await expect(
        oracle.connect(priceUpdater).batchUpdatePrices(
          srcTokens, [USDT], rates, weights
        )
      ).to.be.revertedWithCustomError(oracle, 'InvalidArrayLength');
    });

    it('should emit events for each price', async function () {
      await expect(
        oracle.connect(priceUpdater).batchUpdatePrices(srcTokens, dstTokens, rates, weights)
      )
        .to.emit(oracle, 'PriceUpdated')
        .withArgs(WBNB, USDT, rates[0], weights[0]);
    });
  });

  describe('getRate', function () {
    const rate = ethers.parseEther('300');
    const weight = ethers.parseEther('1000');

    beforeEach(async function () {
      await oracle.connect(priceUpdater).updatePrice(WBNB, USDT, rate, weight);
    });

    it('should return rate and weight for valid price', async function () {
      const [returnedRate, returnedWeight] = await oracle.getRate(
        WBNB, USDT, ethers.ZeroAddress, 0
      );
      
      expect(returnedRate).to.equal(rate);
      expect(returnedWeight).to.equal(weight);
    });

    it('should work with NONE connector', async function () {
      const [returnedRate] = await oracle.getRate(WBNB, USDT, NONE, 0);
      expect(returnedRate).to.equal(rate);
    });

    it('should revert with non-NONE connector', async function () {
      await expect(
        oracle.getRate(WBNB, USDT, WBNB, 0)
      ).to.be.revertedWithCustomError(oracle, 'ConnectorShouldBeNone');
    });

    it('should return zero for price below threshold', async function () {
      const [returnedRate, returnedWeight] = await oracle.getRate(
        WBNB, USDT, ethers.ZeroAddress, ethers.parseEther('2000')
      );
      
      expect(returnedRate).to.equal(0);
      expect(returnedWeight).to.equal(0);
    });

    it('should return zero for non-existent pair', async function () {
      const [returnedRate, returnedWeight] = await oracle.getRate(
        USDT, WBNB, ethers.ZeroAddress, 0
      );
      
      expect(returnedRate).to.equal(0);
      expect(returnedWeight).to.equal(0);
    });

    it('should return zero for stale price', async function () {
      // Increase time by maxPriceAge + 1
      await ethers.provider.send('evm_increaseTime', [301]);
      await ethers.provider.send('evm_mine');
      
      const [returnedRate, returnedWeight] = await oracle.getRate(
        WBNB, USDT, ethers.ZeroAddress, 0
      );
      
      expect(returnedRate).to.equal(0);
      expect(returnedWeight).to.equal(0);
    });
  });

  describe('Admin functions', function () {
    it('should allow owner to change price updater', async function () {
      await oracle.connect(owner).setPriceUpdater(user.address);
      expect(await oracle.priceUpdater()).to.equal(user.address);
    });

    it('should emit PriceUpdaterChanged event', async function () {
      await expect(oracle.connect(owner).setPriceUpdater(user.address))
        .to.emit(oracle, 'PriceUpdaterChanged')
        .withArgs(priceUpdater.address, user.address);
    });

    it('should revert when non-owner changes price updater', async function () {
      await expect(
        oracle.connect(user).setPriceUpdater(user.address)
      ).to.be.revertedWithCustomError(oracle, 'OwnableUnauthorizedAccount');
    });

    it('should revert when setting zero address as price updater', async function () {
      await expect(
        oracle.connect(owner).setPriceUpdater(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(oracle, 'ZeroAddress');
    });

    it('should allow owner to change max price age', async function () {
      await oracle.connect(owner).setMaxPriceAge(600);
      expect(await oracle.maxPriceAge()).to.equal(600);
    });
  });
});
