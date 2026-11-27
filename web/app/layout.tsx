import type { Metadata, Viewport } from "next";
import { Jost, Manrope, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const display = Jost({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-jost", display: "swap" });
const sans = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Sayso: she says the amount, the agent gets exactly that",
  description:
    "At a POS, mum calls a number and says the amount. The agent gets exactly that, and nobody else can type it. Her money sits on Solana in an account her son owns.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eeeef1" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0d10" },
  ],
};

// Runs before paint so a saved theme never flashes.
const themeScript = `try{var t=localStorage.getItem("sayso.theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${display.variable} ${sans.variable} ${mono.variable} antialiased`}>{children}</body>
    </html>
  );
}
