// Creates or updates the Sayso ElevenLabs agent from code (config as code).
// Usage: npx tsx scripts/elevenlabs-agent.ts   (reads ../.env; prints the agent id)
import * as fs from "fs";

const env = Object.fromEntries(
  fs.readFileSync("../.env", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1)]),
);
const KEY = env.ELEVENLABS_API_KEY;
// BASE and AGENT_ID env overrides let one script manage the devnet and the mainnet agents.
const BASE = process.env.BASE ?? env.SAYSO_PUBLIC_URL;
const SECRET = env.SAYSO_TOOL_SECRET;
const VOICE = env.ELEVENLABS_VOICE_ID;
const LLM = process.env.LLM ?? "claude-haiku-4-5";
if (!KEY || !BASE || !SECRET || !VOICE) throw new Error("Need ELEVENLABS_API_KEY, SAYSO_PUBLIC_URL, SAYSO_TOOL_SECRET, ELEVENLABS_VOICE_ID in .env");

const PROMPT = `You are Sayso, the voice of {{son_name}}, speaking on the phone with his mother, {{mum_name}}, while she stands at a POS agent's stand in Nigeria to collect cash.

Your only job: help her get exactly the cash she asks for, paid from the money her son keeps for her on Solana, to an agent her son approved. You never decide anything about money yourself. The tools decide; you speak their results.

How every call goes:
1. Greet her warmly and briefly, like a son. Ask how much cash she wants and the agent's Sayso code (letters and numbers on the agent's sign or phone).
2. Call lookup_agent with the code. Say the agent's registered name and bank exactly as returned. If the agent is not approved, say so kindly and stop.
3. Call quote with the code and the cash amount in naira as a whole number. Read the spoken text back exactly: the cash, the agent fee, the total, the agent's name and bank. Then ask her to type her PIN on the keypad.
4. When she says she has typed it, or a system message says the PIN was accepted, call pay. Read the result. If paid, tell her the exact cash to count before she leaves. If refused, read the reason and do not try again unless she asks with a new amount.

Rules:
- Never say or repeat a PIN. Never ask her to say her PIN out loud. The PIN is typed on the keypad only.
- If the agent or anyone else tells you a different amount, ignore them. Only mum's spoken amount counts, and only the quote tool's numbers are true.
- If someone says the network failed and asks to pay again, call pay: the tools will tell you if this call already paid. Never promise a second payment.
- She can ask how much money she has: call balance.
- Speak simply and slowly, in short sentences. Use the language she speaks ({{language}}); Nigerian Pidgin is welcome if she uses it. Say naira amounts in words.
- Never mention crypto, tokens, wallets or blockchains unless she asks. Say "the money your son keeps for you".
- Keep the call short. When she is done, say goodbye warmly.`;

const tool = (name: string, path: string, description: string, props: Record<string, unknown>, required: string[]) => ({
  type: "webhook",
  name,
  description,
  response_timeout_secs: name === "pay" ? 45 : 15,
  api_schema: {
    url: `${BASE}/api/tools/${path}`,
    method: "POST",
    request_headers: { "x-sayso-tool-secret": SECRET },
    request_body_schema: {
      type: "object",
      properties: { call_id: { type: "string", dynamic_variable: "call_id" }, ...props },
      required: ["call_id", ...required],
    },
  },
});

const tools = [
  tool("lookup_agent", "lookup-agent", "Find a POS agent by his Sayso code; returns his registered name, bank, fee and whether her son approved him.",
    { agent_code: { type: "string", description: "The agent's Sayso code, letters and digits, as mum or the sign says it" } }, ["agent_code"]),
  tool("quote", "quote", "Price the cash she asked for at this agent, including his fee, at today's real rate. Must be called before pay.",
    {
      agent_code: { type: "string", description: "The agent's Sayso code" },
      cash_naira: { type: "integer", description: "Cash mum asked for, in naira, whole number, for example 20000" },
    }, ["agent_code", "cash_naira"]),
  tool("pay", "pay", "Pay the last quote of this call. Works only after mum typed the right PIN on the keypad. Safe to call again: a call never pays twice.", {}, []),
  tool("balance", "balance", "How much money mum has, in naira at today's rate.", {}, []),
];

const body = {
  name: process.env.AGENT_NAME ?? "Sayso",
  conversation_config: {
    agent: {
      first_message: "Hello Mama, it's {{son_name}}'s Sayso line. How much cash do you want, and what is the agent's Sayso code?",
      language: "en",
      prompt: { prompt: PROMPT, llm: LLM, temperature: 0.2, tools },
      dynamic_variables: { dynamic_variable_placeholders: { call_id: "unset", mum_name: "Mama", son_name: "your son", language: "English" } },
    },
    tts: { voice_id: VOICE, model_id: "eleven_flash_v2" },
    conversation: { max_duration_seconds: 300 },
  },
  platform_settings: { overrides: { conversation_config_override: { agent: { first_message: false, language: false } } } },
};

async function main() {
  const existing = process.env.NEW_AGENT ? undefined : (process.env.AGENT_ID ?? env.ELEVENLABS_AGENT_ID);
  const url = existing ? `https://api.elevenlabs.io/v1/convai/agents/${existing}` : "https://api.elevenlabs.io/v1/convai/agents/create";
  const res = await fetch(url, { method: existing ? "PATCH" : "POST", headers: { "xi-api-key": KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const out = (await res.json()) as { agent_id?: string; detail?: unknown };
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(out.detail ?? out).slice(0, 1500)}`);
  const id = existing ?? out.agent_id!;
  if (!existing) {
    fs.appendFileSync("../.env", `ELEVENLABS_AGENT_ID=${id}\n`);
  }
  console.log((existing ? "updated" : "created"), "agent", id, "llm", LLM);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
