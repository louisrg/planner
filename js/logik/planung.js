// Neu anordnen (plan/3-technik.md, 3.7). Rein: macht einen Vorschlag und schreibt nichts.
import { tageDerWoche, wochenKey } from "./datum.js";

const KURZ_AB_MIN = 25;

// Eine Frist drängt nur, wenn sie spätestens am Sonntag dieser Woche liegt.
const draengt = (aufgabe, sonntag) => Boolean(aufgabe.bis) && aufgabe.bis <= sonntag;

const vergleiche = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Wichtigste Aufgabe zuerst. Auch der Neustart (1.8.7) benutzt diese Reihenfolge.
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

export function planeNeu({ heute, tage, aufgaben }) {
  const sonntag = tageDerWoche(wochenKey(heute))[6];
  const frei = tage.map((t) => ({ ...t }));
  const zuege = [];
  const passtNicht = [];

  for (const a of rangfolge(aufgaben, heute)) {
    // Eine abgelaufene Frist gilt wie "bis heute".
    const bis = a.bis && a.bis < heute ? heute : a.bis;
    const erlaubt = frei.filter((t) => !bis || t.datum <= bis);
    const eigener = erlaubt.filter((t) => t.datum === a.datum);
    const kandidaten = [...eigener, ...erlaubt.filter((t) => t.datum !== a.datum)];

    const ganz = kandidaten.find((t) => t.plaetze > 0 && t.restMin >= a.restMin);
    if (ganz) {
      ganz.restMin -= a.restMin;
      ganz.plaetze -= 1;
      if (ganz.datum !== a.datum) zuege.push({ id: a.id, von: a.datum, nach: ganz.datum });
      continue;
    }

    const kurz = (a.wichtig || draengt(a, sonntag))
      && kandidaten.find((t) => t.plaetze > 0 && t.restMin >= KURZ_AB_MIN);
    if (kurz) {
      const kurzMin = Math.floor(kurz.restMin / 5) * 5;
      kurz.restMin = 0;
      kurz.plaetze -= 1;
      zuege.push({ id: a.id, von: a.datum, nach: kurz.datum, kurzMin });
      continue;
    }

    passtNicht.push(a.id);
  }

  return { zuege, passtNicht, unveraendert: zuege.length === 0 && passtNicht.length === 0 };
}
