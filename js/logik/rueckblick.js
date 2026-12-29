// Wann welcher Rückblick dran ist, und was in ein Quartal gehört. Rein.
import { nachbarWoche, plusTage, tageDerWoche, tageZwischen, wochenKey, wochentag } from "./datum.js";
import { verfuegbar } from "./rechnen.js";
import { aufgabenDesTages } from "./kalender.js";

export const QUARTALE = [1, 2, 3, 4].map((nr) => ({
  id: `2027-Q${nr}`, nr, von: ["2027-01-01", "2027-04-01", "2027-07-01", "2027-10-01"][nr - 1],
  bis: ["2027-03-31", "2027-06-30", "2027-09-30", "2027-12-31"][nr - 1], kurz: ["31.3.", "30.6.", "30.9.", "31.12."][nr - 1],
}));
// Vor dem Jahr gilt schon das erste Quartal, danach bleibt es beim letzten.
export const quartalAm = (datum) => QUARTALE.find((q) => datum <= q.bis) ?? QUARTALE[3];
export const etappeVon = (ziel, nr) => (nr === 4 ? ziel.ziel : ziel.etappen[nr - 1]);

// Eine Woche gehört zu dem Quartal, in dem ihr Donnerstag liegt.
export function wochenImQuartal(q) {
  const liste = [];
  for (let w = wochenKey(q.von); w <= wochenKey(q.bis); w = nachbarWoche(w, 1)) {
    const donnerstag = tageDerWoche(w)[3];
    if (donnerstag >= q.von && donnerstag <= q.bis) liste.push(w);
  }
  return liste;
}

// Die wievielte Woche des Quartals gerade läuft. 0: Das Jahr hat noch nicht angefangen.
export function quartalsWoche(heute) {
  const laufend = wochenKey(heute);
  const q = QUARTALE.find((x) => wochenImQuartal(x).includes(laufend)) ?? (heute < "2027-06-30" ? QUARTALE[0] : QUARTALE[3]);
  const wochen = wochenImQuartal(q);
  return { nr: q.nr, wochen, woche: laufend < wochen[0] ? 0 : (wochen.indexOf(laufend) + 1 || wochen.length), von: wochen.length };
}
// Für welches Quartal jetzt geplant wird: Ist der Rückblick geschrieben, schon für das nächste.
export function planQuartal(heute, rueckblicke) {
  const q = quartalAm(heute);
  return q.nr < 4 && rueckblicke[q.id]?.am ? QUARTALE[q.nr] : q;
}
// Die Ziele eines Quartals: höchstens drei je Jahresziel, zum Abhaken. Geplant ist ein Quartal, sobald eins dasteht.
export const quartalsziele = (ziel, nr) => ziel.quartale?.[nr]?.meilensteine ?? [];
export const planStand = (ziele, nr) => ({ offen: ziele.filter((z) => !quartalsziele(z, nr).length), fertig: ziele.filter((z) => quartalsziele(z, nr).length).length, von: ziele.length });

const fertig = (r) => Boolean(r?.am);

export function wocheFaellig({ heute, profil, rueckblicke, wochen }) {
  const laufend = wochenKey(heute);
  if (fertig(rueckblicke[laufend])) return null;
  if (wochentag(heute) === 7 && profil.eingerichtetAm < heute) return laufend;
  const vorige = nachbarWoche(laufend, -1);
  const b = wochen[vorige]?.bilanz;
  return !fertig(rueckblicke[vorige]) && b && b.geplant + b.fokusMin > 0 ? vorige : null;
}
// Ab Freitag darf man die laufende Woche schon abschließen.
export function wocheMachbar(lage) {
  const laufend = wochenKey(lage.heute);
  return wocheFaellig(lage) ?? (wochentag(lage.heute) >= 5 && !fertig(lage.rueckblicke[laufend]) ? laufend : null);
}

export const quartalFaellig = ({ heute, rueckblicke }) => QUARTALE.find((q) =>
  heute >= plusTage(q.bis, -6) && heute <= plusTage(q.bis, 21) && !fertig(rueckblicke[q.id])) ?? null;

// Ganze Tage ohne Aktivität. 0, solange nach der Einrichtung noch gar nichts war.
export function pauseTage(profil, heute) {
  if (!profil.letzteAktivitaet || profil.letzteAktivitaet <= profil.eingerichtetAm) return 0;
  return Math.max(0, tageZwischen(profil.letzteAktivitaet, heute) - 1);
}

// Wie viele Blöcke in den restlichen Tagen einer Woche noch Platz haben.
export function freieBloecke(woche, { heute, daten, dauer = 50 }) {
  return tageDerWoche(woche).filter((d) => d >= heute).reduce((n, d) => {
    const verplant = aufgabenDesTages(d, daten.aufgaben).reduce((s, a) => s + a.dauerMin, 0);
    return n + Math.max(0, Math.floor((verfuegbar(d, daten.profil, daten.wochen[woche]) - verplant) / dauer));
  }, 0);
}
