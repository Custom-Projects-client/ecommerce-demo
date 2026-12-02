const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/** ₹1,23,456 — Indian digit grouping, no decimals. */
export const formatINR = (amount: number) => inr.format(amount);

export const formatDate = (iso: string | Date, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso).toLocaleDateString('en-IN', opts);

export const formatDateTime = (iso: string | Date) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const plural = (n: number, word: string, pluralWord = `${word}s`) => `${n} ${n === 1 ? word : pluralWord}`;

/** Formats a raw card number as groups of 4 while typing. */
export const formatCardNumber = (v: string) =>
  v.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');

/** Formats MM/YY while typing. */
export const formatExpiry = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export function couponLabel(c: { discountType: 'PERCENT' | 'FLAT'; value: number; maxDiscount: number | null }) {
  return c.discountType === 'PERCENT'
    ? `${c.value}% off${c.maxDiscount ? ` up to ${formatINR(c.maxDiscount)}` : ''}`
    : `${formatINR(c.value)} off`;
}
