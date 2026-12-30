// Der Quartalsrückblick: drei Monate ansehen, abhaken, was erreicht ist, zurückschauen, die Ziele für das nächste Quartal schreiben.
// Ohne Zahlen je Jahresziel.
import { html } from "../preact.js";
import { merke, schliesse, zahlenDerWoche } from "../aktionen-mehr.js";
import { schliesseQuartal } from "../aktionen-planen.js";
import { useStore } from "../store.js";
import { formatDauer, wochenNummer } from "../logik/datum.js";
import { QUARTAL } from "../logik/fragen.js";
import { aktiveZiele } from "../logik/lage.js";
import { QUARTALE, wochenImQuartal } from "../logik/rueckblick.js";
import { Quartalsliste } from "../ansichten/ziele.js";
import { Gefuehrt, Zahlen } from "./gefuehrt.js";

export function quartalsZahlen(q, daten) {
  const bilanzen = wochenImQuartal(q).map((w) => zahlenDerWoche(w, daten)).filter(Boolean);
  const summe = (f) => bilanzen.reduce((s, b) => s + (f(b) ?? 0), 0);
  const handy = bilanzen.map((b) => b.handyMinSchnitt).filter((m) => m != null);
  return [
    ["Fokus", formatDauer(summe((b) => b.fokusMin)), `von ${formatDauer(summe((b) => b.sollMin))}`],
    ...aktiveZiele(daten.ziele).map((z) => { const m = summe((b) => b.zielMin?.[z.id]); return m > 0 && [z.titel, formatDauer(m)]; }),
    ["Aufgaben erledigt", summe((b) => b.erledigt)],
    ["Tage, an denen du dran warst", summe((b) => b.aktiveTage)],
    handy.length > 0 && ["Handy am Tag", formatDauer(handy.reduce((s, m) => s + m, 0) / handy.length)],
  ];
}

// Die Liste liest den Stand selbst: Was hier abgehakt oder dazugeschrieben wird, ist sofort gespeichert.
function Liste({ nr }) {
  const daten = useStore((z) => z);
  return html`<div class="quartalsteil"><${Quartalsliste} nr=${nr} daten=${daten} /></div>`;
}

export function QuartalAblauf({ id, daten }) {
  const q = QUARTALE.find((x) => x.id === id);
  const naechstes = QUARTALE[q.nr];
  const da = daten.rueckblicke[id];
  const wochenAntworten = wochenImQuartal(q).map((w) => [w, daten.rueckblicke[w]?.antworten]).filter(([, a]) => a && (a.gut || a.bremse || a.anders));

  const schritte = () => [
    { key: "zahlen", frage: "Deine letzten drei Monate", zeigt: () => html`<${Zahlen} zeilen=${quartalsZahlen(q, daten)} />` },
    { key: "geschafft", frage: "Was hast du geschafft?", hilfe: `Deine Ziele für Quartal ${q.nr}. Hak ab, was erreicht ist.`, zeigt: () => html`<${Liste} nr=${q.nr} />` },
    { key: "stolz", frage: QUARTAL.stolz },
    { key: "schwer", frage: QUARTAL.schwer },
    wochenAntworten.length > 0 && { key: "muster", frage: QUARTAL.muster, zeigt: ({ a, setze }) => html`<ul class="antworten">${wochenAntworten.map(([w, x]) => html`<li key=${w}><b>KW ${wochenNummer(w)}</b>
      ${x.gut && html`<p>Gut: ${x.gut}</p>`}${x.bremse && html`<p>Aufgehalten: ${x.bremse}${x.bremseText ? `, ${x.bremseText}` : ""}</p>`}${x.anders && html`<p>Anders machen: ${x.anders}</p>`}</li>`)}</ul>
      <textarea class="feld lang" rows="3" maxlength="4000" aria-label=${QUARTAL.muster} value=${a.muster ?? ""} onInput=${(e) => setze({ muster: e.target.value })} />` },
    { key: "aufhoeren", frage: QUARTAL.aufhoeren },
    naechstes && { key: "fokus", frage: QUARTAL.fokus },
    naechstes && { key: "neu", frage: `Was willst du bis ${naechstes.kurz} erreichen?`, hilfe: `Deine Ziele für Quartal ${naechstes.nr}, in jedem Bereich so viele, wie du abhaken willst. Du kannst sie später bei den Zielen ändern.`,
      zeigt: () => html`<${Liste} nr=${naechstes.nr} />` },
  ].filter(Boolean);

  return html`<${Gefuehrt} kopf="Quartalsrückblick" schritte=${schritte} start=${da?.schritt ?? 0} antworten=${da?.antworten ?? {}}
    merke=${(a, n) => merke(id, "quartal", a, n)} fertig=${(a) => schliesseQuartal(q, a)} zu=${schliesse} />`;
}
