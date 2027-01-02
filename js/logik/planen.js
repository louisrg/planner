// Was die App für iPhone und MacBook zusätzlich rechnet (dort: Kern/Planen.swift), hier für die Internetseite:
// Quartalsziele je Bereich, To-dos einer Woche, die Quote aller Gewohnheiten je Tag, Ferien, Fokus aus dem Kalender.
// Rein: keine Uhr, kein Speicher, kein DOM.
import { formatUhr, plusTage, wochenKey, wochentag } from "./datum.js";
import { geschafft, vorgesehen } from "./gewohnheit.js";
import { ohneZeit } from "./kalender.js";
import { BEREICH_NAMEN, aktiveZiele } from "./lage.js";
import { quartalsziele } from "./rueckblick.js";

export const JE_BEREICH = 5;                    // mehr Quartalsziele je Bereich werden unübersichtlich
export const OFFEN_MIN = 600;                   // "Hochzählen": Die Zeit läuft hoch, die Grenze sind 10 Stunden
export const GEWOHNHEITEN = 8;                  // so viele Gewohnheiten gehen

// ---------- Quartalsziele je Bereich ----------

// Ein Quartalsziel liegt in quartale[nr].meilensteine des ersten aktiven Ziels seines Bereichs, dem Träger.
export const traeger = (ziele, bereich) => aktiveZiele(ziele).find((z) => z.bereich === bereich) ?? null;
// Ein Ziel, das nur angelegt wurde, um Quartalsziele daran zu hängen, ist kein Jahresziel.
export const nurTraeger = (z) => !z.einheit && z.titel === BEREICH_NAMEN[z.bereich];
export const jahresziele = (ziele, bereich) => aktiveZiele(ziele).filter((z) => z.bereich === bereich && !nurTraeger(z));
export const quartalszieleIm = (ziele, bereich, nr) => aktiveZiele(ziele).filter((z) => z.bereich === bereich)
  .flatMap((z) => quartalsziele(z, nr).map((m, index) => ({ zielId: z.id, nr, index, text: m.text, erledigt: Boolean(m.erledigt) })));

// ---------- To-dos ----------

// Offene To-dos ohne Zeit für eine Woche, das Wichtige zuerst.
export const todosOhneZeit = (woche, laufend, aufgaben) => [...ohneZeit(woche, laufend, aufgaben)]
  .sort((a, b) => Number(Boolean(b.wichtig)) - Number(Boolean(a.wichtig)));

// Alles, was in einer Woche zu tun ist: erst das Offene (mit Tag vor ohne Tag), dann das Erledigte.
export function aufgabenDerWoche(woche, laufend, aufgaben) {
  const rang = (a) => `${a.status === "offen" ? 0 : 1} ${a.datum ?? "9999-99-99"} ${String(a.von ?? 9999).padStart(4, "0")} ${a.wichtig ? 0 : 1} ${a.erstellt ?? ""} ${a.id}`;
  return Object.values(aufgaben)
    .filter((a) => a.status !== "gestrichen" && (a.woche === woche || (woche === laufend && a.status === "offen" && a.datum == null && a.woche < woche)))
    .sort((a, b) => (rang(a) < rang(b) ? -1 : 1));
}

// ---------- Gewohnheiten ----------

// Wie viele der Gewohnheiten, die an dem Tag vorgesehen waren, geschafft sind.
export function tagesQuote(gewohnheiten, tag) {
  let [fertig, von] = [0, 0];
  for (const g of gewohnheiten) {
    if (geschafft(g, tag)) { fertig += 1; von += 1; } else if (vorgesehen(g, tag) && tag >= (g.plan[0]?.ab ?? tag)) von += 1;
  }
  return { fertig, von };
}
// Der ganze Monat bis heute. Der heutige Tag ist noch nicht vorbei: Von ihm zählt erst, was schon geschafft ist.
export function monatsQuote(gewohnheiten, monat, heute, quote = (tag) => tagesQuote(gewohnheiten, tag)) {
  let [fertig, von] = [0, 0];
  for (const tag of tageImMonat(monat).tage.filter((d) => d <= heute)) {
    const q = quote(tag);
    fertig += q.fertig;
    von += tag === heute ? q.fertig : q.von;
  }
  return { fertig, von };
}
// ---------- Handyzeit als Gewohnheit ----------

export const HANDY_LIMIT = 60;
export const HANDY_ANFANG = "2026-01-01";
// Das Limit, das an dem Tag galt. Ohne Verlauf gilt das Limit von jetzt.
export function handyLimit(profil, tag) {
  const limits = profil?.handy?.limits ?? {};
  const ab = Object.keys(limits).filter((k) => k <= tag).sort().pop();
  return (ab != null ? limits[ab] : null) ?? profil?.handy?.zielMin ?? HANDY_LIMIT;
}
// Ein Limit in Worten: "30 min", "1 h", "1,5 h".
export const limitWort = (min) => (min < 60 ? `${min} min` : min % 60 === 0 ? `${min / 60} h` : `${Math.floor(min / 60)},${Math.floor(((min % 60) * 10) / 60)} h`);
// Die Handyzeit eines Tages in Minuten, wie sie das iPhone gezählt hat. null: keine Angabe.
// Von heute gibt es nur den Zwischenstand, den das iPhone zuletzt gemeldet hat. Am nächsten Tag gilt er nicht mehr.
export const handyStand = (daten, heute) => (daten.profil?.handy?.heute?.tag === heute ? daten.profil.handy.heute : null);
export const handyzeit = (daten, tag, heute) => daten.tage?.[tag]?.handyMin ?? daten.profil?.handy?.tage?.[tag] ?? (tag === heute ? handyStand(daten, heute)?.min : null) ?? null;
// Unter dem Limit geblieben? Genau das Limit zählt noch als geschafft.
export const handyGeschafft = (min, profil, tag) => min <= handyLimit(profil, tag);
// So viele Tage in Folge unter dem Limit, bis gestern. Ein Tag ohne Angabe beendet die Reihe.
// Der heutige Tag zählt erst, wenn er vorbei ist. Ist er schon über dem Limit, ist die Reihe gerissen.
export function handyStreak(profil, heute, min) {
  const m = min(heute);
  if (m != null && !handyGeschafft(m, profil, heute)) return 0;
  let n = 0;
  for (let tag = plusTage(heute, -1); ; tag = plusTage(tag, -1)) {
    const wert = min(tag);
    if (wert == null || !handyGeschafft(wert, profil, tag)) return n;
    n += 1;
  }
}
// Die Gewohnheiten eines Tages zusammen mit der Handyzeit, wenn es für den Tag eine Angabe gibt.
export function tagesQuoteMitHandy(gewohnheiten, tag, profil, handyMin) {
  const q = tagesQuote(gewohnheiten, tag);
  return handyMin == null ? q : { fertig: q.fertig + (handyGeschafft(handyMin, profil, tag) ? 1 : 0), von: q.von + 1 };
}

// Die Tage eines Monats ("2027-03") und wie viele leere Felder vor dem Ersten stehen (Montag zuerst).
export function tageImMonat(monat) {
  const tage = [];
  for (let tag = `${monat}-01`; tag.startsWith(monat); tag = plusTage(tag, 1)) tage.push(tag);
  return { tage, davor: wochentag(`${monat}-01`) - 1 };
}
export function nachbarMonat(monat, n) {
  const m = Number(monat.slice(5, 7)) - 1 + n;
  const jahr = Number(monat.slice(0, 4)) + Math.floor(m / 12);
  return `${jahr}-${String((((m % 12) + 12) % 12) + 1).padStart(2, "0")}`;
}

// ---------- Ferien ----------

// Die bayerischen Schulferien als ganze Wochen: Weihnachten 2026/27 (bis 8.1.), Frühjahr (8.–12.2.), Ostern (22.3.–2.4.),
// Pfingsten (18.–28.5.), Sommer (2.8.–13.9.), Allerheiligen (2.–5.11.), Weihnachten 2027/28 (ab 24.12.).
// Einzelne freie Tage am Rand (13.9., 24.12.) machen keine Ferienwoche.
export const FERIEN_BAYERN = ["2026-W53", "2027-W01", "2027-W06", "2027-W12", "2027-W13", "2027-W20", "2027-W21",
  "2027-W31", "2027-W32", "2027-W33", "2027-W34", "2027-W35", "2027-W36", "2027-W44", "2027-W52"];
// Welche Ferienwochen ab der laufenden Woche noch nicht markiert sind.
export const fehlendeFerien = (wochen, heute) => FERIEN_BAYERN.filter((w) => w >= wochenKey(heute) && !wochen[w]?.ferien);

// ---------- Fokus ----------

// Worauf der laufende Timer zeigt: eine Aufgabe, oder nur ein Name (ein Termin, ein Fokus ohne Aufgabe). null: Es läuft keiner.
export const timerTitel = ({ timer, aufgaben }) => (timer?.laeuft ? aufgaben[timer.aufgabeId]?.titel ?? timer.titel ?? "Fokus" : null);

// Ein Block im Kalender lässt sich starten, wenn er von heute ist, offen, und gerade läuft oder noch kommt.
export const startbar = (b, heute, jetztMin) => b.datum === heute && b.von != null && b.von + b.dauer > jetztMin && !b.fertig && !b.ganztags && b.id !== "neu";
// Wie lange der Fokus für einen Block läuft: seine Dauer. Läuft der Block gerade, dann bis zu seinem Ende.
export function fokusFuerBlock(b, heute, jetztMin) {
  const mitten = b.datum === heute && b.von <= jetztMin && jetztMin < b.von + b.dauer;
  return mitten ? Math.max(5, b.von + b.dauer - jetztMin) : b.dauer;
}
// Was über der Aufgabe auf "Heute" steht: ob sie noch kommt, gerade dran ist oder schon wartet.
export function lageWort(a, jetztMin) {
  const von = a.von ?? 0;
  return jetztMin < von ? "Als Nächstes" : jetztMin < von + a.dauerMin ? "Jetzt" : `Seit ${formatUhr(von).replace(/^0/, "")} offen`;
}
// Die Dauer neben dem Start-Knopf. wahl: 0 so lange wie geplant, -1 hochzählen, sonst Minuten.
export const FOKUS_WAHL = [0, 15, 25, 45, 60, 90, -1];
