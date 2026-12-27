// Der Quartalsrückblick: 13 Wochen ansehen, jedes Ziel prüfen, das nächste Quartal festlegen.
import { html } from "../preact.js";
import { merke, schliesse, schliesseQuartalAb, zahlenDerWoche } from "../aktionen-mehr.js";
import { formatDauer, wochenNummer } from "../logik/datum.js";
import { QUARTAL } from "../logik/fragen.js";
import { aktiveZiele } from "../logik/lage.js";
import { QUARTALE, etappeVon, wochenImQuartal } from "../logik/rueckblick.js";
import { ist } from "../logik/rechnen.js";
import { Chip, formatZahl } from "../teile/teile.js";
import { Gefuehrt, Zahlen, standSchritt } from "./gefuehrt.js";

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

// Zahl bis zum Quartalsende und drei Meilensteine. Auch in "Ziel vertiefen".
export const Quartalsziel = ({ ziel, q, wert, tu }) => html`<div>
  ${q.nr < 4 && html`<label class="zahlzeile"><span>Bis ${q.kurz}</span><input class="feld" inputmode="decimal" value=${wert.etappe ?? formatZahl(etappeVon(ziel, q.nr))} onInput=${(e) => tu({ etappe: e.target.value })} /><span>${ziel.einheit}</span></label>`}
  ${[0, 1, 2].map((i) => { const m = [0, 1, 2].map((j) => wert.meilensteine?.[j] ?? ""); return html`<input key=${i} class="feld zeile" maxlength="120" autocomplete="off" aria-label=${`Meilenstein ${i + 1}`} placeholder=${["Das muss dafür passiert sein", "Und das", "Und das"][i]} value=${m[i]}
    onInput=${(e) => tu({ meilensteine: m.map((x, j) => (j === i ? e.target.value : x)) })} />`; })}</div>`;

const WAS = [["bleibt", "Weiter so"], ["aendern", "Anders angehen"], ["ruht", "Ruhen lassen"]];

export function QuartalAblauf({ id, daten }) {
  const q = QUARTALE.find((x) => x.id === id);
  const naechstes = QUARTALE[q.nr];
  const da = daten.rueckblicke[id];
  const ziele = aktiveZiele(daten.ziele);
  const wochen = Object.values(daten.wochen);
  const wochenAntworten = wochenImQuartal(q).map((w) => [w, daten.rueckblicke[w]?.antworten]).filter(([, a]) => a && (a.gut || a.bremse || a.anders));

  const zielSchritt = (z) => ({
    key: `ziel-${z.id}`, frage: z.titel,
    zeigt: ({ a, setze }) => {
      const mein = { was: "bleibt", ...a.ziele?.[z.id] };
      const tu = (teil) => setze({ ziele: { ...a.ziele, [z.id]: { ...mein, ...teil } } });
      const steine = z.quartale?.[q.nr]?.meilensteine ?? [];
      return html`<p class="unter">Ziel bis ${q.kurz}: ${formatZahl(etappeVon(z, q.nr))} ${z.einheit}. Stand: ${a.staende?.[z.id] ?? formatZahl(ist(z, wochen))}.${steine.length ? ` Meilensteine: ${steine.filter((m) => m.erledigt).length} von ${steine.length}.` : ""}</p>
        ${z.warum && html`<p class="zitat">${z.warum}</p>`}
        ${naechstes && html`<div class="chips">${WAS.map(([k, wort]) => html`<${Chip} key=${k} an=${mein.was === k} tu=${() => tu({ was: k })}>${wort}<//>`)}</div>
          ${mein.was !== "ruht" && html`<p class="unter">Was muss bis ${naechstes.kurz} passiert sein?</p>
            <${Quartalsziel} ziel=${z} q=${naechstes} wert=${{ meilensteine: z.quartale?.[naechstes.nr]?.meilensteine?.map((m) => m.text), ...mein }} tu=${tu} />`}`}`;
    },
  });

  const schritte = () => [
    { key: "zahlen", frage: "Deine letzten drei Monate", zeigt: () => html`<${Zahlen} zeilen=${quartalsZahlen(q, daten)} />` },
    standSchritt(ziele, formatZahl),
    { key: "stolz", frage: QUARTAL.stolz },
    { key: "schwer", frage: QUARTAL.schwer },
    wochenAntworten.length > 0 && { key: "muster", frage: QUARTAL.muster, vor: true },
    ...ziele.map(zielSchritt),
    { key: "aufhoeren", frage: QUARTAL.aufhoeren },
    naechstes && { key: "fokus", frage: QUARTAL.fokus },
  ].filter(Boolean).map((s) => (s.key !== "muster" ? s : { ...s, zeigt: ({ a, setze }) => html`<ul class="antworten">${wochenAntworten.map(([w, x]) => html`<li key=${w}><b>KW ${wochenNummer(w)}</b>
    ${x.gut && html`<p>Gut: ${x.gut}</p>`}${x.bremse && html`<p>Aufgehalten: ${x.bremse}${x.bremseText ? `, ${x.bremseText}` : ""}</p>`}${x.anders && html`<p>Anders machen: ${x.anders}</p>`}</li>`)}</ul>
    <textarea class="feld lang" rows="3" maxlength="4000" aria-label=${QUARTAL.muster} value=${a.muster ?? ""} onInput=${(e) => setze({ muster: e.target.value })} />` }));

  return html`<${Gefuehrt} kopf="Quartalsrückblick" schritte=${schritte} start=${da?.schritt ?? 0} antworten=${da?.antworten ?? {}}
    merke=${(a, n) => merke(id, "quartal", a, n)} fertig=${(a) => schliesseQuartalAb(q, a)} zu=${schliesse} />`;
}
