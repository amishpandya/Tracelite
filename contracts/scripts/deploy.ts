import { ethers, network } from "hardhat";
import fs from "fs";
import path from "path";

type Deployed = {
  name: string;
  address: string;
  txHash: string;
  blockNumber: number;
};

async function deployOne(
  name: string,
  args: any[] = [],
  opts: {
    // pass either legacy or EIP-1559 fees; here we’ll use legacy gasPrice
    gasPriceWei: bigint;
    // optional hard cap if you want
    gasCapWei?: bigint;
    // only use nonce to replace a stuck tx on first deploy
    nonce?: number;
  }
): Promise<Deployed> {
  const [deployer] = await ethers.getSigners();
  const Factory = await ethers.getContractFactory(name);

  // Build a deploy transaction to estimate
  const deployTx = await Factory.getDeployTransaction(...args);
  // Add a fee style for estimation (legacy gasPrice)
  const estimateReq = {
    ...deployTx,
    from: deployer.address,
    gasPrice: opts.gasPriceWei,
  };

  // 1) Estimate gas for creation
  const est = await ethers.provider.estimateGas(estimateReq);

  // 2) Check block gas limit and pick a safe buffer (e.g., +20% but under block limit - 50k)
  const block = await ethers.provider.getBlock("latest");
  const buffer = (est * 20n) / 100n; // +20%
  let gasLimit = est + buffer;

  if (!block) throw new Error("Failed to fetch latest block");
  const blockLimit = block.gasLimit; // bigint
  const headroom = 50_000n;
  const maxAllowed = blockLimit > headroom ? (blockLimit - headroom) : blockLimit;

  if (gasLimit > maxAllowed) gasLimit = maxAllowed;

  // (Optional) external hard cap
  if (opts.gasCapWei && gasLimit > opts.gasCapWei) gasLimit = opts.gasCapWei;

  // 3) Deploy with estimated gasLimit
  const overrides: any = {
    gasPrice: opts.gasPriceWei,
    gasLimit,
  };
  if (opts.nonce !== undefined) overrides.nonce = opts.nonce;

  console.log(`⏳ Deploying ${name}...`);
  console.log(`   estGas=${est.toString()}  using gasLimit=${gasLimit.toString()}  gasPrice=${Number(opts.gasPriceWei)/1e9} gwei`);

  const contract = await Factory.deploy(...args, overrides);
  const tx = contract.deploymentTransaction();
  if (!tx) throw new Error(`${name}: deploymentTransaction() missing`);

  console.log(`🧾 ${name} tx: ${tx.hash}`);

  const rc = await tx.wait(1);
  if (!rc) throw new Error(`${name}: no receipt after wait()`);

  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log(`✅ ${name} deployed at: ${address}  (block ${rc.blockNumber})`);

  return { name, address, txHash: tx.hash, blockNumber: rc.blockNumber };
}

async function main() {
  console.log(`▶ Network: ${network.name}`);
  const [deployer] = await ethers.getSigners();
  const bal = await ethers.provider.getBalance(deployer.address);
  console.log(`▶ Deployer: ${deployer.address}`);
  console.log(`▶ Balance:  ${bal.toString()} wei`);

  const gasGwei = BigInt(process.env.GAS_PRICE_GWEI || "20"); // 20 gwei worked for ActorRegistry
  const gasPriceWei = gasGwei * 1_000_000_000n;

  // 1) ActorRegistry
  const reg = await deployOne("ActorRegistry", [], { gasPriceWei });
  const actorAddr = reg.address;

  // 2) TraceNFT (no constructor args)
  const nft = await deployOne("TraceNFT", [], { gasPriceWei });
  const nftAddr = nft.address;

  // Optional MINTER grant (if exposed)
  try {
    const traceNft = await ethers.getContractAt("TraceNFT", nftAddr);
    if ((traceNft as any).MINTER) {
      const MINTER = await (traceNft as any).MINTER();
      const grant = await (traceNft as any).grantRole(MINTER, deployer.address, { gasPrice: gasPriceWei });
      console.log(`🧾 grantRole(MINTER) tx: ${grant.hash}`);
      await grant.wait(1);
      console.log("✅ MINTER role granted on TraceNFT");
    }
  } catch {
    console.log("ℹ️ Skipping MINTER grant (no MINTER() or already granted).");
  }

  // 3) PassportEvents (no constructor args in your current version)
  const ev = await deployOne("PassportEvents", [], { gasPriceWei });
  const eventsAddr = ev.address;

 // ---- Save addresses to /addresses/addresses.didlab.json ----
const net = await ethers.provider.getNetwork();
const out = {
  ActorRegistry: actorAddr,
  TraceNFT: nftAddr,
  PassportEvents: eventsAddr,
  chainId: Number(net.chainId),      // or: net.chainId.toString()
  network: network.name,
  deployer: deployer.address,
};

const outDir = path.resolve(__dirname, "..", "..", "addresses");
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, `addresses.${network.name}.json`);

// If you keep any BigInt elsewhere, this replacer handles it:
const json = JSON.stringify(out, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2);

fs.writeFileSync(outPath, json);
console.log("💾 Saved to:", outPath);
console.log("🎉 Deployed:", out);

}

main().catch((e) => {
  console.error("❌ Deploy failed:", e);
  process.exit(1);
});
