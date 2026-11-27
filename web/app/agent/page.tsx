import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { RegisterClient } from "./RegisterClient";

export const metadata: Metadata = {
  title: "Sayso for POS agents: get your code",
  description: "Register your bank account, get a Sayso code, and see PAID with the exact amount before you count the cash.",
};

export default function AgentRegisterPage() {
  return (
    <>
      <div className="adire">
        <SiteHeader />
        <header className="mx-auto max-w-6xl px-4 pb-6 pt-10 sm:px-6 sm:pt-16">
          <p className="eyebrow">For POS agents</p>
          <h1 className="mt-4 max-w-3xl font-display text-[2.6rem] leading-[1.03] sm:text-6xl">Get paid exactly what she asked for, before you count the cash.</h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-soft">
            Register once with your bank account. You get a short code to say or stick on your stand. No terminal, no typing amounts.
          </p>
        </header>
      </div>
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <RegisterClient />
      </main>
      <SiteFooter />
    </>
  );
}
