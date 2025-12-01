const hre = require("hardhat");

// Replace with your deployed contract addresses
const REGISTRY_ADDRESS = "YOUR_REGISTRY_ADDRESS";
const ROUTER_ADDRESS = "YOUR_ROUTER_ADDRESS";

async function main() {
  console.log("🔗 Connecting to A2A Encrypted Network contracts...\n");

  const [signer] = await hre.ethers.getSigners();
  console.log("Using account:", signer.address);

  // Connect to contracts
  const EncryptedAgentRegistry = await hre.ethers.getContractFactory("EncryptedAgentRegistry");
  const registry = EncryptedAgentRegistry.attach(REGISTRY_ADDRESS);

  const EncryptedMessageRouter = await hre.ethers.getContractFactory("EncryptedMessageRouter");
  const router = EncryptedMessageRouter.attach(ROUTER_ADDRESS);

  console.log("\n📊 Network Statistics:");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  const agentCount = await registry.getAgentCount();
  console.log("Total Agents:", agentCount.toString());

  const activeAgents = await registry.getActiveAgents();
  console.log("Active Agents:", activeAgents.length);

  const totalMessages = await router.getTotalMessageCount();
  console.log("Total Messages:", totalMessages.toString());

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  // Example: Register an agent
  console.log("📝 Example: Registering an agent with encrypted data...");

  // In production, these would be properly encrypted
  const encryptedName = "encrypted_agent_name_data";
  const encryptedPublicKey = "encrypted_public_key_data";
  const encryptedMetadata = "encrypted_metadata_json";

  try {
    const tx = await registry.registerAgent(
      encryptedName,
      encryptedPublicKey,
      encryptedMetadata
    );
    console.log("Transaction sent:", tx.hash);
    await tx.wait();
    console.log("✅ Agent registered successfully!\n");
  } catch (error) {
    console.log("ℹ️  Agent may already be registered or error occurred:", error.message, "\n");
  }

  // Get agent info
  try {
    console.log("📖 Fetching agent information...");
    const agentInfo = await registry.getAgent(signer.address);
    console.log("Agent Info:");
    console.log("  Owner:", agentInfo.owner);
    console.log("  Encrypted Name:", agentInfo.encryptedName.substring(0, 50) + "...");
    console.log("  Reputation:", agentInfo.reputation.toString());
    console.log("  Total Messages:", agentInfo.totalMessages.toString());
    console.log("  Is Active:", agentInfo.isActive);
    console.log("  Registered At:", new Date(Number(agentInfo.registeredAt) * 1000).toLocaleString());
  } catch (error) {
    console.log("ℹ️  Could not fetch agent info:", error.message);
  }

  console.log("\n✅ Interaction complete!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
