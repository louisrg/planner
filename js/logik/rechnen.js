// Die Regeln aus plan/1-produkt.md (1.9) als reine Funktionen: keine Uhr, kein Speicher, kein DOM.
import { tageDerWoche, tageZwischen, wochentag } from "./datum.js";

// ---------- Zeit eines Tages ----------

function zeitfenster(datum, profil, wochenDok) {
  const frei = wochenDok?.ferien || wochentag(datum) >= 6;
  return frei ? profil.zeiten.frei : profil.zeiten.schultag;
}

export function verfuegbar(datum, profil, wochenDok) {
  const min = zeitfenster(datum, profil, wochenDok).min;
  return wochenDok?.zeit?.[datum] ?? (wochenDok?.klausur ? Math.round(min / 10) * 5 : min);   // Klausurwoche: die Hälfte
}

export function fokusMin(tagDok) {
  const summe = (tagDok?.sitzungen ?? []).reduce((s, x) => s + x.min * x.faktor, 0);
  return Math.round(summe);
}

// ---------- Aufgaben ----------

export function restAufgabe(aufgabe) {
  return Math.ceil(Math.max(aufgabe.dauerMin - aufgabe.fokusMin, 10) / 5) * 5;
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
  const zielMin = {};
  for (const s of meineTage.flatMap((t) => t.sitzungen ?? [])) {
    const id = s.zielId ?? (s.aufgabeId && aufgaben.find((a) => a.id === s.aufgabeId)?.zielId);
    if (id && s.min * s.faktor) zielMin[id] = Math.round((zielMin[id] ?? 0) + s.min * s.faktor);
  }

  return {
    sollMin: summe(wochentage, (d) => verfuegbar(d, profil, wochenDok)),
    fokusMin: summe(meineTage, fokusMin),
    // Alles, was in der Woche zu tun war, auch To-dos ohne Uhrzeit.
    geplant: meine.filter((a) => a.status !== "gestrichen").length + (wochenDok?.hinausgeschoben ?? 0),
    erledigt: erledigte.length,
    aktiveTage: aktiv.size,
    handyMinSchnitt: handy.length ? Math.round(summe(handy, (m) => m) / handy.length) : null,
    keinBock: {
      gedrueckt: summe(meineTage, (t) => t.keinBock?.gedrueckt ?? 0),
      gestartet: summe(meineTage, (t) => t.keinBock?.gestartet ?? 0),
    },
    zielZaehler,
    zielMin,
  };
}

export function leistenZustand(b) {
  if (!b || b.fokusMin <= 0) return "leer";
  if (b.fokusMin >= b.sollMin) return "voll";
  return b.fokusMin >= b.sollMin / 2 ? "halb" : "angefangen";
}
