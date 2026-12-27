// Gewohnheiten: Streak und "auf Eis", immer aus den abgehakten Tagen berechnet. Rein.
import { plusTage, tageDerWoche, wochentag } from "./datum.js";

export const HOECHSTENS = 3;
export const EIS_JE = 7;                         // so viele Tage am Stück geben ein Eis
export const EIS_VORRAT = 2;

// plan: [{ ab, tage }]. Neue Wochentage gelten erst ab ihrem Tag, sonst änderte sich die Vergangenheit.
export function vorgesehen(g, datum) {
  const gilt = g.plan.filter((p) => p.ab <= datum).pop();
  return Boolean(gilt?.tage.includes(wochentag(datum)));
}

export const geschafft = (g, datum) => Boolean(g.haken?.[datum]);

export function streak(g, heute) {
  const haken = Object.keys(g.haken ?? {}).filter((d) => g.haken[d]).sort();
  const start = [g.plan[0].ab, haken[0] ?? heute].sort()[0];
  let [laenge, eis, laengster] = [0, 0, 0];
  const eisTage = [];
  for (let d = start; d <= heute; d = plusTage(d, 1)) {
    if (geschafft(g, d)) {
      laenge += 1;
      laengster = Math.max(laengster, laenge);
      if (laenge % EIS_JE === 0) eis = Math.min(EIS_VORRAT, eis + 1);
    } else if (d < heute && vorgesehen(g, d) && laenge > 0) {
      if (eis > 0) { eis -= 1; eisTage.push(d); } else laenge = 0;
    }
  }
  return { laenge, eis, laengster, eisTage };
}

// Wie viele der vorgesehenen Tage einer Woche geschafft sind.
export function wochenStand(g, woche) {
  const tage = tageDerWoche(woche);
  const fertig = tage.filter((d) => geschafft(g, d)).length;
  return { fertig, von: Math.max(fertig, tage.filter((d) => vorgesehen(g, d)).length) };
}
