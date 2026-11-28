import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { CallPhone } from "@/components/demo/CallPhone";

export const metadata: Metadata = { title: "Call Sayso", description: "Mum's Sayso line: say the amount and the agent's code." };

/** Mum's own line for her account: one big call button, nothing else to read. */
export default async function CallPage({ params }: { params: Promise<{ familyId: string }> }) {
  const { familyId } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-md px-4 pb-16 pt-6">
        <h1 className="text-center font-display text-3xl">Call Sayso</h1>
        <p className="mt-2 text-center text-ink-soft">Say how much cash you want and the agent&apos;s code. Then type your PIN.</p>
        <div className="mt-8">
          <CallPhone familyId={familyId} />
        </div>
      </main>
    </>
  );
}
