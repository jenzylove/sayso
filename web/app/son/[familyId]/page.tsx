import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SonClient } from "./SonClient";

export const metadata: Metadata = {
  title: "Sayso: your mum's account",
  description: "Her balance, the agents you approved, every cash out, and a pause switch.",
};

export default async function SonPage({ params }: { params: Promise<{ familyId: string }> }) {
  const { familyId } = await params;
  return (
    <>
      <div className="adire">
        <SiteHeader />
      </div>
      <SonClient familyId={familyId} />
      <SiteFooter />
    </>
  );
}
