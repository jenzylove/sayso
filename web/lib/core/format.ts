export function formatNaira(n: bigint): string {
  const neg = n < 0n;
  const s = (neg ? -n : n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}₦${s}`;
}

/** USDC base units (6 decimals) as a two decimal string, rounded down so we never show more than exists. */
export function formatUsdc(baseUnits: bigint): string {
  const neg = baseUnits < 0n;
  const v = neg ? -baseUnits : baseUnits;
  const cents = v / 10_000n;
  const whole = cents / 100n;
  const frac = (cents % 100n).toString().padStart(2, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES = ["", "thousand", "million", "billion", "trillion"];

function below1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
    if (n > 0) parts.push("and");
  }
  if (n >= 20) {
    const t = TENS[Math.floor(n / 10)];
    parts.push(n % 10 ? `${t} ${ONES[n % 10]}` : t);
  } else if (n > 0) {
    parts.push(ONES[n]);
  }
  return parts.join(" ");
}

export function numberWords(n: bigint): string {
  if (n < 0n) return `minus ${numberWords(-n)}`;
  if (n === 0n) return "zero";
  const groups: number[] = [];
  let r = n;
  while (r > 0n) { groups.push(Number(r % 1000n)); r /= 1000n; }
  if (groups.length > SCALES.length) throw new Error("Number too large to speak");
  const out: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] === 0) continue;
    let w = below1000(groups[i]);
    // "and" between a scale group and a lone small remainder: one thousand and five
    if (i === 0 && groups.length > 1 && groups[0] < 100) w = `and ${w}`;
    out.push(SCALES[i] ? `${w} ${SCALES[i]}` : w);
  }
  return out.join(" ");
}

export const spokenNaira = (n: bigint): string => `${numberWords(n)} naira`;
