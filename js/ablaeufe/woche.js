// Der Wochenrückblick: Zahlen, drei Fragen, dann eine Liste für die neue Woche. Danach steht ihr Kalender zum Einplanen da.
import { html } from "../preact.js";
import { merke, offeneDerWoche, schliesse, zahlenDerWoche } from "../aktionen-mehr.js";
import { schliesseWoche } from "../aktionen-planen.js";
import { formatDauer, formatKurz, formatSpanne, nachbarWoche, tageDerWoche } from "../logik/datum.js";
import { BREMSEN, WOCHE } from "../logik/fragen.js";
import { BEREICHE } from "../logik/lage.js";
import { wochenStand } from "../logik/gewohnheit.js";
import { quartalszieleIm } from "../logik/planen.js";
import { quartalAm } from "../logik/rueckblick.js";
import { Chip, Textfeld } from "../teile/teile.js";
import { Gefuehrt, Zahlen } from "./gefuehrt.js";

export const wochenZeilen = (b, gewohnheiten, woche) => [
  ["Fokus", formatDauer(b?.fokusMin ?? 0), `von ${formatDauer(b?.sollMin ?? 0)}`],
  ["Aufgaben erledigt", b?.erledigt ?? 0, `von ${b?.geplant ?? 0}`],
  ["Tage, an denen du dran warst", b?.aktiveTage ?? 0],
  b?.handyMinSchnitt != null && ["Handy am Tag", formatDauer(b.handyMinSchnitt)],
  b?.keinBock?.gedrueckt > 0 && ["Kein Bock", b.keinBock.gedrueckt, `davon ${b.keinBock.gestartet} trotzdem angefangen`],
  ...Object.values(gewohnheiten).map((g) => { const s = wochenStand(g, woche); return s.von > 0 && [g.titel, s.fertig, `von ${s.von}`]; }),
];

const TODOS = 12;                               // mehr To-dos für eine Woche werden unübersichtlich

export function WocheAblauf({ id: woche, daten }) {
  const da = daten.rueckblicke[woche];
  const neu = nachbarWoche(woche, 1);
  const offene = offeneDerWoche(woche);
  const q = quartalAm(tageDerWoche(neu)[3]);     // das Quartal der neuen Woche
  // Was in der neuen Woche schon wartet. Dazu kommt, was er eben mitgenommen hat.
  const schonDa = Object.values(daten.aufgaben).filter((x) => x.woche === neu && x.status === "offen").map((x) => x.titel);
  const ziele = BEREICHE.flatMap((b) => quartalszieleIm(daten.ziele, b, q.nr)).filter((z) => !z.erledigt);

  // Eine einzige Liste für die neue Woche, mit den Quartalszielen vor Augen. Wann er was macht, kommt danach im Kalender.
  const vornehmen = {
    key: "todos", frage: "Was nimmst du dir für nächste Woche vor?", hilfe: `${formatSpanne(neu)}. Schreib auf, was fertig werden soll. Wann du es machst, planst du gleich im Kalender.`,
    zeigt: ({ a, setze }) => {
      const mit = [...schonDa, ...offene.filter((x) => a.offen?.[x.id] !== "weg").map((x) => x.titel)];
      const todos = a.todos ?? [];
      const letztes = todos.reduce((n, t, i) => ((t ?? "").trim() ? i : n), -1);
      const felder = [...todos.slice(0, letztes + 1), ""].slice(0, TODOS);
      return html`${ziele.length > 0 && html`<div class="vorAugen"><p class="meta">Deine Ziele bis ${q.kurz}</p>${ziele.map((z) => html`<p key=${`${z.zielId}-${z.index}`}>${z.text}</p>`)}</div>`}
        ${mit.length > 0 && html`<p class="meta abstand">Steht schon drin: ${mit.join(", ")}.</p>`}
        ${felder.map((t, i) => html`<input key=${i} class="feld zeile" maxlength="120" autocomplete="off" aria-label=${`To-do ${i + 1}`} placeholder=${i ? "Noch ein To-do" : "Ein To-do für die Woche"} value=${t}
          onInput=${(e) => setze({ todos: felder.map((x, j) => (j === i ? e.target.value : x)) })} />`)}`;
    },
  };

  const schritte = () => [
    { key: "zahlen", frage: "Deine Woche", hilfe: formatSpanne(woche), zeigt: () => html`<${Zahlen} zeilen=${wochenZeilen(zahlenDerWoche(woche, daten), daten.gewohnheiten, woche)} />` },
    { key: "gut", frage: WOCHE.gut },
    { key: "bremse", frage: WOCHE.bremse, zeigt: ({ a, setze }) => html`<div class="chips">${BREMSEN.map((b) => html`<${Chip} key=${b} an=${a.bremse === b} tu=${() => setze({ bremse: a.bremse === b ? "" : b })}>${b}<//>`)}</div>
      <${Textfeld} wert=${a.bremseText} name="Genauer" zeilen=${2} platzhalter="Was genau?" tu=${(bremseText) => setze({ bremseText })} />` },
    { key: "anders", frage: WOCHE.anders, hilfe: "Eine Sache genügt." },
    offene.length > 0 && { key: "offen", frage: offene.length === 1 ? "Eine Aufgabe ist offen geblieben." : `${offene.length} Aufgaben sind offen geblieben.`, hilfe: "Was du mitnimmst, steht nächste Woche bei den To-dos.",
      zeigt: ({ a, setze }) => html`<ul class="wahlliste">${offene.map((x) => { const weg = a.offen?.[x.id] === "weg"; const nimm = (v) => setze({ offen: { ...a.offen, [x.id]: v } });
        return html`<li key=${x.id}><span>${x.titel} <small>${formatKurz(x.datum)}</small></span><span class="chips"><${Chip} an=${!weg} tu=${() => nimm("mit")}>Mitnehmen<//><${Chip} an=${weg} tu=${() => nimm("weg")}>Streichen<//></span></li>`; })}</ul>` },
    vornehmen,
  ].filter(Boolean);

  // Ob Ferien sind, steht im Kalender. Der Rückblick fragt nicht mehr danach und nicht mehr nach To-dos je Ziel:
  // Alte, halb fertige Antworten dazu gelten nicht.
  const { artWoche: _a, plan: _p, staende: _s, ...anfang } = da?.antworten ?? {};
  return html`<${Gefuehrt} kopf="Woche abschließen" schritte=${schritte} start=${da?.schritt ?? 0} antworten=${anfang} ende="Weiter zum Kalender"
    merke=${(a, n) => merke(woche, "woche", a, n)} fertig=${(a) => schliesseWoche(woche, a)} zu=${schliesse} />`;
}
