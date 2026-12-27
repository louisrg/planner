// Die Regeln aus plan/1-produkt.md (1.9) als reine Funktionen: keine Uhr, kein Speicher, kein DOM.
import { minAusUhr, tageDerWoche, tageZwischen, wochentag } from "./datum.js";

export const MAX_AUFGABEN = 3;
const PAUSE_MIN = 10;
const PUFFER_MIN = 10;

// ---------- Zeit eines Tages ----------

function zeitfenster(datum, profil, wochenDok) {
  const frei = wochenDok?.ferien || wochentag(datum) >= 6;
  return frei ? profil.zeiten.frei : profil.zeiten.schultag;
}

export function verfuegbar(datum, profil, wochenDok) {
  return wochenDok?.zeit?.[datum] ?? zeitfenster(datum, profil, wochenDok).min;
}

export function startzeit(datum, profil, wochenDok, tagDok) {
  return minAusUhr(tagDok?.start ?? zeitfenster(datum, profil, wochenDok).start);
}

export function fokusMin(tagDok) {
  const summe = (tagDok?.sitzungen ?? []).reduce((s, x) => s + x.min * x.faktor, 0);
  return Math.round(summe);
}

export function restzeitHeute({ verfuegbarMin, fokusHeuteMin, startMin, schlussMin, jetztMin }) {
  return Math.max(0, Math.min(verfuegbarMin - fokusHeuteMin, schlussMin - Math.max(jetztMin, startMin)));
}

// ---------- Aufgaben ----------

export function restAufgabe(aufgabe) {
  return Math.ceil(Math.max(aufgabe.dauerMin - aufgabe.fokusMin, 10) / 5) * 5;
}

export function fertigUm({ jetztMin, startMin, reste }) {
  const arbeit = reste.reduce((s, r) => s + r, 0);
  return Math.max(jetztMin, startMin) + arbeit + PAUSE_MIN * Math.max(0, reste.length - 1);
}

export function tagGeplant(datum, aufgaben) {
  return aufgaben
    .filter((a) => a.datum === datum && a.status !== "gestrichen")
    .reduce((s, a) => s + a.dauerMin, 0);
}

// tage und aufgaben wie bei planeNeu (planung.js): nur offene Aufgaben, Tage ab heute.
export function zeitproblem({ heute, tage, aufgaben }) {
  const ueberfaellig = aufgaben.filter((a) => a.datum && a.datum < heute).length;
  if (ueberfaellig) return { art: "ueberfaellig", anzahl: ueberfaellig };

  const nachFrist = aufgaben.filter((a) => a.bis && (a.bis < heute || (a.datum && a.datum > a.bis))).length;
  if (nachFrist) return { art: "frist", anzahl: nachFrist };

  for (const tag of tage) {
    const amTag = aufgaben.filter((a) => a.datum === tag.datum);
    const bedarfMin = amTag.reduce((s, a) => s + a.restMin, 0);
    if (tag.datum === heute) {
      if (bedarfMin > tag.restMin + PUFFER_MIN) return { art: "heute", bedarfMin, zeitMin: tag.restMin };
    } else if (amTag.length > MAX_AUFGABEN || bedarfMin > tag.restMin) {
      return { art: "woche", datum: tag.datum };
    }
  }
  return null;
}

// ---------- Ziele ----------

// Gerade Linie von Punkt zu Punkt über Kalendertage.
export function soll(ziel, datum) {
  const punkte = [
    ["2027-03-31", ziel.etappen[0]],
    ["2027-06-30", ziel.etappen[1]],
    ["2027-09-30", ziel.etappen[2]],
    ["2027-12-31", ziel.ziel],
  ].filter(([tag]) => tag > ziel.startDatum);

  let [vonTag, vonWert] = [ziel.startDatum, ziel.start];
  if (datum <= vonTag) return vonWert;
  for (const [tag, wert] of punkte) {
    if (datum <= tag) {
      return vonWert + (wert - vonWert) * (tageZwischen(vonTag, datum) / tageZwischen(vonTag, tag));
    }
    [vonTag, vonWert] = [tag, wert];
  }
  return ziel.ziel;
}

// ziel braucht seine id. wochen: alle Wochen-Dokumente als Liste.
export function ist(ziel, wochen) {
  if (ziel.zaehlweise !== "aufgaben") return ziel.aktuell;
  return ziel.start + wochen.reduce((s, w) => s + (w.bilanz?.zielZaehler?.[ziel.id] ?? 0), 0);
}

export function anteil(wert, ziel) {
  if (ziel.ziel === ziel.start) return 0;
  return Math.min(1, Math.max(0, (wert - ziel.start) / (ziel.ziel - ziel.start)));
}

export function fortschritt(ziel, wochen) {
  return anteil(ist(ziel, wochen), ziel);
}

// Kaufmännisch gerundet: ganze Zahl, oder eine Stelle, wenn Start oder Ziel Nachkommastellen haben.
export function sollAnzeige(wert, ziel) {
  const f = Number.isInteger(ziel.start) && Number.isInteger(ziel.ziel) ? 1 : 10;
  const gerundet = Math.round(Math.abs(wert) * f + 1e-9) / f;
  return wert < 0 && gerundet !== 0 ? -gerundet : gerundet;
}

// ---------- Woche ----------

// aufgaben und tage als Listen. Was nicht zur Woche gehört, wird übergangen.
export function bilanz(woche, aufgaben, tage, profil, wochenDok) {
  const wochentage = tageDerWoche(woche);
  const meine = aufgaben.filter((a) => a.woche === woche);
  const meineTage = tage.filter((t) => t.woche === woche);
  const erledigte = meine.filter((a) => a.status === "erledigt");
  const summe = (liste, wert) => liste.reduce((s, x) => s + wert(x), 0);

  const aktiv = new Set([
    ...meineTage.filter((t) => fokusMin(t) > 0).map((t) => t.datum),
    ...erledigte.map((a) => a.erledigtAm?.slice(0, 10) ?? a.datum).filter((d) => wochentage.includes(d)),
  ]);
  const handy = meineTage.map((t) => t.handyMin).filter((m) => m != null);
  const zielZaehler = {};
  for (const a of erledigte) if (a.zielId) zielZaehler[a.zielId] = (zielZaehler[a.zielId] ?? 0) + 1;

  return {
    sollMin: summe(wochentage, (d) => verfuegbar(d, profil, wochenDok)),
    fokusMin: summe(meineTage, fokusMin),
    geplant: meine.filter((a) => a.datum && a.status !== "gestrichen").length + (wochenDok?.hinausgeschoben ?? 0),
    erledigt: erledigte.length,
    aktiveTage: aktiv.size,
    handyMinSchnitt: handy.length ? Math.round(summe(handy, (m) => m) / handy.length) : null,
    keinBock: {
      gedrueckt: summe(meineTage, (t) => t.keinBock?.gedrueckt ?? 0),
      gestartet: summe(meineTage, (t) => t.keinBock?.gestartet ?? 0),
    },
    zielZaehler,
  };
}

export function leistenZustand(b) {
  if (!b || b.fokusMin <= 0) return "leer";
  if (b.fokusMin >= b.sollMin) return "voll";
  return b.fokusMin >= b.sollMin / 2 ? "halb" : "angefangen";
}
