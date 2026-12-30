// Alles, was der Nutzer ändern kann. Jede Aktion wird zu einer Liste von Schritten,
// die zusammen gespeichert werden: ganz oder gar nicht.
import { jetzt } from "./uhr.js";
import { ZU, schreibe, setze, setzeUi, speicher, zustand } from "./store.js";
import { datumKey, formatUhr, wochenKey } from "./logik/datum.js";
import { bilanz, restAufgabe } from "./logik/rechnen.js";
import { naechsterPlatz, ordneNeu } from "./logik/kalender.js";

export const jetztMin = () => jetzt().getHours() * 60 + jetzt().getMinutes();
export const heute = () => datumKey(jetzt());
export const stempel = (d = jetzt()) => `${datumKey(d)}T${formatUhr(d.getHours() * 60 + d.getMinutes())}:${String(d.getSeconds()).padStart(2, "0")}`;
export const setzen = (pfad, daten) => ({ art: "setze", pfad, daten });
export const aendern = (pfad, daten) => ({ art: "aendere", pfad, daten });
export const loeschen = (pfad) => ({ art: "loesche", pfad });

const neueWoche = (woche) => ({
  woche, ferien: false, hinausgeschoben: 0, zeit: {}, ziele: [],
  rueckblick: { am: null, uebersprungen: false, bremse: null },
});
const neuerTag = (datum) => ({
  datum, woche: wochenKey(datum), handyMin: null, sitzungen: [], keinBock: { gedrueckt: 0, gestartet: 0 },
});

const SAMMLUNGEN = ["ziele", "wochen", "aufgaben", "tage", "termine", "gewohnheiten", "rueckblicke"];

// Der Zustand, wie er nach den Schritten aussieht.
function wendeAn(stand, schritte) {
  const neu = { ...stand };
  for (const { art, pfad, daten } of schritte) {
    const [name, id] = pfad.split("/");
    if (!id) { neu[name] = art === "setze" ? daten : { ...neu[name], ...daten }; continue; }
    if (!SAMMLUNGEN.includes(name)) continue;
    neu[name] = { ...neu[name] };
    if (art === "loesche") delete neu[name][id];
    else neu[name][id] = { ...(art === "setze" ? {} : neu[name][id]), ...daten, id };
  }
  return neu;
}

// Ändert ein Wochen- oder Tages-Dokument oder legt es an.
export const inWoche = (woche, felder) => (zustand.wochen[woche]
  ? aendern(`wochen/${woche}`, felder) : setzen(`wochen/${woche}`, { ...neueWoche(woche), ...felder }));
export const inTag = (datum, felder) => (zustand.tage[datum]
  ? aendern(`tage/${datum}`, felder) : setzen(`tage/${datum}`, { ...neuerTag(datum), ...felder }));

// Speichert die Schritte und rechnet die Bilanz jeder betroffenen Woche neu.
export function speichere(schritte, { aktiv = false } = {}) {
  if (!schritte.length) return true;
  if (!zustand.bereit || zustand.gesperrt) { schreibe(async () => {}); return false; }
  const wochen = new Set();
  for (const { pfad, daten } of schritte) {
    const [name, id] = pfad.split("/");
    const alt = zustand.aufgaben[id];
    // Ohne Tag zählt eine Aufgabe in keiner Bilanz, ihre alte Woche muss dafür nicht geladen sein.
    if (name === "aufgaben") [(alt?.datum || zustand.fenster.includes(alt?.woche)) && alt.woche, daten?.woche].forEach((w) => w && wochen.add(w));
    if (name === "tage") wochen.add(wochenKey(id));
    if (name === "wochen" && zustand.fenster.includes(id)) wochen.add(id);   // sonst rechnet die Woche nach, wenn sie dran ist
  }
  // In eine Woche, die noch lädt, wird nicht geschrieben: Ihre Bilanz wäre falsch.
  if ([...wochen].some((w) => !zustand.fenster.includes(w))) { setze({ laedtNoch: true }); setTimeout(() => setze({ laedtNoch: false }), 3000); return false; }

  const alle = [...schritte];
  if (aktiv && zustand.profil.letzteAktivitaet !== heute()) alle.push(aendern("profil", { letzteAktivitaet: heute() }));
  // Sagt dem Abgleich mit Google Kalender, dass es etwas Neues gibt.
  if (alle.some(({ pfad, daten }) => /^(aufgaben|termine)\//.test(pfad) || (pfad.startsWith("wochen/") && daten && "ferien" in daten))) {
    alle.push(setzen("abgleich", { geaendert: Date.now() }));
  }
  let neu = wendeAn(zustand, alle);
  for (const w of wochen) {
    const b = bilanz(w, Object.values(neu.aufgaben), Object.values(neu.tage), neu.profil, neu.wochen[w]);
    if (JSON.stringify(b) === JSON.stringify(neu.wochen[w]?.bilanz)) continue;
    const schritt = neu.wochen[w] ? aendern(`wochen/${w}`, { bilanz: b }) : setzen(`wochen/${w}`, { ...neueWoche(w), bilanz: b });
    alle.push(schritt);
    neu = wendeAn(neu, [schritt]);
  }
  setze(neu);                                   // sofort zeigen; das Abo bestätigt es gleich
  schreibe((s) => s.stapel(alle));
  return true;
}

// Eine offene Aufgabe verlässt ihre Woche: Dort zählt sie weiter als geplant.
export function hinaus(aufgaben, zielWoche) {
  const zahl = {};
  for (const [a, w] of aufgaben.map((a) => [a, zielWoche(a)])) if (a.datum && a.woche !== w) zahl[a.woche] = (zahl[a.woche] ?? 0) + 1;
  return Object.entries(zahl).filter(([w]) => zustand.fenster.includes(w))
    .map(([w, n]) => inWoche(w, { hinausgeschoben: (zustand.wochen[w]?.hinausgeschoben ?? 0) + n }));
}

// ---------- Blöcke eintragen und ändern ----------

// Der Entwurf lebt nur in der Bedienung, bis er geschlossen wird.
export const oeffneNeu = (felder = {}) => {
  const h = heute();
  const datum = felder.datum ?? h;
  const dauer = felder.dauer ?? 50;
  const platz = felder.von != null ? felder : naechsterPlatz({ dauer, ab: datum, heute: h, jetztMin: jetztMin(), daten: zustand, tage: 1 });
  setzeUi({ entwurf: {
    id: "neu", quelleId: null, neu: true, art: "aufgabe", titel: "", handgriff: "", zielId: null, wichtig: false,
    wochentage: null, schulzeit: false, datum, von: platz?.von ?? Math.min(1380, Math.ceil(jetztMin() / 15) * 15), dauer, ...felder,
  } });
};

export function oeffne(block) {
  if (block.fremd) setzeUi({ entwurf: { ...block, neu: false } });
  else if (block.art === "termin") {
    const t = zustand.termine[block.quelleId];
    setzeUi({ entwurf: { ...block, neu: false, wochentage: t.wochentage ?? null, schulzeit: Boolean(t.schulzeit) } });
  } else {
    const a = zustand.aufgaben[block.quelleId ?? block.id];
    setzeUi({ entwurf: {
      id: a.id, quelleId: a.id, neu: false, art: "aufgabe", titel: a.titel, handgriff: a.handgriff ?? "", zielId: a.zielId ?? null,
      wichtig: Boolean(a.wichtig), datum: a.datum, von: a.von ?? null, dauer: a.dauerMin, fertig: a.status === "erledigt",
    } });
  }
}

export const aendereEntwurf = (felder) => setzeUi({ entwurf: { ...zustand.ui.entwurf, ...felder } });
export const verwirfEntwurf = () => setzeUi({ entwurf: null });

export function schliesseEntwurf() {
  const e = zustand.ui.entwurf;
  setzeUi({ entwurf: null });
  if (e && !e.fremd && e.titel.trim()) sichere({ ...e, titel: e.titel.trim() });
}

function terminFelder(e) {
  const jede = e.wochentage?.length > 0;
  return { titel: e.titel, datum: jede ? null : e.datum, wochentage: jede ? e.wochentage : null, von: e.von, dauerMin: e.dauer, schulzeit: jede && e.schulzeit };
}

function sichere(e) {
  if (e.art === "termin") {
    const felder = terminFelder(e);
    if (e.neu) return speichere([setzen(`termine/${speicher.neueId()}`, { ...felder, ab: null, bis: null, ausser: [], ganztags: false, quelle: "planner", erstellt: stempel() })]);
    const alt = zustand.termine[e.quelleId];
    if (!alt || Object.keys(felder).every((k) => JSON.stringify(felder[k]) === JSON.stringify(alt[k] ?? null) || felder[k] === alt[k])) return true;
    return speichere([aendern(`termine/${e.quelleId}`, felder)]);
  }
  const felder = {
    titel: e.titel, handgriff: e.handgriff.trim(), zielId: e.zielId, wichtig: e.wichtig,
    datum: e.von == null ? null : e.datum, von: e.datum == null ? null : e.von, dauerMin: e.dauer,
  };
  if (e.neu) {
    return speichere([setzen(`aufgaben/${speicher.neueId()}`, {
      ...felder, woche: wochenKey(e.datum ?? heute()), reihenfolge: 1000, fokusMin: 0, bis: null, wochenzielId: null,
      status: "offen", erledigtAm: null, gekuerzt: false, erstellt: stempel(),
    })]);
  }
  return aendereAufgabe(e.quelleId, felder);
}

function aendereAufgabe(id, felder) {
  const a = zustand.aufgaben[id];
  if (!a) return false;
  const neu = Object.fromEntries(Object.entries(felder).filter(([k, v]) => (a[k] ?? null) !== v && !(k === "handgriff" && !a[k] && !v)));
  if (!Object.keys(neu).length) return true;
  const woche = wochenKey(felder.datum ?? a.datum ?? heute());
  if (woche !== a.woche && felder.datum !== undefined) neu.woche = woche;
  return speichere([aendern(`aufgaben/${id}`, neu)]);
}

// Mit der Maus gezogen: neuer Tag, neue Zeit oder neue Länge.
export function verschiebe(block, { datum, von, dauer }) {
  if (block.art === "aufgabe") return aendereAufgabe(block.quelleId, { datum, von, dauerMin: dauer });
  const t = zustand.termine[block.quelleId];
  if (!t || block.fremd) return false;
  return speichere([aendern(`termine/${block.quelleId}`, { von, dauerMin: dauer, ...(t.datum ? { datum } : {}) })]);
}

const ohneId = ({ id: _, ...daten }) => daten;

export function loescheEntwurf(nurHeute = false) {
  const e = zustand.ui.entwurf;
  setzeUi({ entwurf: null });
  if (!e || e.neu || e.fremd) return;
  // Was gelöscht wird, lässt sich kurz zurückholen.
  const pfad = `${e.art === "aufgabe" ? "aufgaben" : "termine"}/${e.quelleId}`;
  const alt = (e.art === "aufgabe" ? zustand.aufgaben : zustand.termine)[e.quelleId];
  if (!alt) return;
  if (e.art !== "aufgabe" && nurHeute) {
    if (speichere([aendern(pfad, { ausser: [...(alt.ausser ?? []), e.datum] })])) zeigeZurueck({ text: "Fällt an diesem Tag aus.", schritte: [aendern(pfad, { ausser: alt.ausser ?? [] })] });
  } else if (speichere([loeschen(pfad)])) zeigeZurueck({ text: `„${alt.titel}“ gelöscht.`, schritte: [setzen(pfad, ohneId(alt))] });
}

// ---------- Erledigen ----------


// Erledigt ohne Timer: Das zählt als erledigt, nicht als Fokuszeit. Fokus ist nur, was der Timer gemessen hat.
// (Bis 30.12.2026 schrieb Abhaken die geplante Dauer als Sitzung „ohneTimer" gut. Solche alten Sitzungen bleiben stehen.)
export const alsErledigt = () => ({ felder: { status: "erledigt", erledigtAm: stempel() }, sitzungen: [] });

export function hake(id) {
  const a = zustand.aufgaben[id];
  const h = heute();
  if (a.status === "erledigt") {
    // Nur was ohne Timer gezählt wurde, fällt wieder weg.
    const schritte = [];
    let rest = 0;
    for (const t of Object.values(zustand.tage)) {
      const bleibt = t.sitzungen.filter((s) => !(s.aufgabeId === id && s.ohneTimer));
      rest += bleibt.filter((s) => s.aufgabeId === id).reduce((n, s) => n + s.min * s.faktor, 0);
      if (bleibt.length !== t.sitzungen.length) schritte.push(aendern(`tage/${t.datum}`, { sitzungen: bleibt }));
    }
    speichere([...schritte, aendern(`aufgaben/${id}`, { status: "offen", erledigtAm: null, fokusMin: Math.round(rest) })]);
    return;
  }
  const { felder, sitzungen } = alsErledigt(a);
  const schritte = sitzungen.length ? [inTag(h, { sitzungen: [...(zustand.tage[h]?.sitzungen ?? []), ...sitzungen] })] : [];
  // Ein To-do ohne Zeit bleibt ohne Zeit. Es zählt für die Woche, in der es erledigt wurde.
  if (a.datum == null && a.woche !== wochenKey(h)) felder.woche = wochenKey(h);
  speichere([...schritte, aendern(`aufgaben/${id}`, felder)], { aktiv: true });
}

// ---------- Neu anordnen ----------

export function ordne() {
  const plan = ordneNeu({ heute: heute(), jetztMin: jetztMin(), daten: zustand, laeuft: zustand.timer?.laeuft ? zustand.timer.aufgabeId : null });
  if (!plan.length) return;
  const laufend = wochenKey(heute());
  const wo = (p) => (p.datum ? wochenKey(p.datum) : laufend);
  const alte = plan.map((p) => zustand.aufgaben[p.id]);
  const wochenVorher = Object.fromEntries(alte.map((a) => [a.woche, zustand.wochen[a.woche]?.hinausgeschoben ?? 0]));
  const ok = speichere([
    ...plan.map((p) => aendern(`aufgaben/${p.id}`, { datum: p.datum, von: p.von, woche: wo(p) })),
    ...hinaus(alte, (a) => wo(plan.find((p) => p.id === a.id))),
  ]);
  if (!ok) return;
  const bleibt = plan.filter((p) => !p.datum).length;
  const n = plan.length - bleibt;
  const text = [n && `${n} ${n === 1 ? "Aufgabe" : "Aufgaben"} verschoben.`, bleibt && `${bleibt} ${bleibt === 1 ? "passt" : "passen"} nicht mehr rein.`].filter(Boolean).join(" ");
  const zurueck = { text, schritte: [
    ...alte.map((a) => aendern(`aufgaben/${a.id}`, { datum: a.datum, von: a.von, woche: a.woche })),
    ...Object.entries(wochenVorher).filter(([w]) => zustand.wochen[w]).map(([w, h]) => aendern(`wochen/${w}`, { hinausgeschoben: h })),
  ] };
  zeigeZurueck(zurueck);
}

// „Rückgängig" steht nur kurz da. zurueck: { text, schritte }
export function zeigeZurueck(zurueck) {
  setzeUi({ zurueck });
  setTimeout(() => { if (zustand.ui.zurueck === zurueck) setzeUi({ zurueck: null }); }, 5000);
}

export function macheRueckgaengig() {
  const z = zustand.ui.zurueck;
  setzeUi({ zurueck: null });
  if (z) speichere(z.schritte);
}

// ---------- Timer ----------

const BLOCK_MIN = 50;
let ton = null;

export function planeTon(sekunden) {
  try {
    ton ??= new AudioContext();
    ton.resume();
    sageTonAb();
    const [o, g] = [ton.createOscillator(), ton.createGain()];
    const wann = ton.currentTime + Math.max(0, sekunden);
    o.frequency.value = 660;
    g.gain.setValueAtTime(0.0001, wann);
    g.gain.exponentialRampToValueAtTime(0.25, wann + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, wann + 0.9);
    o.connect(g).connect(ton.destination);
    o.start(wann);
    o.stop(wann + 1);
    ton.geplant = o;
  } catch { /* ohne Ton geht es auch */ }
}
export function sageTonAb() {
  try { ton?.geplant?.stop(); } catch { /* schon vorbei */ }
  if (ton) ton.geplant = null;
}

export const gelaufenMs = (t, zeitMs) => Math.min(t.blockMin * 60000, t.gesammeltMs + (t.pausiertSeit ? 0 : Math.max(0, zeitMs - t.beginn)));

export function starteTimer(id, art = "block") {
  const a = zustand.aufgaben[id];
  const blockMin = { fuenf: 5, klein: 10 }[art] ?? Math.min(BLOCK_MIN, restAufgabe(a));
  const schritte = [setzen("timer", { laeuft: true, aufgabeId: id, art, blockMin, gestartetAm: stempel(), beginn: jetzt().getTime(), pausiertSeit: null, gesammeltMs: 0 })];
  if (art !== "block") {
    const k = zustand.tage[heute()]?.keinBock ?? { gedrueckt: 0, gestartet: 0 };
    schritte.push(inTag(heute(), { keinBock: { ...k, gestartet: k.gestartet + 1 } }));
  }
  if (speichere(schritte)) { planeTon(blockMin * 60); setzeUi({ keinBock: null, entwurf: null }); }
}

export function pausiere() {
  const t = zustand.timer;
  const ms = jetzt().getTime();
  if (t.pausiertSeit) {
    speichere([aendern("timer", { beginn: ms, pausiertSeit: null })]);
    planeTon(t.blockMin * 60 - t.gesammeltMs / 1000);
  } else {
    speichere([aendern("timer", { gesammeltMs: gelaufenMs(t, ms), pausiertSeit: ms })]);
    sageTonAb();
  }
}

export const brichTimerAb = () => { sageTonAb(); speichere([setzen("timer", { laeuft: false })]); };

// danach: "erledigt" | "weiter" (noch ein Block) | "spaeter"
export function schliesseTimer({ faktor, danach }) {
  const t = zustand.timer;
  const a = zustand.aufgaben[t.aufgabeId];
  sageTonAb();
  const min = Math.floor(gelaufenMs(t, jetzt().getTime()) / 60000);
  const tag = t.gestartetAm.slice(0, 10);
  const schritte = [setzen("timer", { laeuft: false })];
  if (min >= 1) {
    schritte.push(inTag(tag, { sitzungen: [...(zustand.tage[tag]?.sitzungen ?? []), { aufgabeId: t.aufgabeId, zielId: a?.zielId ?? null, beginn: t.gestartetAm, min, faktor, ohneTimer: false }] }));
  }
  if (a) {
    const felder = min >= 1 ? { fokusMin: Math.round(a.fokusMin + min * faktor) } : {};
    if (danach === "erledigt") Object.assign(felder, { status: "erledigt", erledigtAm: stempel() });
    // Wie beim Abhaken: Ein To-do ohne Zeit zählt für die Woche, in der es erledigt wurde.
    if (danach === "erledigt" && a.datum == null && a.woche !== wochenKey(heute())) felder.woche = wochenKey(heute());
    if (Object.keys(felder).length) schritte.push(aendern(`aufgaben/${a.id}`, felder));
  }
  if (speichere(schritte, { aktiv: true }) && danach === "weiter" && a) starteTimer(a.id);
}

export function oeffneKeinBock(id) {
  const k = zustand.tage[heute()]?.keinBock ?? { gedrueckt: 0, gestartet: 0 };
  if (speichere([inTag(heute(), { keinBock: { ...k, gedrueckt: k.gedrueckt + 1 } })])) setzeUi({ keinBock: id });
}

// ---------- Tag, Woche, Ziele, Einstellungen ----------

export const setzeHandyzeit = (datum, handyMin) => speichere([inTag(datum, { handyMin })]);
// art: "ferien", "klausur" oder null. Beides zugleich gibt es nicht.
export const setzeWochenart = (woche, art) => speichere([inWoche(woche, { ferien: art === "ferien", klausur: art === "klausur" })]);

// Je Ziel ein Wochenziel. Leerer Text löscht es.
export function setzeWochenziel(woche, zielId, felder) {
  const liste = zustand.wochen[woche]?.ziele ?? [];
  const alt = liste.find((z) => z.zielId === zielId);
  const neu = { id: alt?.id ?? speicher.neueId(), text: "", zielId, erledigt: false, ...alt, ...felder };
  const rest = liste.filter((z) => z.zielId !== zielId);
  if (alt?.text === neu.text && alt?.erledigt === neu.erledigt) return;
  if (alt || neu.text) speichere([inWoche(woche, { ziele: neu.text ? [...rest, neu] : rest })]);
}

export function sichereZiel(id, felder) {
  if (id) return speichere([aendern(`ziele/${id}`, felder)]);
  const gleiche = Object.values(zustand.ziele).filter((z) => z.bereich === felder.bereich).length;
  return speichere([setzen(`ziele/${speicher.neueId()}`, { ...felder, startDatum: heute(), reihenfolge: gleiche, erstellt: stempel() })]);
}

export function loescheZiel(id) {
  speichere([
    loeschen(`ziele/${id}`),
    ...Object.values(zustand.aufgaben).filter((a) => a.zielId === id).map((a) => aendern(`aufgaben/${a.id}`, { zielId: null })),
  ]);
  setzeUi(ZU);
}

export const sichereProfil = (felder) => speichere([aendern("profil", felder)]);

export const VORGABE_ZEITEN = { schultag: { start: "16:00", min: 120 }, frei: { start: "10:00", min: 180 }, schluss: "21:30" };

// Alles aus der Einrichtung auf einmal: Profil, Ziele und die Schule als fester Termin.
export function richteEin({ ziele, zeiten, schule }) {
  const h = heute();
  return speichere([
    setzen("profil", {
      schema: 1, eingerichtet: true, eingerichtetAm: h, bereiche: { business: "Business", koerper: "Körper", kopf: "Kopf" },
      zeiten, handy: { startMin: null, zielMin: null }, sperren: { status: "an", wiederAb: null }, einrichtungSchritt: null, letzteAktivitaet: h,
    }),
    ...ziele.map((z, i) => setzen(`ziele/${speicher.neueId()}`, { ...z, startDatum: h, reihenfolge: 0, erstellt: `${stempel().slice(0, 17)}${String(i).padStart(2, "0")}` })),
    ...(schule ? [setzen(`termine/${speicher.neueId()}`, {
      titel: "Schule", datum: null, wochentage: [1, 2, 3, 4, 5], ...schule, schulzeit: true, ab: null, bis: null, ausser: [], ganztags: false, quelle: "planner", erstellt: stempel(),
    })] : []),
  ]);
}

// Alles als Text, in Portionen gelesen.
export async function sicherung() {
  const teile = await Promise.all(SAMMLUNGEN.map(async (p) => [p, await speicher.hole({ pfad: p })]));
  return JSON.stringify({ stand: stempel(), profil: zustand.profil, ...Object.fromEntries(teile) }, null, 1);
}
