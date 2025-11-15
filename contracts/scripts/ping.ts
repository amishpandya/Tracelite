import { ethers } from "hardhat";

async function main() {
  const net = await ethers.provider.getNetwork();
  const [s] = await ethers.getSigners();
  const block = await ethers.provider.getBlockNumber();
  const chainHex = await ethers.provider.send("eth_chainId", []);

  console.log("ChainId (dec):", net.chainId.toString());
  console.log("ChainId (hex):", chainHex);         // expect 0x3da55
  console.log("Block number:", block);
  console.log("Deployer:", s.address);
  console.log("Balance (wei):", (await ethers.provider.getBalance(s.address)).toString());
}

main();
