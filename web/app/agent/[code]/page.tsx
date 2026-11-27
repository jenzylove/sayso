import type { Metadata } from "next";
import { AgentScreen } from "./AgentScreen";

export const metadata: Metadata = {
  title: "Sayso agent screen",
  description: "The POS agent's screen: PAID with the exact amount, the moment it confirms on Solana.",
};

export default async function AgentCodePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { code } = await params;
  const sp = await searchParams;
  return <AgentScreen code={decodeURIComponent(code).toUpperCase()} embed={sp.embed === "1"} />;
}
