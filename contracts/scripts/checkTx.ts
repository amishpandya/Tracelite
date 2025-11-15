import { ethers } from "hardhat";

async function main() {
  const txHash = "0x68aa6b3ea178fdd6f5e87b03023308ca10e3b16f8762b2db8a25f7e85faa486b";
  const receipt = await ethers.provider.getTransactionReceipt(txHash);
  console.log(receipt ? receipt : "⏳ Still pending...");
}
main();
