export const PROGRAM_ID = "31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a";
export const SQUADS_PROGRAM_ID = "SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf";
export const GITHUB_URL = "https://github.com/jenzylove/sayso";
export const DEMO_FAMILY_KEY = "sayso.demo.family";
export const AGENT_KEY = "sayso.agent.key";
export const AGENT_CODE_KEY = "sayso.agent.code";

export function shortAddr(a: string, n = 4): string {
  return a.length > n * 2 + 3 ? `${a.slice(0, n)}…${a.slice(-n)}` : a;
}

export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

/** Access tokens per family, kept in this browser only: son (read, approve, pause) and call (start a call). */
export const TOKENS_KEY = "sayso.tokens";
export type FamilyTokens = { son?: string; call?: string };
export function tokensFor(familyId: string): FamilyTokens {
  try {
    const all = JSON.parse(readLocal(TOKENS_KEY) ?? "{}") as Record<string, FamilyTokens>;
    return all[familyId] ?? {};
  } catch {
    return {};
  }
}
export function saveTokens(familyId: string, t: FamilyTokens): void {
  try {
    const all = JSON.parse(readLocal(TOKENS_KEY) ?? "{}") as Record<string, FamilyTokens>;
    all[familyId] = { ...all[familyId], ...Object.fromEntries(Object.entries(t).filter(([, v]) => v)) };
    writeLocal(TOKENS_KEY, JSON.stringify(all));
  } catch {}
}
