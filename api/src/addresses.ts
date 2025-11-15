import { readFileSync } from "fs";
import { resolve } from "path";
export type Addresses = { ActorRegistry: string; TraceNFT: string; PassportEvents: string; chainId: number };
const p = resolve(__dirname, "..", "..", "addresses", "addresses.local.json");
export const ADDRS: Addresses = JSON.parse(readFileSync(p, "utf8"));
