const hre = require("hardhat");

async function main() {
  console.log("🚀 Deploying A2A Encrypted Network contracts...");

  // Deploy EncryptedAgentRegistry
  console.log("\n📝 Deploying EncryptedAgentRegistry...");
  const EncryptedAgentRegistry = await hre.ethers.getContractFactory("EncryptedAgentRegistry");
  const registry = await EncryptedAgentRegistry.deploy();
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();
  console.log("✅ EncryptedAgentRegistry deployed to:", registryAddress);

  // Deploy EncryptedMessageRouter
  console.log("\n📝 Deploying EncryptedMessageRouter...");
  const EncryptedMessageRouter = await hre.ethers.getContractFactory("EncryptedMessageRouter");
  const router = await EncryptedMessageRouter.deploy();
  await router.waitForDeployment();
  const routerAddress = await router.getAddress();
  console.log("✅ EncryptedMessageRouter deployed to:", routerAddress);

  console.log("\n🎉 Deployment complete!");
  console.log("\n📋 Contract Addresses:");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("EncryptedAgentRegistry:", registryAddress);
  console.log("EncryptedMessageRouter:", routerAddress);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  console.log("\n🔧 Next steps:");
  console.log("1. Save these contract addresses");
  console.log("2. Update your frontend configuration");
  console.log("3. Verify contracts on block explorer:");
  console.log(`   npx hardhat verify --network <network> ${registryAddress}`);
  console.log(`   npx hardhat verify --network <network> ${routerAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
