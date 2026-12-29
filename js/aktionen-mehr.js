// Aktionen für Gewohnheiten, Rückblicke, Jahresplanung, Abend und Neustart.
// Auch hier gilt: eine Handlung, ein Stapel, und ein Dokument kommt darin nur einmal neu vor.
import { ZU, setzeUi, speicher, zeigeAnsicht, zustand } from "./store.js";
import { aendereEntwurf, aendern, alsErledigt, heute, hinaus, inTag, inWoche, jetztMin, oeffne, oeffneNeu, setzen, speichere, stempel } from "./aktionen.js";
import { nachbarWoche, plusTage, tageDerWoche, wochenKey } from "./logik/datum.js";
import { gibPlaetze, naechsterPlatz } from "./logik/kalender.js";
import { bilanz } from "./logik/rechnen.js";
import { aktiveZiele, etappenVorschlag } from "./logik/lage.js";
import { QUARTALE, planStand } from "./logik/rueckblick.js";
import { zahlAusText } from "./logik/zahl.js";

export const zeige = (ablauf) => setzeUi({ ...ZU, entwurf: null, ablauf });
export const schliesse = () => setzeUi(ZU);

const neueAufgabe = (felder) => ({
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
export const offeneDerWoche = (woche) => Object.values(zustand.aufgaben)
  .filter((a) => a.status === "offen" && a.datum && a.woche === woche).sort((x, y) => (x.datum + x.id < y.datum + y.id ? -1 : 1));

const staende = (a) => aktiveZiele(zustand.ziele).filter((z) => z.zaehlweise !== "aufgaben")
  .map((z) => [z, zahlAusText(a.staende?.[z.id] ?? "")]).filter(([z, wert]) => wert != null && wert !== z.aktuell)
  .map(([z, aktuell]) => ({ id: z.id, felder: { aktuell } }));

export function schliesseWocheAb(woche, a) {
  const neu = nachbarWoche(woche, 1);
  const [ferien, klausur] = [artDerWoche(a) === "ferien", artDerWoche(a) === "klausur"];
  const offene = offeneDerWoche(woche);
  const mit = offene.filter((x) => a.offen?.[x.id] !== "weg");
  const ziele = aktiveZiele(zustand.ziele);
  const alt = zustand.wochen[neu]?.ziele ?? [];
  const wochenziele = [...alt.filter((w) => !ziele.some((z) => z.id === w.zielId)), ...ziele.flatMap((z) => {
    const text = a.plan?.[z.id]?.text?.trim();
    const war = alt.find((w) => w.zielId === z.id);
    return text ? [{ id: war?.id ?? speicher.neueId(), text, zielId: z.id, erledigt: false }] : war ? [war] : [];
  })];

  // Reihum verteilen, damit nicht ein Ziel den Montag füllt. Jeder Block sucht zuerst ab seinem Wunschtag.
  const tage = tageDerWoche(neu).filter((d) => d >= heute());
  const bloecke = ziele.flatMap((z) => {
    const { text, bloecke: n = 0 } = a.plan?.[z.id] ?? {};
    return text?.trim() ? Array.from({ length: n }, (_, i) => ({ id: speicher.neueId(), i, wunsch: tage[Math.floor((i * tage.length) / n)], felder: { titel: text.trim(), zielId: z.id } })) : [];
  }).sort((x, y) => x.i - y.i);
  const daten = { ...zustand, wochen: { ...zustand.wochen, [neu]: { ...zustand.wochen[neu], ferien, klausur } },
    aufgaben: Object.fromEntries(Object.entries(zustand.aufgaben).filter(([id]) => !offene.some((x) => x.id === id))) };
  const plaetze = Object.fromEntries(gibPlaetze([
    ...mit.map((x) => ({ id: x.id, dauer: x.dauerMin })), ...bloecke.map((b) => ({ id: b.id, dauer: 50, wunsch: b.wunsch })),
  ], { ...lage(daten), tage }).map(({ id, datum, von }) => [id, { datum, von }]));

  const ok = speichere([
    ...staende(a).map(({ id, felder }) => aendern(`ziele/${id}`, felder)),
    ...hinaus(mit, () => neu),
    ...offene.map((x) => aendern(`aufgaben/${x.id}`, mit.includes(x) ? { ...plaetze[x.id], woche: neu } : { status: "gestrichen" })),
    ...bloecke.map((b) => setzen(`aufgaben/${b.id}`, neueAufgabe({ ...b.felder, ...plaetze[b.id], woche: neu }))),
    inWoche(neu, { ferien, klausur, ziele: wochenziele }),
    abschluss(woche, "woche", a),
  ], { aktiv: true });
  if (ok) { zeigeAnsicht("kalender"); setzeUi({ ...ZU, gezeigterTag: tage[0] === heute() ? null : tage[0] }); }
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

// ---------- Quartalsplan ----------

// Eine neue Jahreszahl verteilt die Etappen neu. unterwegs: Der Weg gilt erst nach dem letzten Schritt als gewählt.
export function merkePlan(id, nr, a, unterwegs = false) {
  const z = zustand.ziele[id];
  const jahr = zahlAusText(a.zielwert ?? "");
  const wert = jahr != null && jahr !== z.start ? jahr : z.ziel;
  const mitJahr = wert === z.ziel ? z : { ...z, ziel: wert, etappen: etappenVorschlag(z.start, wert) };
  const felder = { ziel: wert, etappen: mitJahr.etappen, ...quartalsFelder(mitJahr, nr, a) };
  const quartale = felder.quartale ?? { ...z.quartale };
  quartale[nr] = { ...quartale[nr], rueck: (a.rueck ?? "").trim(), wege: (a.wege ?? []).map((w) => (w ?? "").trim()).filter(Boolean), weg: unterwegs ? z.quartale?.[nr]?.weg ?? "" : a.weg.trim() };
  return speichere([aendern(`ziele/${id}`, { ...felder, quartale })], { aktiv: true });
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

// a: { offen: { id: "morgen" | "erledigt" | "weg" }, wahl: id | "neu", text, zielId, handgriff }
export function schliesseTagAb(offene, a) {
  const h = heute();
  const morgen = plusTage(h, 1);
  const was = (x) => a.offen?.[x.id] ?? "morgen";
  const mit = offene.filter((x) => was(x) === "morgen");
  const fertig = offene.filter((x) => was(x) === "erledigt").map((x) => [x, alsErledigt(x)]);
  const wahl = a.wahl && a.wahl !== "neu" ? zustand.aufgaben[a.wahl] : null;
  const neu = !wahl && a.text?.trim() ? { id: speicher.neueId(), titel: a.text.trim(), zielId: a.zielId ?? null } : null;
  const braucht = [...(neu ? [{ id: neu.id, dauer: 50 }] : []), ...(wahl && wahl.datum !== morgen && !mit.includes(wahl) ? [{ id: wahl.id, dauer: wahl.dauerMin }] : []), ...mit.map((x) => ({ id: x.id, dauer: x.dauerMin }))];
  const plaetze = Object.fromEntries(gibPlaetze(braucht, { ...lage(), tage: [morgen], ueberziehen: true }).map(({ id, datum, von }) => [id, { datum, von }]));
  const zuerst = neu?.id ?? wahl?.id ?? null;
  const handgriff = a.handgriff?.trim() ?? "";
  const geaendert = [...new Set([...offene, ...(wahl ? [wahl] : [])])].map((x) => {
    const felder = {
      ...(plaetze[x.id] ? { ...plaetze[x.id], woche: wochenKey(morgen) } : {}),
      ...(offene.includes(x) && was(x) === "weg" ? { status: "gestrichen" } : {}),
      ...(fertig.find(([y]) => y === x)?.[1].felder ?? {}),
      ...(x === wahl && handgriff ? { handgriff } : {}),
    };
    return Object.keys(felder).length ? aendern(`aufgaben/${x.id}`, felder) : null;
  }).filter(Boolean);
  const ok = speichere([
    ...hinaus(mit, () => wochenKey(morgen)),
    ...geaendert,
    ...(neu ? [setzen(`aufgaben/${neu.id}`, neueAufgabe({ ...neu, ...plaetze[neu.id], woche: wochenKey(morgen), handgriff }))] : []),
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
