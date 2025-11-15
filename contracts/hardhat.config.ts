import * as dotenv from "dotenv";
import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";

dotenv.config();

const priv = (process.env.DEPLOYER_PRIVATE_KEY || "").startsWith("0x")
  ? process.env.DEPLOYER_PRIVATE_KEY!
  : `0x${process.env.DEPLOYER_PRIVATE_KEY || ""}`;

const gasPriceWei = BigInt((process.env.GAS_PRICE_GWEI || "20")) * 1_000_000_000n;

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.21",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    didlab: {
      url: process.env.DIDLAB_RPC_URL || "",
      chainId: Number(process.env.CHAIN_ID || "252501"),
      accounts: [priv],
      // Force legacy transactions (works best on DIDLab/Besu)
      // We’ll also set gasPrice per-tx in the script, but this helps estimates.
      gasPrice: Number(gasPriceWei),
      timeout: 120000,
    },
    localhost: { url: "http://127.0.0.1:8545" }
  }
};

export default config;
