import "dotenv/config";
import express from "express";
import cors from "cors";
import { z } from "zod";
import QRCode from "qrcode";
import path from "path";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { EventLog } from "ethers";

// local modules
import { ipfs, pinJSON, getJSON } from "./ipfs";
import { NFT, EVENTS, ACTOR, wallet, hashCid } from "./chain";
import { ADDRS } from "./addresses";

// --- Server bootstrap ---
const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

// --- Small persistent index: cidHash -> { cid, blob } ---
const DATA_DIR = path.resolve(__dirname, "..", "data");
const INDEX_PATH = path.join(DATA_DIR, "events-index.json");

type EventIndex = Record<string, { cid: string; blob: any }>;
if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

let EVENT_INDEX: EventIndex = {};
if (existsSync(INDEX_PATH)) {
  try {
    EVENT_INDEX = JSON.parse(readFileSync(INDEX_PATH, "utf8"));
  } catch {
    EVENT_INDEX = {};
  }
}
const saveIndex = () => writeFileSync(INDEX_PATH, JSON.stringify(EVENT_INDEX, null, 2));

// --- Schemas ---
const PackageReq = z.object({
  level: z.enum(["Unit", "Box", "Case", "Pallet"]),
  parentTokenId: z.number().int().nonnegative().optional(),
  // zod v4: record(keyType, valueType)
  attrs: z.record(z.string(), z.unknown()).default({}),
});

const EventReq = z.object({
  tokenId: z.number().int().nonnegative(),
  type: z.enum(["HANDOFF", "RECEIVE", "INSPECT"]),
  actorDid: z.string().min(1),
  geo: z.string().optional(),
  notes: z.string().optional(),
  timestamp: z.number().optional(), // seconds
});

// --- Routes ---
app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    chainId: ADDRS.chainId,
    contracts: {
      ActorRegistry: ADDRS.ActorRegistry,
      TraceNFT: ADDRS.TraceNFT,
      PassportEvents: ADDRS.PassportEvents,
    },
    wallet: wallet.address,
  });
});

// Mint a package NFT (pins metadata to IPFS)
app.post("/package", async (req, res, next) => {
  try {
    const body = PackageReq.parse(req.body);
    const tokenId = Date.now(); // demo-friendly unique id

    const metadata = {
      name: `Product Passport #${tokenId}`,
      description: `${body.level}-level traceability`,
      attributes: [
        { trait_type: "Level", value: body.level },
        ...Object.entries(body.attrs).map(([k, v]) => ({
          trait_type: k,
          value: String(v),
        })),
      ],
    };

    // Pin metadata JSON to IPFS
    const cid = await pinJSON(metadata);
    const tokenURI = `ipfs://${cid}`;

    // Mint to the backend wallet (EOA) which must have MINTER role
    await NFT.mintPassport(
      wallet.address,
      BigInt(tokenId),
      tokenURI,
      BigInt(body.parentTokenId ?? 0),
    );

    // Generate a QR that points to frontend product page
    const url = `http://localhost:3000/product/${tokenId}`;
    const qrPng = await QRCode.toDataURL(url);

    res.json({ tokenId, cid, tokenURI, qrPng });
  } catch (err) {
    console.error("POST /package failed:", err);
    next(err);
  }
});

// Record a custody event (pins to IPFS + emits on-chain hash)
app.post("/events", async (req, res, next) => {
  try {
    const body = EventReq.parse(req.body);
    const eventBlob = {
      tokenId: body.tokenId,
      type: body.type,
      actorDid: body.actorDid,
      geo: body.geo ?? null,
      notes: body.notes ?? null,
      timestamp: body.timestamp ?? Math.floor(Date.now() / 1000),
    };

    // Pin event JSON to IPFS and hash the CID for on-chain
    const cid = await pinJSON(eventBlob);
    const cidHash = hashCid(cid);

    // Remember mapping locally so timeline can show notes without redeploying contracts
    EVENT_INDEX[cidHash] = { cid, blob: eventBlob };
    saveIndex();

    // Emit on-chain event
    await EVENTS.recordEvent(
      BigInt(body.tokenId),
      cidHash,
      body.type,
      body.actorDid,
    );

    res.json({ cid, cidHash });
  } catch (err) {
    console.error("POST /events failed:", err);
    next(err);
  }
});

// Read tokenURI and fetch IPFS metadata
app.get("/token/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const uri: string = await NFT.tokenURI(BigInt(id));
    const cid = uri.replace("ipfs://", "");
    let json: any = null;
    try {
      json = await getJSON(cid);
    } catch {
      json = null;
    }
    res.json({ tokenId: id, tokenURI: uri, cid, metadata: json });
  } catch (err) {
    console.error("GET /token failed:", err);
    next(err);
  }
});

// Fetch on-chain EventRecorded logs and enrich with notes from the local index
app.get("/events/:id", async (req, res, next) => {
  try {
    const id = BigInt(req.params.id);
    const filter = EVENTS.filters.EventRecorded(id);
    const logs = await EVENTS.queryFilter(filter, 0, "latest");

    const events = (logs as (EventLog | any)[])
      .filter((l): l is EventLog => (l as any).args !== undefined)
      .map((l) => {
        const { tokenId, cidHash, eventType, actorDid, ts } = (l as EventLog).args as any;
        const hashKey = String(cidHash);
        const fromIndex = EVENT_INDEX[hashKey];
        return {
          tokenId: Number(tokenId),
          cidHash: hashKey,
          eventType,
          actorDid,
          ts: Number(ts) * 1000, // convert to ms for JS Date()
          cid: fromIndex?.cid ?? null,
          notes: fromIndex?.blob?.notes ?? null,
          geo: fromIndex?.blob?.geo ?? null,
          txHash: l.transactionHash,
        };
      });

    res.json({ tokenId: Number(id), events });
  } catch (err) {
    console.error("GET /events failed:", err);
    next(err);
  }
});

// --- Error handler (returns real reason for 500s) ---
app.use((err: any, _req: any, res: any, _next: any) => {
  const msg = err?.message || err?.stack || String(err);
  res.status(500).json({ error: msg });
});

// --- Start server ---
const PORT = Number(process.env.PORT || 4000);
app.listen(PORT, () => {
  console.log(`API running on :${PORT}`);
  console.log(`Wallet: ${wallet.address}`);
  console.log(`Contracts:`, ADDRS);
});
