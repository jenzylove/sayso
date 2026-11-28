// Real voice call, end to end, against the live site. Chrome uses a WAV file as the microphone.
import { chromium } from "playwright";
const BASE = process.argv[2] ?? "https://sayso-ten.vercel.app";
const WAV = "C:/Users/LENOVO/sayso-launch/voice/mum-call.wav";
const OUT = "C:/Users/LENOVO/sayso-launch/screens/voice";
import { mkdirSync } from "fs";
mkdirSync(OUT, { recursive: true });

const b = await chromium.launch({
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${WAV}`, "--autoplay-policy=no-user-gesture-required"],
});
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["microphone"] });
const p = await ctx.newPage();
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
p.on("console", (m) => { if (/error|fail/i.test(m.text())) log("console:", m.text().slice(0, 200)); });
let callId = null;
p.on("response", async (r) => {
  if (r.url().includes("/api/call/start")) { try { const j = await r.json(); callId = j.callId; log("call start", j.ok, callId); } catch {} }
  if (/\/api\/call\/[^/]+\/pin/.test(r.url())) { try { log("pin", JSON.stringify(await r.json())); } catch {} }
});

await p.goto(`${BASE}/demo`, { waitUntil: "load" });
await p.fill('input[placeholder="Mama"]', "Mama Ada");
await p.fill('input[placeholder="••••"]', "2468");
await p.click('button[type="submit"]');
log("creating family");
await p.waitForSelector('[aria-label="Call Sayso as mum"]:not([disabled])', { timeout: 90000 });
await p.waitForTimeout(1500);
log("family ready, calling");
await p.click('[aria-label="Call Sayso as mum"]');

// wait for a quote on the call
let state = null;
for (let i = 0; i < 90; i++) {
  await p.waitForTimeout(1000);
  if (!callId) continue;
  state = await (await fetch(`${BASE}/api/call/${callId}`)).json();
  if (state.quote) break;
}
log("quote", JSON.stringify(state?.quote ?? null));
await p.screenshot({ path: `${OUT}/1-quoted.png` });
if (!state?.quote) { log("NO QUOTE"); await b.close(); process.exit(1); }

// type the PIN on the on screen keypad
if (!(await p.locator('button:has-text("Send PIN")').count())) await p.click('[aria-label="Show keypad"]').catch(() => {});
for (const d of "2468") await p.click(`button[aria-label="${d}"]`);
await p.click('button:has-text("Send PIN")');
log("PIN sent");

for (let i = 0; i < 90; i++) {
  await p.waitForTimeout(1000);
  state = await (await fetch(`${BASE}/api/call/${callId}`)).json();
  if (state.payout?.status === "confirmed" || state.payout?.status === "failed") break;
}
log("payout", JSON.stringify(state?.payout ?? null));
await p.waitForTimeout(4000);
await p.screenshot({ path: `${OUT}/2-paid.png`, fullPage: false });
const captions = await p.evaluate(() => document.body.innerText.match(/Sayso[\s\S]{0,1200}/)?.[0] ?? "");
log("page text near call:\n" + captions.slice(0, 900));
await b.close();
