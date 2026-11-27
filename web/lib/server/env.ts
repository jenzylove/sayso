import "server-only";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import bs58 from "bs58";
import { getRpcUrl } from "@/lib/solana/constants";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set on the server`);
  return v;
}

let _conn: Connection | null = null;
export function conn(): Connection {
  if (!_conn) _conn = new Connection(getRpcUrl(), "confirmed");
  return _conn;
}

const keyCache = new Map<string, Keypair>();
function keyFromEnv(name: string): Keypair {
  const hit = keyCache.get(name);
  if (hit) return hit;
  const k = Keypair.fromSecretKey(bs58.decode(need(name)));
  keyCache.set(name, k);
  return k;
}

/** The phone server key. Its only power: ask the sayso program to pay. */
export const serverKey = () => keyFromEnv("SAYSO_SERVER_KEY");
/** Devnet only: pays rent for demo families and mints test USDC. */
export const funderKey = () => keyFromEnv("DEMO_FUNDER_KEY");
export const testMint = () => new PublicKey(need("DEVNET_TEST_MINT"));
export const toolSecret = () => need("SAYSO_TOOL_SECRET");
export const elevenKey = () => need("ELEVENLABS_API_KEY");
export const elevenAgentId = () => need("ELEVENLABS_AGENT_ID");
export const pajSession = () => need("PAJ_SESSION_TOKEN");
