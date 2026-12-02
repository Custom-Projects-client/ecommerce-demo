/** Mirrors the backend rules; the server is the source of truth for actual totals and dates. */
export const FREE_SHIPPING_OVER = 5000;

/** Adds business days, skipping Sundays — same rule the API uses for estimated delivery. */
export function addBusinessDays(from: Date, days: number) {
  const d = new Date(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) added++;
  }
  return d;
}
