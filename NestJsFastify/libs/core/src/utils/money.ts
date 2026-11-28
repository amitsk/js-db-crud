export function priceToCents(price: string | number): number {
  const normalized = typeof price === "number" ? price.toFixed(2) : price.trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) {
    throw new Error(`Invalid monetary amount: ${price}`);
  }

  const whole = Number.parseInt(match[1], 10);
  const fraction = Number.parseInt((match[2] ?? "").padEnd(2, "0"), 10);
  return whole * 100 + fraction;
}

export function centsToPrice(cents: number): string {
  const whole = Math.floor(cents / 100);
  const fraction = String(Math.abs(cents % 100)).padStart(2, "0");
  return `${whole}.${fraction}`;
}
