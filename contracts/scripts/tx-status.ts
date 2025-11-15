import { ethers } from "hardhat";

const TX = process.env.TX_HASH!; // set TX_HASH in env

async function main() {
  if (!TX) throw new Error("Set TX_HASH env var");
  const tx = await ethers.provider.getTransaction(TX);
  console.log("tx:", tx ? { hash: tx.hash, nonce: tx.nonce, from: tx.from, gasPrice: tx.gasPrice?.toString() } : "not found");

  const rc = await ethers.provider.getTransactionReceipt(TX);
  if (!rc) {
    console.log("receipt: PENDING (or not found)");
  } else {
    console.log("receipt:", {
      status: rc.status, // 1 success, 0 failed
      blockNumber: rc.blockNumber,
      contractAddress: rc.contractAddress,
      gasUsed: rc.gasUsed.toString(),
    });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
