// Aktionen für Gewohnheiten, Rückblicke, Jahresplanung, Abend und Neustart.
// Auch hier gilt: eine Handlung, ein Stapel, und ein Dokument kommt darin nur einmal neu vor.
import { ZU, setzeUi, speicher, zeigeAnsicht, zustand } from "./store.js";
import { aendereEntwurf, aendern, alsErledigt, heute, hinaus, inTag, inWoche, jetztMin, loeschen, oeffne, oeffneNeu, setzen, speichere, stempel, zeigeZurueck } from "./aktionen.js";
import { nachbarWoche, plusTage, tageDerWoche, wochenKey, wochentag } from "./logik/datum.js";
import { aufgabenDesTages, gibPlaetze, naechsterPlatz } from "./logik/kalender.js";
import { bilanz } from "./logik/rechnen.js";
import { aktiveZiele, etappenVorschlag } from "./logik/lage.js";
import { QUARTALE, planStand } from "./logik/rueckblick.js";
import { zahlAusText } from "./logik/zahl.js";

export const zeige = (ablauf) => setzeUi({ ...ZU, entwurf: null, ablauf });
export const schliesse = () => setzeUi(ZU);

export const neueAufgabe = (felder) => ({
  titel: "", handgriff: "", zielId: null, wichtig: false, datum: null, von: null, dauerMin: 50, woche: wochenKey(felder.datum ?? heute()),
  reihenfolge: 1000, fokusMin: 0, bis: null, wochenzielId: null, status: "offen", erledigtAm: null, gekuerzt: false, erstellt: stempel(), ...felder,
});
const lage = (daten = zustand) => ({ heute: heute(), jetztMin: jetztMin(), daten });

// ---------- Gewohnheiten ----------

export function hakeGewohnheit(id, datum) {
  const haken = { ...zustand.gewohnheiten[id].haken };
  if (haken[datum]) delete haken[datum]; else haken[datum] = true;
  return speichere([aendern(`gewohnheiten/${id}`, { haken })], { aktiv: datum === heute() });
}
export function sichereGewohnheit(id, { titel, tage }) {
  const alt = zustand.gewohnheiten[id];
  if (!alt) return speichere([setzen(`gewohnheiten/${speicher.neueId()}`, { titel, plan: [{ ab: heute(), tage }], haken: {}, erstellt: stempel() })]);
  const bisher = alt.plan[alt.plan.length - 1];
  const plan = String(bisher.tage) === String(tage) ? alt.plan : [...alt.plan.filter((p) => p.ab < heute()), { ab: heute(), tage }];
  return speichere([aendern(`gewohnheiten/${id}`, { titel, plan })]);
}
export const loescheGewohnheit = (id) => speichere([{ art: "loesche", pfad: `gewohnheiten/${id}` }]) && schliesse();

// ---------- Nächste Schritte und Meilensteine ----------

export const neuerSchritt = (zielId, titel) => speichere([setzen(`aufgaben/${speicher.neueId()}`, neueAufgabe({ zielId, titel }))]);

// quartale: { "1": { meilensteine: [{ text, erledigt }], rueck, wege: [text], weg } }
export const setzeMeilensteine = (ziel, nr, meilensteine) => speichere([aendern(`ziele/${ziel.id}`, { quartale: { ...ziel.quartale, [nr]: { ...ziel.quartale?.[nr], meilensteine } } })]);
export const lasseRuhen = (id, ruht) => speichere([aendern(`ziele/${id}`, { ruht })]);

// ---------- Ein geführter Ablauf merkt sich jede Antwort ----------

export function merke(id, art, antworten, schritt = 0) {
  return speichere([zustand.rueckblicke[id] ? aendern(`rueckblicke/${id}`, { antworten, schritt })
    : setzen(`rueckblicke/${id}`, { art, antworten, schritt, teile: {}, am: null, uebersprungen: false, erstellt: stempel() })]);
}
const abschluss = (id, art, antworten, mehr = {}) => (zustand.rueckblicke[id]
  ? aendern(`rueckblicke/${id}`, { antworten, schritt: 0, am: stempel(), ...mehr })
  : setzen(`rueckblicke/${id}`, { art, antworten, schritt: 0, teile: {}, am: stempel(), uebersprungen: false, erstellt: stempel(), ...mehr }));
export const ueberspringe = (id, art) => speichere([abschluss(id, art, zustand.rueckblicke[id]?.antworten ?? {}, { uebersprungen: true })]);

// ---------- Wochenrückblick ----------

export const artDerWoche = (a) => (a.artWoche && a.artWoche !== "normal" ? a.artWoche : null);
// Offen geblieben ist nur, was schon vorbei ist. Was heute noch kommt oder an einem späteren Tag steht, bleibt, wo es ist.
export const offeneDerWoche = (woche) => Object.values(zustand.aufgaben)
  .filter((a) => a.status === "offen" && a.datum && a.woche === woche && (a.datum < heute() || (a.datum === heute() && (a.von ?? 0) + a.dauerMin <= jetztMin())))
  .sort((x, y) => (x.datum + x.id < y.datum + y.id ? -1 : 1));

const staende = (a) => aktiveZiele(zustand.ziele).filter((z) => z.zaehlweise !== "aufgaben")
  .map((z) => [z, zahlAusText(a.staende?.[z.id] ?? "")]).filter(([z, wert]) => wert != null && wert !== z.aktuell)
  .map(([z, aktuell]) => ({ id: z.id, felder: { aktuell } }));

export function schliesseWocheAb(woche, a) {
  const neu = nachbarWoche(woche, 1);
  const [ferien, klausur] = [artDerWoche(a) === "ferien", artDerWoche(a) === "klausur"];
  const offene = offeneDerWoche(woche);
  const mit = offene.filter((x) => a.offen?.[x.id] !== "weg");
  // Je Ziel mehrere To-dos für die neue Woche. Eine Zeit bekommen sie erst am Vorabend.
  const todos = [...aktiveZiele(zustand.ziele).flatMap((z) => (a.plan?.[z.id]?.todos ?? []).map((t) => (t ?? "").trim()).filter(Boolean)
    .map((titel) => ({ id: speicher.neueId(), felder: { titel, zielId: z.id } }))),
  // Seit 30.12.2026 eine einzige Liste, ohne Ziel.
  ...(a.todos ?? []).map((t) => (t ?? "").trim()).filter(Boolean).map((titel) => ({ id: speicher.neueId(), felder: { titel } }))];
  const tage = tageDerWoche(neu).filter((d) => d >= heute());
  const ok = speichere([
    ...staende(a).map(({ id, felder }) => aendern(`ziele/${id}`, felder)),
    ...hinaus(mit, () => neu),
    // Was mitkommt, wartet in der neuen Woche ohne Zeit.
    ...offene.map((x) => aendern(`aufgaben/${x.id}`, mit.includes(x) ? { datum: null, von: null, woche: neu } : { status: "gestrichen" })),
    ...todos.map((t) => setzen(`aufgaben/${t.id}`, neueAufgabe({ ...t.felder, woche: neu }))),
    // Nur wenn der Rückblick danach gefragt hat. Sonst bleibt die Woche, wie sie im Kalender markiert ist.
    ...(a.artWoche ? [inWoche(neu, { ferien, klausur })] : []),
    abschluss(woche, "woche", a),
  ], { aktiv: true });
  if (!ok) return ok;
  // Am Sonntag geht es gleich weiter mit dem Plan für morgen.
  if (wochentag(heute()) === 7 && !zustand.tage[heute()]?.abend) zeige({ art: "abend" });
  else { zeigeAnsicht("kalender"); setzeUi({ ...ZU, gezeigterTag: tage[0] === heute() ? null : tage[0] }); }
  return ok;
}

// ---------- Quartalsrückblick ----------

export function schliesseQuartalAb(q, a) {
  const naechstes = QUARTALE[q.nr];
  const ok = speichere([
    ...Object.entries(zieleAusQuartal(naechstes, a)).map(([id, felder]) => aendern(`ziele/${id}`, felder)),
    abschluss(q.id, "quartal", a),
  ], { aktiv: true });
  if (ok) {
    // Gleich weiter mit dem Plan für das neue Quartal, solange der Rückblick noch frisch ist.
    const offen = naechstes && planStand(aktiveZiele(zustand.ziele), naechstes.nr).offen[0];
    if (offen) zeige({ art: "plan", id: offen.id, nr: naechstes.nr });
    else { schliesse(); zeigeAnsicht("ziele"); }
  }
  return ok;
}
function zieleAusQuartal(naechstes, a) {
  const erg = Object.fromEntries(staende(a).map(({ id, felder }) => [id, felder]));
  for (const z of naechstes ? aktiveZiele(zustand.ziele) : []) {
    const e = a.ziele?.[z.id];
    if (!e) continue;
    if (e.was === "ruht") { erg[z.id] = { ...erg[z.id], ruht: true }; continue; }
    erg[z.id] = { ...erg[z.id], ...quartalsFelder(z, naechstes.nr, e) };
  }
  return erg;
}

// Zahl bis zum Quartalsende und Meilensteine aus einem Formular. Abgehaktes bleibt abgehakt.
function quartalsFelder(z, nr, { etappe, meilensteine }) {
  const wert = zahlAusText(etappe ?? "");
  const bisher = z.quartale?.[nr]?.meilensteine ?? [];
  const texte = (meilensteine ?? []).map((t) => (t ?? "").trim()).filter(Boolean);
  return {
    ...(wert != null && nr < 4 ? { etappen: z.etappen.map((x, i) => (i === nr - 1 ? wert : x)) } : {}),
    ...(meilensteine ? { quartale: { ...z.quartale, [nr]: { ...z.quartale?.[nr], meilensteine: texte.map((text) => ({ text, erledigt: Boolean(bisher.find((m) => m.text === text)?.erledigt) })) } } } : {}),
  };
}

// ---------- Ziel vertiefen ----------

export function merkeTiefe(id, a, nr, fertig = false) {
  const z = zustand.ziele[id];
  const neuesZiel = zahlAusText(a.zielwert ?? "");
  const wert = neuesZiel != null && neuesZiel !== z.start ? neuesZiel : z.ziel;
  const etappen = wert === z.ziel ? z.etappen : etappenVorschlag(z.start, wert);
  const { warum1, warum2, anders, sonst, wer } = a;
  const felder = {
    titel: a.titel?.trim() || z.titel, ziel: wert, warum: (a.satz ?? z.warum ?? "").trim(),
    tiefe: { ...Object.fromEntries(Object.entries({ warum1, warum2, anders, sonst, wer }).map(([k, v]) => [k, (v ?? "").trim()])), fertig: fertig || Boolean(z.tiefe?.fertig) },
    wenn: (a.wenn ?? "").trim(), dann: (a.dann ?? "").trim(), klein: (a.klein ?? "").trim(),
    etappen, ...quartalsFelder({ ...z, etappen }, nr, wert === z.ziel ? a : { ...a, etappe: null }),
  };
  return speichere([aendern(`ziele/${id}`, felder)], { aktiv: true });
}

// ---------- Quartalsziele ----------

// a: { etappe, meilensteine: [text] }. Die Zahl bis zum Quartalsende und höchstens drei Ziele. Abgehaktes bleibt abgehakt.
export function merkePlan(id, nr, a) {
  const felder = quartalsFelder(zustand.ziele[id], nr, a);
  return Object.keys(felder).length ? speichere([aendern(`ziele/${id}`, felder)], { aktiv: true }) : true;
}

// ---------- Jahresplanung ----------

const JAHR = "2027";
export function schliesseTeilAb(teil, a, alleTeile) {
  const teile = { ...zustand.rueckblicke[JAHR]?.teile, [teil]: true };
  const schritte = [];
  const antworten = { ...a };
  if (teil === "alltag") {
    if (a["alltag_zeiten"]) schritte.push(aendern("profil", { zeiten: a["alltag_zeiten"] }));
    const titel = (a["alltag_gewohnheiten"] ?? []).map((t) => (t ?? "").trim()).filter(Boolean);
    const da = Object.values(zustand.gewohnheiten).map((g) => g.titel);
    titel.filter((t) => !da.includes(t)).slice(0, 3 - da.length)
      .forEach((t) => schritte.push(setzen(`gewohnheiten/${speicher.neueId()}`, { titel: t, plan: [{ ab: heute(), tage: [1, 2, 3, 4, 5, 6, 7] }], haken: {}, erstellt: stempel() })));
  }
  if (teil === "anfang") {
    // Einmal übernommen, stehen die Schritte beim Ziel. Beim nächsten Öffnen sind die Felder wieder leer.
    for (const [zielId, text] of Object.entries(a["anfang_schritte"] ?? {})) {
      if (text?.trim() && zustand.ziele[zielId]) schritte.push(setzen(`aufgaben/${speicher.neueId()}`, neueAufgabe({ zielId, titel: text.trim() })));
    }
    antworten["anfang_schritte"] = {};
  }
  const alle = alleTeile.every((t) => teile[t]);
  const da = zustand.rueckblicke[JAHR];
  const felder = { antworten, teile, am: alle ? da?.am ?? stempel() : null };
  schritte.push(da ? aendern(`rueckblicke/${JAHR}`, felder) : setzen(`rueckblicke/${JAHR}`, { art: "jahr", schritt: 0, uebersprungen: false, erstellt: stempel(), ...felder }));
  const ok = speichere(schritte, { aktiv: true });
  if (ok) zeige({ art: "jahresplan" });
  return ok;
}

// ---------- Tag abschließen ----------

// a: { offen: { id: "morgen" | "erledigt" | "weg" }, morgen: [id], wahl: id | "neu", text, zielId, handgriff }
// morgen: To-dos der Woche, die morgen drankommen. wahl: womit er anfängt.
export function schliesseTagAb(offene, a) {
  const h = heute();
  const morgen = plusTage(h, 1);
  const was = (x) => a.offen?.[x.id] ?? "morgen";
  const mit = offene.filter((x) => was(x) === "morgen");
  const fertig = offene.filter((x) => was(x) === "erledigt").map((x) => [x, alsErledigt(x)]);
  const wahl = a.wahl && a.wahl !== "neu" ? zustand.aufgaben[a.wahl] : null;
  const neu = a.text?.trim() ? { id: speicher.neueId(), titel: a.text.trim(), zielId: a.zielId ?? null } : null;
  const dazu = [...new Set(a.morgen ?? [])].map((id) => zustand.aufgaben[id]).filter((x) => x && x.status === "offen" && x.datum !== morgen && !offene.includes(x) && x !== wahl);
  // Womit er anfängt, bekommt den ersten Platz, dann das Übrige.
  const braucht = [...(wahl && wahl.datum !== morgen && !mit.includes(wahl) ? [{ id: wahl.id, dauer: wahl.dauerMin }] : []), ...(neu ? [{ id: neu.id, dauer: 50 }] : []),
    ...mit.map((x) => ({ id: x.id, dauer: x.dauerMin })), ...dazu.map((x) => ({ id: x.id, dauer: x.dauerMin }))];
  const plaetze = Object.fromEntries(gibPlaetze(braucht, { ...lage(), tage: [morgen], ueberziehen: true }).map(({ id, datum, von }) => [id, { datum, von }]));
  const zuerst = wahl?.id ?? neu?.id ?? null;
  const handgriff = a.handgriff?.trim() ?? "";
  const geaendert = [...new Set([...offene, ...(wahl ? [wahl] : []), ...dazu])].map((x) => {
    const felder = {
      ...(plaetze[x.id] ? { ...plaetze[x.id], woche: wochenKey(morgen) } : {}),
      ...(offene.includes(x) && was(x) === "weg" ? { status: "gestrichen" } : {}),
      ...(fertig.find(([y]) => y === x)?.[1].felder ?? {}),
      ...(x === wahl && handgriff ? { handgriff } : {}),
    };
    return Object.keys(felder).length ? aendern(`aufgaben/${x.id}`, felder) : null;
  }).filter(Boolean);
  const ok = speichere([
    ...hinaus([...mit, ...dazu], () => wochenKey(morgen)),
    ...geaendert,
    ...(neu ? [setzen(`aufgaben/${neu.id}`, neueAufgabe({ ...neu, ...plaetze[neu.id], woche: wochenKey(morgen), handgriff: zuerst === neu.id ? handgriff : "" }))] : []),
    inTag(h, { abend: stempel(), sitzungen: [...(zustand.tage[h]?.sitzungen ?? []), ...fertig.flatMap(([, e]) => e.sitzungen)] }),
    ...(zuerst ? [inTag(morgen, { zuerst })] : []),
  ], { aktiv: true });
  if (ok) schliesse();
  return ok;
}

// ---------- Neustart nach einer Pause ----------

export function starteNeu({ id = null, titel = "", zielId = null, dauer = 50 }) {
  const h = heute();
  const woche = wochenKey(h);
  const neu = id ? null : speicher.neueId();
  const liegen = Object.values(zustand.aufgaben).filter((a) => a.status === "offen" && a.datum && a.datum <= h && a.id !== id);
  const wahl = id ? zustand.aufgaben[id] : null;
  const daten = { ...zustand, aufgaben: Object.fromEntries(Object.entries(zustand.aufgaben).filter(([x]) => !liegen.some((a) => a.id === x))) };
  const [platz] = gibPlaetze([{ id: id ?? neu, dauer: wahl?.dauerMin ?? dauer }], { ...lage(daten), tage: [h], ueberziehen: true });
  // Ist der Arbeitstag schon vorbei, steht sie trotzdem jetzt da.
  const wann = platz.datum ? { datum: platz.datum, von: platz.von } : { datum: h, von: Math.min(1435 - (wahl?.dauerMin ?? dauer), Math.ceil(jetztMin() / 15) * 15) };
  return speichere([
    ...hinaus([...liegen, ...(wahl ? [wahl] : [])], () => woche),
    ...liegen.map((a) => aendern(`aufgaben/${a.id}`, { datum: null, von: null, woche })),
    wahl ? aendern(`aufgaben/${id}`, { ...wann, woche }) : setzen(`aufgaben/${neu}`, neueAufgabe({ titel: titel.trim(), zielId, dauerMin: dauer, ...wann, woche })),
  ], { aktiv: true });
}
// ---------- Der leichteste Tag ----------

// Für Tage ohne Antrieb: Was heute noch offen im Kalender steht, verliert seine Zeit und wartet in der Woche.
// Dafür steht je Ziel die kleine Version da, so kurz, wie er es in den Einstellungen festgelegt hat.
export function macheLeicht() {
  const h = heute();
  const min = zustand.profil.leicht?.min ?? 10;
  const kleine = aktiveZiele(zustand.ziele).filter((z) => z.klein).map((z) => ({ id: speicher.neueId(), felder: { titel: z.klein, zielId: z.id, dauerMin: min, leicht: true } }));
  if (!kleine.length || zustand.tage[h]?.leicht) return false;
  const offene = aufgabenDesTages(h, zustand.aufgaben).filter((a) => a.status === "offen");
  const daten = { ...zustand, aufgaben: Object.fromEntries(Object.entries(zustand.aufgaben).filter(([id]) => !offene.some((a) => a.id === id))) };
  const plaetze = gibPlaetze(kleine.map((k) => ({ id: k.id, dauer: min })), { ...lage(daten), tage: [h], ueberziehen: true });
  const zuerstVorher = zustand.tage[h]?.zuerst ?? null;
  // Ist der Arbeitstag schon vorbei, stehen sie trotzdem ab jetzt da.
  const schritt = Math.ceil(min / 15) * 15;
  const wann = (i) => (plaetze[i].datum ? { datum: h, von: plaetze[i].von } : { datum: h, von: Math.min(1435 - min, Math.ceil(jetztMin() / 15) * 15 + i * schritt) });
  const ok = speichere([
    ...offene.map((a) => aendern(`aufgaben/${a.id}`, { datum: null, von: null })),
    ...kleine.map((k, i) => setzen(`aufgaben/${k.id}`, neueAufgabe({ ...k.felder, ...wann(i), woche: wochenKey(h) }))),
    inTag(h, { leicht: true, zuerst: kleine[0].id }),
  ], { aktiv: true });
  if (ok) {
    setzeUi({ keinBock: null });
    // Zurück: Das Geplante bekommt seine Zeit wieder, die kleinen Aufgaben verschwinden.
    zeigeZurueck({ text: "Leichtester Tag. Das Geplante wartet ohne Zeit.", schritte: [
      ...offene.map((x) => aendern(`aufgaben/${x.id}`, { datum: x.datum, von: x.von })),
      ...kleine.map((k) => loeschen(`aufgaben/${k.id}`)),
      aendern(`tage/${h}`, { leicht: false, zuerst: zuerstVorher }),
    ] });
  }
  return ok;
}

export const weiterOhneNeustart = () => speichere([aendern("profil", { letzteAktivitaet: heute() })]);

// Die Zahlen einer geladenen Woche, auch wenn ihre Bilanz noch nie gespeichert wurde.
export const zahlenDerWoche = (woche, daten) => (daten.fenster.includes(woche)
  ? bilanz(woche, Object.values(daten.aufgaben), Object.values(daten.tage), daten.profil, daten.wochen[woche]) : daten.wochen[woche]?.bilanz);

// Öffnet eine Aufgabe am nächsten freien Platz: den vorgemerkten Schritt oder eine neue für das Ziel.
export function plane({ schritt = null, zielId = null }) {
  const platz = naechsterPlatz({ dauer: schritt?.dauerMin ?? 50, ab: heute(), heute: heute(), jetztMin: jetztMin(), daten: zustand });
  if (!schritt) return oeffneNeu({ zielId, ...platz });
  oeffne({ art: "aufgabe", id: schritt.id });
  if (platz) aendereEntwurf(platz);
  return undefined;
}
