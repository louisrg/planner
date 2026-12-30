// Aktionen, die es zuerst in der App für iPhone und MacBook gab (dort: Kern/Planen.swift und der Timer in Kern/Aktionen.swift):
// Fokus mit freier Dauer, zum Hochzählen und ohne Aufgabe, Quartalsziele je Bereich, To-dos, Ferien.
// Auch hier gilt: eine Handlung, ein Stapel. Geschrieben wird nur über die Helfer aus aktionen.js.
import { jetzt } from "./uhr.js";
import { ZU, setzeUi, speicher, zeigeAnsicht, zustand } from "./store.js";
import { aendern, gelaufenMs, heute, inTag, inWoche, jetztMin, loescheZiel, planeTon, sageTonAb, schliesseTimer, setzen, speichere, starteTimer, stempel, zeigeZurueck } from "./aktionen.js";
import { neueAufgabe, schliesseQuartalAb, schliesseWocheAb, setzeMeilensteine } from "./aktionen-mehr.js";
import { formatUhr, minAusUhr, nachbarWoche, tageDerWoche, wochenKey, wochentag } from "./logik/datum.js";
import { aufgabenDesTages, gibPlaetze } from "./logik/kalender.js";
import { BEREICH_NAMEN } from "./logik/lage.js";
import { quartalsziele } from "./logik/rueckblick.js";
import { HANDY_ANFANG, HANDY_LIMIT, OFFEN_MIN, fehlendeFerien, fokusFuerBlock, traeger } from "./logik/planen.js";

const knapp = (text) => String(text ?? "").trim().slice(0, 120);
const kurz = (m) => formatUhr(m).replace(/^0/, "");

// ---------- Fokus ----------

// Läuft schon ein Timer, auch einer vom iPhone, startet hier kein zweiter.
const laeuftSchon = () => Boolean(zustand.timer?.laeuft);
const neuerTimer = (felder) => ({ laeuft: true, gestartetAm: stempel(), beginn: jetzt().getTime(), pausiertSeit: null, gesammeltMs: 0, ...felder });
function starte(timer) {
  const ok = speichere([setzen("timer", timer)]);
  if (ok) {
    if (timer.art !== "offen") planeTon(timer.blockMin * 60);
    setzeUi({ keinBock: null, entwurf: null, timerKlein: null });
  }
  return ok;
}

// art "offen": ohne Ende, die Zeit läuft hoch. minuten: eine selbst gewählte Dauer.
export function starteMit(id, art = "block", minuten = null) {
  if (!zustand.aufgaben[id] || laeuftSchon()) return false;
  // Wie geplant, fünf Minuten und die kleine Version gehen den bisherigen Weg.
  if (art !== "offen" && minuten == null) { starteTimer(id, art); return laeuftSchon(); }
  return starte(neuerTimer({ aufgabeId: id, art, blockMin: art === "offen" ? OFFEN_MIN : minuten }));
}
// wahl: 0 so lange wie geplant, -1 hochzählen, sonst Minuten.
export const starteFokus = (id, wahl = 0) => (wahl === -1 ? starteMit(id, "offen") : wahl > 0 ? starteMit(id, "block", wahl) : starteMit(id));

// Fokus ohne Aufgabe: für einen Termin oder einfach so. minuten null: Die Zeit läuft hoch.
export function starteFrei(titel, minuten = null) {
  if (laeuftSchon()) return false;
  return starte(neuerTimer({ aufgabeId: null, titel: knapp(titel) || "Fokus", art: minuten == null ? "offen" : "block", blockMin: minuten ?? OFFEN_MIN }));
}
// Ein Block im Kalender wird gestartet: Fokus für seine Zeit. Läuft der Block gerade, dann bis zu seinem Ende.
export function starteBlock(b) {
  const min = fokusFuerBlock(b, heute(), jetztMin());
  return b.art === "aufgabe" && zustand.aufgaben[b.quelleId] ? starteMit(b.quelleId, "block", min) : starteFrei(b.titel, min);
}

// danach: "erledigt" | "weiter" (noch ein Block) | "spaeter". Ein Fokus ohne Aufgabe merkt sich statt der Aufgabe seinen Namen
// und zählt als Fokuszeit des Tages, aber für kein Ziel.
export function schliesseFokus({ faktor, danach }) {
  const t = zustand.timer;
  if (!t?.laeuft) return false;
  if (t.aufgabeId != null) { schliesseTimer({ faktor, danach }); return true; }
  sageTonAb();
  const min = Math.floor(gelaufenMs(t, jetzt().getTime()) / 60000);
  const tag = t.gestartetAm.slice(0, 10);
  const schritte = [setzen("timer", { laeuft: false })];
  if (min >= 1) {
    schritte.push(inTag(tag, { sitzungen: [...(zustand.tage[tag]?.sitzungen ?? []), { aufgabeId: null, zielId: null, beginn: t.gestartetAm, min, faktor, ohneTimer: false, titel: t.titel ?? "Fokus" }] }));
  }
  return speichere(schritte, { aktiv: true });
}

// ---------- Ferien und Sonntag ----------

// Trägt die bayerischen Schulferien ein, ab der laufenden Woche. Ändern lässt sich danach jede Woche einzeln.
export function trageFerienEin() {
  const wochen = fehlendeFerien(zustand.wochen, heute());
  return wochen.length ? speichere(wochen.map((w) => inWoche(w, { ferien: true, klausur: false }))) : true;
}

// Der Wochenrückblick ist fertig: Danach steht der Kalender der neuen Woche da, zum Einplanen.
export function schliesseWoche(woche, a) {
  if (!schliesseWocheAb(woche, a)) return false;
  const neu = nachbarWoche(woche, 1);
  const tag = tageDerWoche(neu).find((d) => d >= heute()) ?? tageDerWoche(neu)[0];
  zeigeAnsicht("kalender");
  setzeUi({ ...ZU, planen: neu, gezeigterTag: tag === heute() ? null : tag });
  return true;
}
// Nach „Woche steht" am Sonntag: Ist heute nichts mehr offen, gilt auch der Tag als abgeschlossen.
export function schliesseSonntag() {
  const h = heute();
  if (wochentag(h) === 7 && !zustand.tage[h]?.abend && aufgabenDesTages(h, zustand.aufgaben).every((a) => a.status !== "offen")) {
    speichere([inTag(h, { abend: stempel() })]);
  }
  zeigeAnsicht("heute");
  setzeUi({ ...ZU, planen: null, gezeigterTag: null });
}

// Der Quartalsrückblick ist fertig. Die Ziele für das neue Quartal stehen schon da, danach geht es zu den Zielen.
export function schliesseQuartal(q, a) {
  // Stände, Etappen und „Ruhen lassen" fragt der Rückblick nicht mehr. Alte, halb fertige Antworten dazu gelten nicht.
  const { ziele: _z, staende: _s, ...antworten } = a;
  if (!schliesseQuartalAb(q, antworten)) return false;
  zeigeAnsicht("ziele");
  setzeUi(ZU);
  return true;
}

// ---------- Quartalsziele je Bereich ----------

// Gibt es in dem Bereich noch kein Ziel, entsteht eins, das nur den Namen des Bereichs trägt.
export function neuesQuartalsziel(bereich, nr, text) {
  const t = knapp(text);
  if (!t) return false;
  const stein = { text: t, erledigt: false };
  const ziel = traeger(zustand.ziele, bereich);
  if (ziel) return setzeMeilensteine(ziel, nr, [...quartalsziele(ziel, nr), stein]);
  return speichere([setzen(`ziele/${speicher.neueId()}`, {
    bereich, titel: BEREICH_NAMEN[bereich], einheit: "", start: 0, ziel: 1, etappen: [0, 0, 0], aktuell: 0, zaehlweise: "selbst", warum: "",
    startDatum: heute(), reihenfolge: 0, erstellt: stempel(), quartale: { [nr]: { meilensteine: [stein] } },
  })], { aktiv: true });
}
// q: { zielId, nr, index, text, erledigt } aus quartalszieleIm. Hat sich die Liste inzwischen geändert, passiert nichts.
function aendereQuartalsziel(q, tu) {
  const ziel = zustand.ziele[q.zielId];
  const steine = ziel ? [...quartalsziele(ziel, q.nr)] : [];
  if (q.index >= steine.length || steine[q.index].text !== q.text) return false;
  return setzeMeilensteine(ziel, q.nr, tu(steine));
}
export const hakeQuartalsziel = (q) => aendereQuartalsziel(q, (steine) => steine.map((m, i) => (i === q.index ? { ...m, erledigt: !q.erledigt } : m)));
export function loescheQuartalsziel(q) {
  const alt = zustand.ziele[q.zielId]?.quartale;
  if (aendereQuartalsziel(q, (steine) => steine.filter((_, i) => i !== q.index))) zeigeZurueck({ text: `„${q.text}“ entfernt.`, schritte: [aendern(`ziele/${q.zielId}`, { quartale: alt })] });
}
// Ein Jahresziel wird gelöscht. Hängen Quartalsziele daran, bleiben sie stehen: Das Ziel trägt dann nur noch den Namen seines Bereichs.
export function loescheJahresziel(id) {
  const z = zustand.ziele[id];
  if (!z) return;
  if (![1, 2, 3, 4].some((nr) => quartalsziele(z, nr).length)) { loescheZiel(id); return; }
  speichere([aendern(`ziele/${id}`, { titel: BEREICH_NAMEN[z.bereich], einheit: "", start: 0, ziel: 1, aktuell: 0, etappen: [0, 0, 0], zaehlweise: "selbst", warum: "" })], { aktiv: true });
  setzeUi(ZU);
}

// Wie viel Zeit am Tag in den ablenkenden Apps noch in Ordnung ist. Gezählt wird am iPhone.
// Seit wann welches Limit gilt, bleibt stehen: Ein vergangener Tag wird an dem Limit gemessen, das an ihm galt.
export function setzeHandyLimit(min) {
  const handy = zustand.profil.handy ?? {};
  const limits = { ...(handy.limits ?? {}) };
  if (!Object.keys(limits).length) limits[HANDY_ANFANG] = handy.zielMin ?? HANDY_LIMIT;
  limits[heute()] = min;
  return speichere([aendern("profil", { handy: { ...handy, zielMin: min, limits } })]);
}

// ---------- To-dos ----------

// Ein To-do für eine Woche, noch ohne Zeit.
export function neuesTodo(titel, woche) {
  const t = knapp(titel);
  return t ? speichere([setzen(`aufgaben/${speicher.neueId()}`, neueAufgabe({ titel: t, woche }))], { aktiv: true }) : false;
}
// Legt ein To-do in einen Tag: auf den nächsten freien Platz, notfalls nach Feierabend.
export function legeAuf(id, tag) {
  const a = zustand.aufgaben[id];
  if (!a) return false;
  const [platz] = gibPlaetze([{ id, dauer: a.dauerMin }], { tage: [tag], heute: heute(), jetztMin: jetztMin(), daten: zustand, ueberziehen: true });
  const sonst = tag === heute() ? Math.ceil(jetztMin() / 15) * 15 : minAusUhr(zustand.profil.zeiten.schultag.start ?? "16:00");
  const von = platz.von ?? Math.min(1435 - a.dauerMin, sonst);
  const woche = wochenKey(tag);
  if (!speichere([aendern(`aufgaben/${id}`, { datum: tag, von, ...(woche !== a.woche ? { woche } : {}) })])) return false;
  zeigeZurueck({ text: `„${a.titel}“ steht um ${kurz(von)}.`, schritte: [aendern(`aufgaben/${id}`, { datum: a.datum ?? null, von: a.von ?? null, woche: a.woche })] });
  return true;
}
