// Zeitblöcke: was an einem Tag steht, was sich beißt, und wie es neu verteilt wird.
// Rein: keine Uhr, kein Speicher, kein DOM. Zeiten sind Minuten seit Mitternacht.
import { minAusUhr, plusTage, wochenKey, wochentag } from "./datum.js";
import { rangfolge } from "./planung.js";
import { verfuegbar } from "./rechnen.js";

export const RASTER_MIN = 15;
const PAUSE_MIN = 10;
const HORIZONT_TAGE = 7;

export function findetStatt(termin, datum, ferien = false) {
  if (termin.ausser?.includes(datum) || (ferien && termin.schulzeit)) return false;
  if (termin.datum) return termin.datum === datum;
  return Boolean(termin.wochentage?.includes(wochentag(datum)))
    && (!termin.ab || datum >= termin.ab) && (!termin.bis || datum <= termin.bis);
}

// Die Termine aus Google Kalender kommen als Text in einem Dokument. Einmal zerlegt, dann nach Tag.
const zerlegt = new WeakMap();
function googleAm(datum, google) {
  if (!google) return [];
  if (!zerlegt.has(google)) {
    const tage = {};
    for (const t of JSON.parse(google.json)) (tage[t.datum] ??= []).push(t);
    zerlegt.set(google, tage);
  }
  return zerlegt.get(google)[datum] ?? [];
}

export function termineAm(datum, { termine, wochen, google }) {
  const ferien = Boolean(wochen[wochenKey(datum)]?.ferien);
  const eigene = Object.values(termine)
    .filter((t) => findetStatt(t, datum, ferien))
    .map((t) => ({
      id: `${t.id}@${datum}`, quelleId: t.id, art: "termin", titel: t.titel, datum,
      von: t.von, dauer: t.dauerMin, ganztags: Boolean(t.ganztags),
    }));
  // Steht derselbe Termin in beiden Kalendern, zeigt der Planner ihn nur einmal.
  const doppelt = (t) => eigene.some((e) => e.titel === t.titel && e.von === t.von && e.dauer === t.dauerMin);
  return [...eigene, ...googleAm(datum, google).filter((t) => !doppelt(t)).map((t) => ({
    id: `google:${t.id}`, quelleId: null, art: "termin", titel: t.titel, datum,
    von: t.von, dauer: t.dauerMin, ganztags: t.ganztags, fremd: true,
  }))];
}

const alsBlock = (a) => ({
  id: a.id, quelleId: a.id, art: "aufgabe", titel: a.titel, datum: a.datum,
  von: a.von, dauer: a.dauerMin, fertig: a.status === "erledigt",
});

export function bloeckeAm(datum, daten) {
  return [
    ...termineAm(datum, daten),
    ...Object.values(daten.aufgaben)
      .filter((a) => a.datum === datum && a.von != null && a.status !== "gestrichen").map(alsBlock),
  ];
}

export const aufgabenDesTages = (datum, aufgaben) => Object.values(aufgaben)
  .filter((a) => a.datum === datum && a.von != null && a.status !== "gestrichen")
  .sort((a, b) => a.von - b.von || (a.id < b.id ? -1 : 1));

// Was für ein Ziel vorgemerkt ist, aber noch keinen Tag hat.
export const schritteFuer = (zielId, aufgaben) => Object.values(aufgaben)
  .filter((a) => a.zielId === zielId && a.status === "offen" && !a.datum).sort((a, b) => (a.erstellt < b.erstellt ? -1 : 1));

// Die nächste offene Aufgabe eines Ziels: zuerst, was schon im Kalender steht, sonst der älteste vorgemerkte Schritt.
export const naechsteFuer = (zielId, aufgaben, heute) => Object.values(aufgaben)
  .filter((a) => a.zielId === zielId && a.status === "offen" && a.von != null && a.datum >= heute)
  .sort((a, b) => (a.datum === b.datum ? a.von - b.von : a.datum < b.datum ? -1 : 1))[0] ?? schritteFuer(zielId, aufgaben)[0] ?? null;

// Die To-dos einer Woche für ein Ziel: was in dieser Woche steht, und was offen ohne Zeit aus früheren Wochen wartet.
// Zuerst, was einen Tag hat, dann der Rest in der Reihenfolge, in der er aufgeschrieben wurde.
const todoRang = (a) => `${a.datum ?? "9999-99-99"} ${String(a.von ?? 9999).padStart(4, "0")} ${a.erstellt ?? ""} ${a.id}`;
export const wochenTodos = (zielId, woche, aufgaben) => Object.values(aufgaben)
  .filter((a) => a.zielId === zielId && a.status !== "gestrichen" && (a.woche === woche || (a.status === "offen" && a.datum == null && a.woche < woche)))
  .sort((a, b) => (todoRang(a) < todoRang(b) ? -1 : 1));

// Offene Aufgaben ohne Zeit. In der laufenden Woche auch die aus früheren Wochen.
export const ohneZeit = (woche, laufend, aufgaben) => Object.values(aufgaben)
  .filter((a) => a.status === "offen" && a.datum == null
    && (a.woche === woche || (woche === laufend && a.woche < laufend)))
  .sort((a, b) => (a.erstellt < b.erstellt ? -1 : 1));

// Blöcke, die sich überschneiden, stehen nebeneinander: [{ block, spur, spuren }]
export function spuren(bloecke) {
  const erg = [];
  let gruppe = [];
  let ende = -1;
  const schliesse = () => {
    const n = Math.max(0, ...gruppe.map((g) => g.spur + 1));
    for (const g of gruppe) erg.push({ ...g, spuren: n });
    gruppe = [];
  };
  for (const block of [...bloecke].sort((a, b) => a.von - b.von || b.dauer - a.dauer)) {
    if (block.von >= ende) { schliesse(); ende = -1; }
    let spur = 0;
    while (gruppe.some((g) => g.spur === spur && g.block.von + g.block.dauer > block.von)) spur++;
    gruppe.push({ block, spur });
    ende = Math.max(ende, block.von + block.dauer);
  }
  schliesse();
  return erg;
}

const beisst = (a, b, abstand = 0) => a.von < b.von + b.dauer + abstand && b.von < a.von + a.dauer + abstand;

// Offene Aufgaben, die vorbei sind oder auf etwas anderem liegen. laeuft: die Aufgabe im Timer.
export function probleme({ heute, jetztMin, daten, laeuft = null }) {
  const letzter = plusTage(heute, HORIZONT_TAGE - 1);
  return Object.values(daten.aufgaben).filter((a) => {
    if (a.status !== "offen" || !a.datum || a.von == null || a.id === laeuft || a.datum > letzter) return false;
    if (a.datum < heute || (a.datum === heute && a.von + a.dauerMin <= jetztMin)) return true;
    const ich = alsBlock(a);
    return bloeckeAm(a.datum, daten).some((b) => b.id !== a.id && !b.ganztags && !b.fertig && beisst(ich, b)
      && (b.art === "termin" || b.von < ich.von || (b.von === ich.von && b.id < ich.id)));
  });
}

const fensterAm = (datum, { profil, wochen }) => {
  const frei = wochen[wochenKey(datum)]?.ferien || wochentag(datum) >= 6;
  return { von: minAusUhr((frei ? profil.zeiten.frei : profil.zeiten.schultag).start), bis: minAusUhr(profil.zeiten.schluss) };
};

// belegt: { [datum]: Blöcke }. mitGrenze: höchstens so viel Arbeit, wie der Tag laut Einstellung hat.
function findePlatz({ dauer, tage, belegt, heute, jetztMin, daten, bis, mitGrenze }) {
  for (const datum of tage) {
    if (bis && datum > bis) break;
    const bloecke = belegt[datum];
    if (mitGrenze) {
      const arbeit = bloecke.filter((b) => b.art === "aufgabe").reduce((s, b) => s + b.dauer, 0);
      if (arbeit + dauer > verfuegbar(datum, daten.profil, daten.wochen[wochenKey(datum)])) continue;
    }
    const f = fensterAm(datum, daten);
    const ab = datum === heute ? Math.max(f.von, jetztMin + 5) : f.von;
    for (let von = Math.ceil(ab / RASTER_MIN) * RASTER_MIN; von + dauer <= f.bis; von += RASTER_MIN) {
      if (!bloecke.some((b) => beisst({ von, dauer }, b, PAUSE_MIN))) return { datum, von };
    }
  }
  return null;
}

// Der nächste freie Platz für eine einzelne Aufgabe ab einem Tag.
export function naechsterPlatz({ dauer, ab, heute, jetztMin, daten, tage = HORIZONT_TAGE }) {
  const liste = Array.from({ length: tage }, (_, i) => plusTage(ab, i));
  const belegt = Object.fromEntries(liste.map((d) => [d, bloeckeAm(d, daten).filter((b) => !b.ganztags)]));
  return findePlatz({ dauer, tage: liste, belegt, heute, jetztMin, daten, mitGrenze: false });
}

// Gibt mehreren Aufgaben nacheinander einen Platz: [{ id, datum, von }]. wunsch: ab diesem Tag zuerst suchen.
// Passt etwas nicht mehr in die Arbeitszeit, bleibt es ohne Zeit, außer mit ueberziehen.
export function gibPlaetze(auftraege, { tage, heute, jetztMin, daten, ueberziehen = false }) {
  const ids = new Set(auftraege.map((a) => a.id));
  const belegt = Object.fromEntries(tage.map((d) => [d, bloeckeAm(d, daten).filter((b) => !b.ganztags && !ids.has(b.id))]));
  return auftraege.map(({ id, dauer, wunsch }) => {
    const reihe = [...tage.filter((d) => d >= (wunsch ?? "")), ...tage.filter((d) => d < (wunsch ?? ""))];
    const frage = { dauer, tage: reihe, belegt, heute, jetztMin, daten };
    const platz = findePlatz({ ...frage, mitGrenze: true }) ?? (ueberziehen ? findePlatz({ ...frage, mitGrenze: false }) : null);
    if (platz) belegt[platz.datum].push({ id, art: "aufgabe", von: platz.von, dauer });
    return { id, datum: platz?.datum ?? null, von: platz?.von ?? null };
  });
}

// Vorschlag: [{ id, datum, von }]. datum null heißt: passt in den nächsten sieben Tagen nicht.
// Zuerst wandert nur, was klemmt. Reicht das nicht, wird alles Offene nach Wichtigkeit neu verteilt.
export function ordneNeu({ heute, jetztMin, daten, laeuft = null }) {
  const tage = Array.from({ length: HORIZONT_TAGE }, (_, i) => plusTage(heute, i));
  const klemmt = probleme({ heute, jetztMin, daten, laeuft });
  const alleOffenen = Object.values(daten.aufgaben)
    .filter((a) => a.status === "offen" && a.von != null && a.id !== laeuft && a.datum <= tage[tage.length - 1]);

  const verteile = (beweglich, eigenerZuerst) => {
    const ids = new Set(beweglich.map((a) => a.id));
    const belegt = Object.fromEntries(tage.map((d) => [d,
      bloeckeAm(d, daten).filter((b) => !b.ganztags && !b.fertig && !ids.has(b.id))]));
    return rangfolge(beweglich.map((a) => ({ ...a, reihenfolge: a.von })), heute).map((a) => {
      const block = { id: a.id, art: "aufgabe", von: a.von, dauer: a.dauerMin };
      const bis = a.bis && a.bis < heute ? heute : a.bis;
      const bleibt = eigenerZuerst && a.datum >= heute && !(a.datum === heute && a.von + a.dauerMin <= jetztMin)
        && !belegt[a.datum].some((b) => beisst(block, b));
      const frage = { dauer: a.dauerMin, tage, belegt, heute, jetztMin, daten, bis };
      const platz = bleibt ? { datum: a.datum, von: a.von }
        : findePlatz({ ...frage, mitGrenze: true }) ?? findePlatz({ ...frage, mitGrenze: false });
      if (platz) belegt[platz.datum].push({ ...block, von: platz.von });
      return { id: a.id, datum: platz?.datum ?? null, von: platz?.von ?? null };
    });
  };

  let plan = verteile(klemmt, false);
  if (plan.some((p) => p.datum === null)) plan = verteile(alleOffenen, true);
  return plan.filter((p) => {
    const a = daten.aufgaben[p.id];
    return a.datum !== p.datum || a.von !== p.von;
  });
}
