require("@nomicfoundation/hardhat-toolbox");
require('dotenv').config();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.19",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    // Monad Devnet
    monad: {
      url: process.env.MONAD_RPC_URL || "https://devnet.monad.xyz",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
      chainId: 10143
    },
    // Localhost for testing
    localhost: {
      url: "http://127.0.0.1:8545"
    },
    // Hardhat network
    hardhat: {
      chainId: 31337
    }
  },
  etherscan: {
    apiKey: {
      monad: process.env.MONAD_API_KEY || "no-api-key-needed"
    },
    customChains: [
      {
        network: "monad",
        chainId: 10143,
        urls: {
          apiURL: "https://explorer.monad.xyz/api",
          browserURL: "https://explorer.monad.xyz"
        }
      }
    ]
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  }
};
