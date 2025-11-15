import { ethers } from "ethers";
import "dotenv/config";
import { ADDRS } from "./addresses";

const RPC_URL = process.env.RPC_URL!;
const PK = process.env.LOCAL_PRIVATE_KEY!;
export const provider = new ethers.JsonRpcProvider(process.env.RPC_URL!);
export const wallet = new ethers.Wallet(process.env.LOCAL_PRIVATE_KEY!, provider);


// Minimal ABIs
export const NFT = new ethers.Contract(
  ADDRS.TraceNFT,
  [
    "function MINTER() view returns (bytes32)",
    "function grantRole(bytes32,address)",
    "function mintPassport(address to,uint256 tokenId,string tokenURI,uint256 parentTokenId)",
    "function tokenURI(uint256 tokenId) view returns (string)"
  ],
  wallet
);

export const EVENTS = new ethers.Contract(
  ADDRS.PassportEvents,
  [
    "event EventRecorded(uint256 indexed tokenId, bytes32 cidHash, string eventType, string actorDid, uint64 ts)",
    "function ACTOR() view returns (bytes32)",
    "function grantRole(bytes32,address)",
    "function recordEvent(uint256 tokenId, bytes32 cidHash, string eventType, string actorDid)"
  ],
  wallet
);

export const ACTOR = new ethers.Contract(
  ADDRS.ActorRegistry,
  ["function setActor(address who, uint8 role, string did)"],
  wallet
);

// utils
export const hashCid = (cid: string) => ethers.keccak256(ethers.toUtf8Bytes(cid));
