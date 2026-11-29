import type { NextConfig } from "next";

// Demo families use test money, so they live on devnet only. The mainnet site
// sends /demo to the devnet site instead of showing a demo that cannot run.
const DEVNET_SITE = "https://sayso-ten.vercel.app";

const nextConfig: NextConfig = {
  async redirects() {
    if (process.env.SAYSO_NETWORK !== "mainnet") return [];
    return [{ source: "/demo", destination: `${DEVNET_SITE}/demo`, permanent: false }];
  },
};

export default nextConfig;
