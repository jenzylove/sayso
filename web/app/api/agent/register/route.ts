import { PublicKey } from "@solana/web3.js";
import { handler } from "@/lib/server/http";
import { ToolError } from "@/lib/server/tools";
import { resolveAccount, banks } from "@/lib/server/paj";
import { upsertAgent, getAgentByCode } from "@/lib/db/repo";
import { db } from "@/lib/db/client";
import { getNetwork } from "@/lib/solana/constants";
import { limit } from "@/lib/server/limit";
import { startBankCheck } from "@/lib/server/bankcheck";
export const runtime = "nodejs";
export const maxDuration = 60;

type Body = { bankId: string; accountNumber: string; payoutAddress: string; displayName: string; feeNaira?: number; confirmOnly?: boolean };

export const POST = handler<Body>(async (b, req) => {
  await limit(req, "agent", 20, 200);
  const acct = String(b.accountNumber ?? "").replace(/\D/g, "");
  if (acct.length !== 10) throw new ToolError("bad_account", "Account numbers have 10 digits.");
  const bank = (await banks()).find((x) => x.id === b.bankId);
  if (!bank) throw new ToolError("bad_bank", "Choose a bank from the list.");
  const resolved = await resolveAccount(bank.id, acct).catch(() => null);
  if (!resolved?.accountName) throw new ToolError("not_found", "The bank did not recognise this account number.");
  if (b.confirmOnly) return { accountName: resolved.accountName, bankName: bank.name };

  try { new PublicKey(b.payoutAddress); } catch { throw new ToolError("bad_wallet", "The agent wallet address is not valid."); }
  const name = String(b.displayName ?? "").trim() || resolved.accountName.split(" ")[0];
  const net = getNetwork();
  const stem = name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4).padEnd(4, "X");
  let code = "";
  for (let i = 0; i < 20 && !code; i++) {
    const c = stem + String(10 + Math.floor(Math.random() * 90));
    if (!(await getAgentByCode(c, net))) code = c;
  }
  if (!code) throw new ToolError("no_code", "Could not make a free agent code, try again.");
  const fee = Math.max(0, Math.min(5000, Math.floor(Number(b.feeNaira ?? 200))));
  await upsertAgent({ code, displayName: name, bankName: bank.name, accountName: resolved.accountName, accountLast4: acct.slice(-4), payoutAddress: b.payoutAddress, feeNaira: BigInt(fee), network: net });
  const { error } = await db().from("agents").update({ bank_id: bank.id, account_number: acct }).eq("code", code);
  if (error) throw new Error(`saving bank details: ${error.message}`);
  if (net === "devnet") {
    // Test network: no naira can move, so there is no bank check; the page says so.
    await db().from("agents").update({ verified_at: new Date().toISOString(), active: true }).eq("code", code);
    return { code, accountName: resolved.accountName, bankName: bank.name, feeNaira: String(fee), bankCheck: "skipped_devnet" };
  }
  await limit(req, "penny", 3, 25, 24 * 60);
  await db().from("agents").update({ active: false }).eq("code", code);
  await startBankCheck(code, bank.id, acct);
  return { code, accountName: resolved.accountName, bankName: bank.name, feeNaira: String(fee), bankCheck: "sent" };
});
