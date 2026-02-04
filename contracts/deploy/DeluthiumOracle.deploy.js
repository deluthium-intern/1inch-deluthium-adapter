/**
 * DeluthiumOracle Deployment Script
 * 
 * Run with: npx hardhat run deploy/DeluthiumOracle.deploy.js --network <network>
 * 
 * Environment Variables:
 *   PRICE_UPDATER - Address that will push prices
 */

const { ethers } = require('hardhat');

async function main() {
  const [deployer] = await ethers.getSigners();
  
  console.log('Deploying DeluthiumOracle with account:', deployer.address);
  console.log('Account balance:', (await deployer.provider.getBalance(deployer.address)).toString());

  // Get price updater address from env or use deployer
  const priceUpdater = process.env.PRICE_UPDATER || deployer.address;
  console.log('Price Updater:', priceUpdater);

  // Deploy oracle
  const DeluthiumOracle = await ethers.getContractFactory('DeluthiumOracle');
  const oracle = await DeluthiumOracle.deploy(priceUpdater);

  await oracle.waitForDeployment();
  const address = await oracle.getAddress();

  console.log('DeluthiumOracle deployed to:', address);
  console.log('');
  console.log('Verify with:');
  console.log(`npx hardhat verify --network <network> ${address} ${priceUpdater}`);

  return { oracle, address };
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

module.exports = main;
