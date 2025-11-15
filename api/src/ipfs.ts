import { create as createIpfsClient } from "ipfs-http-client";

const API = process.env.IPFS_API_URL!;
const GATEWAY = process.env.IPFS_GATEWAY!;
const TOKEN = process.env.IPFS_API_KEY || "";

export const ipfs = createIpfsClient({
  url: API,
  headers: TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {},
});

export async function pinJSON(obj: any): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(obj));
  const { cid } = await ipfs.add(data, { pin: true });
  return cid.toString();
}

export async function getJSON(cid: string): Promise<any> {
  const res = await fetch(`${GATEWAY}/${cid}`);
  if (!res.ok) throw new Error(`IPFS gateway error: ${res.status}`);
  return await res.json();
}
