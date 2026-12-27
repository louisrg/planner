// Welche Aufgabe beim Neu anordnen zuerst einen Platz bekommt. Rein.
import { tageDerWoche, wochenKey } from "./datum.js";

// Eine Frist drängt nur, wenn sie spätestens am Sonntag dieser Woche liegt.
const draengt = (aufgabe, sonntag) => Boolean(aufgabe.bis) && aufgabe.bis <= sonntag;

const vergleiche = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Wichtigste Aufgabe zuerst.
export function rangfolge(aufgaben, heute) {
  const sonntag = tageDerWoche(wochenKey(heute))[6];
  const rang = (a) => [
    draengt(a, sonntag) ? a.bis : "9999",
    a.wichtig ? 0 : 1,
    a.wochenzielId ? 0 : 1,
    a.datum ?? "9999",
    a.reihenfolge,
    a.erstellt ?? "",
  ];
  return aufgaben
    .map((a) => ({ a, r: rang(a) }))
    .sort((x, y) => {
      for (let i = 0; i < x.r.length; i++) {
        const v = vergleiche(x.r[i], y.r[i]);
        if (v) return v;
      }
      return 0;
    })
    .map(({ a }) => a);
}
