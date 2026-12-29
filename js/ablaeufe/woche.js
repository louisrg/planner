// Der Wochenrückblick: Zahlen, drei Fragen, und am Ende steht die neue Woche im Kalender.
import { html } from "../preact.js";
import { artDerWoche, merke, offeneDerWoche, schliesse, schliesseWocheAb, zahlenDerWoche } from "../aktionen-mehr.js";
import { formatDauer, formatKurz, formatSpanne, nachbarWoche, tageDerWoche } from "../logik/datum.js";
import { BREMSEN, WOCHE } from "../logik/fragen.js";
import { aktiveZiele } from "../logik/lage.js";
import { wochenStand } from "../logik/gewohnheit.js";
import { etappeVon, quartalAm, quartalsziele } from "../logik/rueckblick.js";
import { Chip, Textfeld, formatZahl } from "../teile/teile.js";
import { Gefuehrt, Zahlen, standSchritt } from "./gefuehrt.js";

export const wochenZeilen = (b, gewohnheiten, woche) => [
  ["Fokus", formatDauer(b?.fokusMin ?? 0), `von ${formatDauer(b?.sollMin ?? 0)}`],
  ["Aufgaben erledigt", b?.erledigt ?? 0, `von ${b?.geplant ?? 0}`],
  ["Tage, an denen du dran warst", b?.aktiveTage ?? 0],
  b?.handyMinSchnitt != null && ["Handy am Tag", formatDauer(b.handyMinSchnitt)],
  b?.keinBock?.gedrueckt > 0 && ["Kein Bock", b.keinBock.gedrueckt, `davon ${b.keinBock.gestartet} trotzdem angefangen`],
  ...Object.values(gewohnheiten).map((g) => { const s = wochenStand(g, woche); return s.von > 0 && [g.titel, s.fertig, `von ${s.von}`]; }),
];

const TODOS = 6;                                // mehr To-dos je Ziel und Woche werden unübersichtlich
const ARTEN = [["normal", "Normale Woche"], ["klausur", "Klausurwoche"], ["ferien", "Ferien"]];

export function WocheAblauf({ id: woche, daten }) {
  const da = daten.rueckblicke[woche];
  const ziele = aktiveZiele(daten.ziele);
  const neu = nachbarWoche(woche, 1);
  const offene = offeneDerWoche(woche);
  const w = daten.wochen[neu];
  const q = quartalAm(tageDerWoche(neu)[3]);     // das Quartal der neuen Woche

  // Je Ziel die To-dos der neuen Woche, mit Blick auf das, was bis zum Quartalsende stehen soll.
  const planSchritt = (z) => ({
    key: `plan-${z.id}`, frage: `Was machst du nächste Woche für „${z.titel}“?`,
    hilfe: `Bis ${q.kurz}: ${quartalsziele(z, q.nr).filter((m) => !m.erledigt).map((m) => m.text).join(", ") || `${formatZahl(etappeVon(z, q.nr))} ${z.einheit}`}.`,
    zeigt: ({ a, setze }) => {
      const todos = a.plan?.[z.id]?.todos ?? [];
      const letztes = todos.reduce((n, t, i) => ((t ?? "").trim() ? i : n), -1);
      const felder = [...todos.slice(0, letztes + 1), ""].slice(0, TODOS);
      const warten = Object.values(daten.aufgaben).filter((x) => x.status === "offen" && !x.datum && x.zielId === z.id).map((x) => x.titel);
      return html`${felder.map((t, i) => html`<input key=${i} class="feld zeile" maxlength="120" autocomplete="off" aria-label=${`To-do ${i + 1}`} placeholder=${i ? "Noch ein To-do" : "Ein To-do für die Woche"} value=${t}
        onInput=${(e) => setze({ plan: { ...a.plan, [z.id]: { todos: felder.map((x, j) => (j === i ? e.target.value : x)) } } })} />`)}
        ${warten.length > 0 && html`<p class="meta abstand">Steht schon auf der Liste: ${warten.join(", ")}.</p>`}`;
    },
  });

  const schritte = () => [
    { key: "zahlen", frage: "Deine Woche", hilfe: formatSpanne(woche), zeigt: () => html`<${Zahlen} zeilen=${wochenZeilen(zahlenDerWoche(woche, daten), daten.gewohnheiten, woche)} />` },
    standSchritt(ziele, formatZahl),
    { key: "gut", frage: WOCHE.gut },
    { key: "bremse", frage: WOCHE.bremse, zeigt: ({ a, setze }) => html`<div class="chips">${BREMSEN.map((b) => html`<${Chip} key=${b} an=${a.bremse === b} tu=${() => setze({ bremse: a.bremse === b ? "" : b })}>${b}<//>`)}</div>
      <${Textfeld} wert=${a.bremseText} name="Genauer" zeilen=${2} platzhalter="Was genau?" tu=${(bremseText) => setze({ bremseText })} />` },
    { key: "anders", frage: WOCHE.anders, hilfe: "Eine Sache genügt." },
    offene.length > 0 && { key: "offen", frage: offene.length === 1 ? "Eine Aufgabe ist offen geblieben." : `${offene.length} Aufgaben sind offen geblieben.`,
      zeigt: ({ a, setze }) => html`<ul class="wahlliste">${offene.map((x) => { const weg = a.offen?.[x.id] === "weg"; const nimm = (v) => setze({ offen: { ...a.offen, [x.id]: v } });
        return html`<li key=${x.id}><span>${x.titel} <small>${formatKurz(x.datum)}</small></span><span class="chips"><${Chip} an=${!weg} tu=${() => nimm("mit")}>Mitnehmen<//><${Chip} an=${weg} tu=${() => nimm("weg")}>Streichen<//></span></li>`; })}</ul>` },
    { key: "artWoche", frage: "Was für eine Woche kommt?", hilfe: `${formatSpanne(neu)}. In einer Klausurwoche plant der Kalender nur die Hälfte ein.`,
      zeigt: ({ a, setze }) => html`<div class="chips">${ARTEN.map(([k, wort]) => html`<${Chip} key=${k} an=${(a.artWoche ?? "normal") === k} tu=${() => setze({ artWoche: k })}>${wort}<//>`)}</div>` },
    ...ziele.map(planSchritt),
  ].filter(Boolean);

  const anfang = { artWoche: w?.ferien ? "ferien" : w?.klausur ? "klausur" : "normal",
    ...da?.antworten };
  return html`<${Gefuehrt} kopf="Wochenrückblick" schritte=${schritte} start=${da?.schritt ?? 0} antworten=${anfang} ende="Woche steht"
    merke=${(a, n) => merke(woche, "woche", a, n)} fertig=${(a) => schliesseWocheAb(woche, a)} zu=${schliesse} />`;
}
