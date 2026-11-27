export type QuoteInput = { cashNaira: bigint; feeNaira: bigint; nairaPerUsdc: number };
export type Quote = { totalNaira: bigint; usdcBaseUnits: bigint; nairaPerUsdc: number };

/** Naira per 1 USDC is kept with 6 decimals so the maths stays in integers. */
const RATE_SCALE = 1_000_000n;

export function quote({ cashNaira, feeNaira, nairaPerUsdc }: QuoteInput): Quote {
  if (typeof cashNaira !== "bigint" || typeof feeNaira !== "bigint") throw new Error("Cash and fee must be whole naira amounts");
  if (cashNaira <= 0n) throw new Error("Cash must be above zero");
  if (feeNaira <= 0n) throw new Error("Fee must be above zero");
  if (!Number.isFinite(nairaPerUsdc) || nairaPerUsdc <= 0) throw new Error("Rate must be above zero");
  const rateScaled = BigInt(Math.round(nairaPerUsdc * Number(RATE_SCALE)));
  if (rateScaled <= 0n) throw new Error("Rate is too small");
  const totalNaira = cashNaira + feeNaira;
  // usdc = total / rate * 1e6 = total * 1e6 * RATE_SCALE / rateScaled, rounded up
  const num = totalNaira * 1_000_000n * RATE_SCALE;
  const usdcBaseUnits = (num + rateScaled - 1n) / rateScaled;
  return { totalNaira, usdcBaseUnits, nairaPerUsdc };
}
