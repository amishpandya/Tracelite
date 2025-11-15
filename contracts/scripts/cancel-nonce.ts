import { ethers } from "hardhat";

async function main() {
  const [signer] = await ethers.getSigners();
  const force = process.env.FORCE_NONCE;
  if (!force) throw new Error("Set FORCE_NONCE to the stuck nonce");
  const nonce = Number(force);

  const gasGwei = BigInt(process.env.GAS_PRICE_GWEI || "70"); // higher than the pending tx
  const gasPrice = gasGwei * 1_000_000_000n;

  console.log("Signing cancel tx:", {
    from: signer.address,
    to: signer.address,
    value: "0",
    gasLimit: 21000,
    gasPrice: gasPrice.toString(),
    nonce,
  });

  const tx = await signer.sendTransaction({
    to: signer.address,
    value: 0,
    gasLimit: 21_000,
    gasPrice,
    nonce,
  });

  console.log("🧾 cancel tx hash:", tx.hash);
  const rc = await tx.wait(1);
  console.log("✅ cancel mined in block:", rc?.blockNumber);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
