// Zahlen aus Text und zurück, deutsch geschrieben. Rein.
const zahl = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
export const formatZahl = (n) => zahl.format(n);
// "1.500", "1500" und "3,5" → Zahl, sonst null
export function zahlAusText(text) {
  const t = String(text).trim().replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  return t !== "" && Number.isFinite(Number(t)) ? Number(t) : null;
}
