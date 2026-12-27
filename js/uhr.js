// Die einzige Stelle, die die Zeit liest.
import { useEffect, useState } from "./preact.js";
import { LOKAL } from "./umgebung.js";

const MERKER = "planner.uhr";
const hoerer = new Set();
let fest = null;
if (LOKAL) {
  try { fest = localStorage.getItem(MERKER); } catch { /* dann eben die echte Zeit */ }
}

export const jetzt = () => (fest ? new Date(fest) : new Date());

// Nur für die Vorschau: hält die Uhr auf einem Zeitpunkt an. null löst sie wieder.
export function stelleUhr(zeitpunkt) {
  if (!LOKAL) return;
  if (zeitpunkt && Number.isNaN(new Date(zeitpunkt).getTime())) throw new Error(`Kein Zeitpunkt: ${zeitpunkt}`);
  fest = zeitpunkt || null;
  try {
    if (fest) localStorage.setItem(MERKER, fest);
    else localStorage.removeItem(MERKER);
  } catch { /* gilt dann nur bis zum Neuladen */ }
  hoerer.forEach((f) => f());
}

// Zeichnet regelmäßig neu und sofort, wenn die Seite wieder sichtbar wird. Schreibt nie etwas.
export function useJetzt(ms = 30000) {
  const [zeit, setZeit] = useState(jetzt);
  useEffect(() => {
    const neu = () => setZeit(jetzt());
    const takt = setInterval(neu, ms);
    hoerer.add(neu);
    document.addEventListener("visibilitychange", neu);
    return () => {
      clearInterval(takt);
      hoerer.delete(neu);
      document.removeEventListener("visibilitychange", neu);
    };
  }, [ms]);
  return zeit;
}
