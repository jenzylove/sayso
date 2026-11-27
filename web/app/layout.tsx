import type { Metadata, Viewport } from "next";
import "@fontsource-variable/jost";
import "@fontsource-variable/manrope";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";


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
      <body className="antialiased">{children}</body>
    </html>
  );
}
