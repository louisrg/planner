import { html, useState } from "../preact.js";
import { brichTimerAb, gelaufenMs, pausiere, schliesseTimer, starteTimer } from "../aktionen.js";
import { macheLeicht } from "../aktionen-mehr.js";
import { setzeUi } from "../store.js";
import { useJetzt } from "../uhr.js";
import { aktiveZiele } from "../logik/lage.js";
import { Chip } from "../teile/teile.js";

const zwei = (n) => String(n).padStart(2, "0");

export function Timer({ daten }) {
  const zeit = useJetzt(1000);
  const [faktor, setFaktor] = useState(1);
  const [fertig, setFertig] = useState(false);
  const t = daten.timer;
  const a = daten.aufgaben[t.aufgabeId];
  const gelaufen = gelaufenMs(t, zeit.getTime());
  const rest = Math.ceil((t.blockMin * 60000 - gelaufen) / 1000);
  const fuenf = t.art === "fuenf";
  const klein = t.art === "klein";
  const wobei = (klein && daten.ziele[a?.zielId]?.klein) || a?.titel;

  if (rest <= 0 || fertig) {
    if (klein) return html`<div class="timer"><p class="frage">Das zählt für heute.</p><div class="handlung">
      <button type="button" class="knopf" onClick=${() => schliesseTimer({ faktor: 1, danach: "erledigt" })}>Fertig für heute</button>
      <button type="button" class="leise" onClick=${() => schliesseTimer({ faktor: 1, danach: "weiter" })}>Weitermachen</button></div></div>`;
    if (fuenf) return html`<div class="timer"><p class="frage">5 Minuten geschafft.</p><div class="handlung">
      <button type="button" class="knopf" onClick=${() => schliesseTimer({ faktor: 1, danach: "weiter" })}>Weitermachen</button>
      <button type="button" class="leise" onClick=${() => schliesseTimer({ faktor: 1, danach: "spaeter" })}>Reicht</button></div></div>`;
    return html`<div class="timer"><p class="wobei">${a?.titel}</p><p class="frage">Warst du dran?</p>
      <div class="chips">${[["Ja", 1], ["Halb", 0.5], ["Nein", 0]].map(([w, f]) => html`<${Chip} key=${w} an=${faktor === f} tu=${() => setFaktor(f)}>${w}<//>`)}</div>
      <div class="handlung"><button type="button" class="knopf" onClick=${() => schliesseTimer({ faktor, danach: "erledigt" })}>Erledigt</button>
        <button type="button" class="kontur" onClick=${() => schliesseTimer({ faktor, danach: "weiter" })}>Noch ein Block</button>
        <button type="button" class="leise" onClick=${() => schliesseTimer({ faktor, danach: "spaeter" })}>Später weiter</button></div></div>`;
  }
  return html`<div class="timer">
    <p class="wobei">${wobei}</p>
    <b class="restzeit" role="timer">${zwei(Math.floor(rest / 60))}:${zwei(rest % 60)}</b>
    <div class="handlung"><button type="button" class="knopf" onClick=${pausiere}>${t.pausiertSeit ? "Weiter" : "Pause"}</button>
      ${gelaufen < 60000 ? html`<button type="button" class="leise" onClick=${brichTimerAb}>Abbrechen</button>`
        : html`<button type="button" class="leise" onClick=${() => { if (!t.pausiertSeit) pausiere(); setFertig(true); }}>Fertig</button>`}</div>
  </div>`;
}

export function KeinBock({ id, daten, heute }) {
  // Nur einmal am Tag, und nur, wenn für ein Ziel eine kleine Version hinterlegt ist.
  const leicht = !daten.tage[heute]?.leicht && aktiveZiele(daten.ziele).some((z) => z.klein);
  const a = daten.aufgaben[id];
  const ziel = daten.ziele[a?.zielId];
  const warum = (ziel ?? aktiveZiele(daten.ziele)[0])?.warum;
  return html`<div class="timer links">
    <p class="gross">${warum || a?.titel}</p>
    ${ziel?.wenn && ziel.dann && html`<p class="unter">Wenn ${ziel.wenn}, dann ${ziel.dann}.</p>`}
    <p class="unter">${a?.handgriff ? `${a.handgriff}. ` : ""}Nur 5 Minuten. Danach darfst du aufhören.</p>
    <div class="handlung"><button type="button" class="knopf" onClick=${() => starteTimer(id, "fuenf")}>5 Minuten starten</button>
      ${ziel?.klein && html`<button type="button" class="kontur" onClick=${() => starteTimer(id, "klein")}>10 Minuten: ${ziel.klein}</button>`}
      ${leicht && html`<button type="button" class="kontur" onClick=${macheLeicht}>Leichtester Tag</button>`}
      <button type="button" class="leise" onClick=${() => setzeUi({ keinBock: null })}>Heute nicht</button></div>
  </div>`;
}
