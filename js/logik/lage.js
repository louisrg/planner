// Was die Ansichten zeigen, aus dem Zustand berechnet. Rein: die Zeit kommt als Argument.
import { nachbarWoche, tageDerWoche, wochenKey, wochenNummer } from "./datum.js";
import { anteil, ist, soll, sollAnzeige } from "./rechnen.js";

export const BEREICHE = ["business", "koerper", "kopf"];
// Die drei Bereiche, in denen er sich Ziele setzt.
export const BEREICH_NAMEN = { business: "Business & Geld", koerper: "Gesundheit", kopf: "Beziehungen & Glück" };
const QUARTALE = [["2027-03-31", "31.3."], ["2027-06-30", "30.6."], ["2027-09-30", "30.9."]];

export const zieleSortiert = (ziele) => [...ziele].sort((a, b) =>
  BEREICHE.indexOf(a.bereich) - BEREICHE.indexOf(b.bereich) || a.reihenfolge - b.reihenfolge || (a.erstellt < b.erstellt ? -1 : 1));

// Ein ruhendes Ziel bleibt gespeichert, steht aber in keiner Liste mehr.
export const aktiveZiele = (ziele) => zieleSortiert(Object.values(ziele).filter((z) => !z.ruht));

export function zielLage(ziel, wochen, heute) {
  const wert = ist(ziel, wochen);
  const sollWert = soll(ziel, heute);
  const i = QUARTALE.findIndex(([tag]) => heute <= tag);
  return {
    ist: wert,
    anteil: anteil(wert, ziel),
    sollAnteil: anteil(sollWert, ziel),
    soll: sollAnzeige(sollWert, ziel),
    etappenAnteile: ziel.etappen.map((e) => anteil(e, ziel)),
    etappe: i < 0
      ? { name: "Ziel", wert: ziel.ziel, bis: "31.12." }
      : { name: "Etappe", wert: ziel.etappen[i], bis: QUARTALE[i][1] },
  };
}

// Der Abstand zum Soll als Satz, mit Zahl statt Urteil. Leer, solange noch nichts zu erwarten ist.
export function abstandWort(lage, formatZahl) {
  const d = Math.round((lage.ist - lage.soll) * 10) / 10;
  if (!lage.ist && !lage.soll) return "";
  return d === 0 ? "Genau im Plan." : `${formatZahl(Math.abs(d))} ${d > 0 ? "mehr" : "weniger"} als bis heute geplant.`;
}

// Drei gleichmäßige Etappen zwischen Start und Ziel.
export function etappenVorschlag(start, ziel) {
  const f = Number.isInteger(start) && Number.isInteger(ziel) ? 1 : 10;
  return [1, 2, 3].map((q) => Math.round((start + ((ziel - start) * q) / 4) * f) / f);
}

// Alle Wochen der Jahresleiste. luecke: hier beginnt ein neues Quartal (gezählt am Donnerstag).
export function leiste(eingerichtetAm, heute) {
  const laufend = wochenKey(heute);
  const quartal = (woche) => {
    const donnerstag = tageDerWoche(woche)[3];
    return `${donnerstag.slice(0, 4)}-${Math.floor((Number(donnerstag.slice(5, 7)) - 1) / 3)}`;
  };
  const striche = [];
  for (let w = wochenKey(eingerichtetAm); w <= "2027-W52"; w = nachbarWoche(w, 1)) {
    striche.push({
      woche: w,
      lage: w < laufend ? "vergangen" : w === laufend ? "laufend" : "zukunft",
      luecke: striche.length > 0 && quartal(w) !== quartal(striche[striche.length - 1].woche),
    });
  }
  return striche;
}

export function jahresStand(heute) {
  const woche = wochenKey(heute);
  if (woche < "2027-W01") return "Vorlauf";
  if (woche > "2027-W52") return "Abschluss";
  return `Woche ${wochenNummer(woche)} von 52`;
}
