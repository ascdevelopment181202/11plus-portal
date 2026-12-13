/** Money is held as whole pence everywhere, so sums never pick up rounding errors. */

/** "£35.00" for 3500. A credit shows as "-£5.00". */
export function pounds(pence: number): string {
  const amount = (Math.abs(pence) / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${pence < 0 ? "-" : ""}£${amount}`;
}

/** "35.00" for 3500, for putting in a box to edit. */
export const poundsPlain = (pence: number): string => (pence / 100).toFixed(2);

/** Whole pence from what someone typed ("35", "35.5", "£35.50"), or null if it is not an amount. */
export function penceFrom(text: string): number | null {
  const cleaned = text.replace(/[£,\s]/g, "");
  if (!/^-?\d{1,5}(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

export type Price = { fromDay: string; pricePence: number };

/**
 * The price of a lesson on a given date: the student's own price if they have one, otherwise
 * the most recent price on the list that had started by that date.
 */
export function priceOn(day: string, prices: Price[], studentPricePence: number | null = null): number | null {
  if (studentPricePence !== null) return studentPricePence;
  const inForce = prices.filter((price) => price.fromDay <= day).sort((a, b) => b.fromDay.localeCompare(a.fromDay))[0];
  return inForce?.pricePence ?? null;
}
