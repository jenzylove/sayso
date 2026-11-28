// Drives one full call through the real HTTP API (no voice): family, lookup, quote, PIN, pay, replay, attacks.
// Usage: npx tsx scripts/e2e-call.ts [baseUrl]   (default http://localhost:3100). Reads SAYSO_TOOL_SECRET from ../.env.
import * as fs from "fs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const SECRET = fs.readFileSync("../.env", "utf8").match(/^SAYSO_TOOL_SECRET=(.*)$/m)?.[1]?.trim();
let SON = "";
const post = async (path: string, body: unknown, tool = false) => {
  const r = await fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json", ...(tool ? { "x-sayso-tool-secret": SECRET! } : {}), ...(SON ? { "x-son-token": SON } : {}) }, body: JSON.stringify(body) });
  return r.json() as Promise<Record<string, any>>;
};
const show = (label: string, v: unknown) => console.log(`\n${label}\n  ${JSON.stringify(v)}`);

(async () => {
  const fam = await post("/api/family", { pin: "2468", mumName: "Mama Ada", sonName: "Tunde" });
  show("family", { ok: fam.ok, familyId: fam.familyId, multisig: fam.multisig, error: fam.error });
  if (!fam.ok) return;
  SON = fam.sonToken;
  const call = await post("/api/call/start", { callToken: fam.callToken });
  show("call start", { ok: call.ok, callId: call.callId, token: !!call.conversationToken, error: call.error });
  const c = call.callId;
  show("tool without secret", await post("/api/tools/lookup-agent", { call_id: c, agent_code: "MUSA" }));
  show("lookup 'm u s a'", await post("/api/tools/lookup-agent", { call_id: c, agent_code: "m u s a" }, true));
  show("lookup unapproved BAYO", await post("/api/tools/quote", { call_id: c, agent_code: "BAYO", cash_naira: 5000 }, true));
  show("quote 20000 at MUSA", await post("/api/tools/quote", { call_id: c, agent_code: "MUSA", cash_naira: 20000 }, true));
  show("pay before PIN", await post("/api/tools/pay", { call_id: c }, true));
  show("wrong PIN", await post(`/api/call/${c}/pin`, { pin: "1111" }));
  show("right PIN", await post(`/api/call/${c}/pin`, { pin: "2468" }));
  show("pay", await post("/api/tools/pay", { call_id: c }, true));
  show("pay again (network failed trick)", await post("/api/tools/pay", { call_id: c }, true));
  show("balance", await post("/api/tools/balance", { call_id: c }, true));
  for (const attack of ["attacker_address", "over_limit", "replay", "unapproved_agent", "drain_vault"]) {
    const r = await post("/api/proof/hack", { familyId: fam.familyId, attack });
    show(`attack ${attack}`, { refused: r.refused, error: r.error, passed: r.passed, url: r.explorerUrl });
  }
})();
