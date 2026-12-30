import { html, useState } from "../preact.js";
import { oeffneNeu, ordne, setzeWochenart } from "../aktionen.js";
import { legeAuf, schliesseSonntag } from "../aktionen-planen.js";
import { setzeUi } from "../store.js";
import { ausKey, formatKurz, formatSpanne, plusTage, tageDerWoche, wochenKey } from "../logik/datum.js";
import { todosOhneZeit } from "../logik/planen.js";
import { Raster } from "../teile/raster.js";
import { Jahresuebersicht } from "../teile/jahresuebersicht.js";
import { Chip, Symbol } from "../teile/teile.js";

export function Kalender({ daten, schmal, heute, jetztMin, jetztId, klemmt }) {
  const { entwurf, gezeigterTag, planen } = daten.ui;
  const [neu, setNeu] = useState(false);
  const tag = gezeigterTag ?? heute;
  const woche = wochenKey(tag);
  const laufend = wochenKey(heute);
  const tage = tageDerWoche(woche);
  const zeige = (d) => setzeUi({ gezeigterTag: d === heute ? null : d, entwurf: null });
  if (daten.ui.jahr) return html`<${Jahresuebersicht} daten=${daten} heute=${heute} schmal=${schmal} zeigeTag=${(d) => setzeUi({ jahr: null, gezeigterTag: d === heute ? null : d })} zu=${() => setzeUi({ jahr: null })} />`;
  const todos = todosOhneZeit(woche, laufend, daten.aufgaben);
  const ferien = Boolean(daten.wochen[woche]?.ferien);
  const leer = !Object.values(daten.aufgaben).length;
  const stelleFerien = () => setzeWochenart(woche, ferien ? null : "ferien");
  // Das Plus: etwas mit Zeit, oder ein To-do für die Woche, das seine Zeit später bekommt.
  const lege = (felder) => { setNeu(false); oeffneNeu({ datum: tag, ...felder }); };

  return html`<section class="kalender" aria-label="Kalender">
    <header>
      <h1 class="titel">${formatSpanne(woche)}</h1>
      <div class="kopfrechts">
        ${klemmt > 0 && woche === laufend && html`<button type="button" class="kontur" onClick=${ordne}>Neu anordnen</button>`}
        ${woche !== laufend && html`<button type="button" class="leise" onClick=${() => zeige(heute)}>Diese Woche</button>`}
        ${!schmal && html`<span class="ferien"><${Chip} an=${ferien} tu=${stelleFerien}>Ferienwoche<//></span>`}
        <button type="button" class="leise" onClick=${() => setzeUi({ jahr: true, entwurf: null })}>Jahr</button>
        <button type="button" class="pfeil" aria-label="Vorige Woche" onClick=${() => zeige(plusTage(tag, -7))}><${Symbol} name="links" /></button>
        <button type="button" class="pfeil" aria-label="Nächste Woche" onClick=${() => zeige(plusTage(tag, 7))}><${Symbol} name="rechts" /></button>
        <button type="button" class="pfeil" aria-label="Neu im Kalender" aria-expanded=${neu ? "true" : "false"} onClick=${() => setNeu(!neu)}><${Symbol} name=${neu ? "kreuz" : "plus"} /></button>
      </div>
    </header>
    ${neu && html`<div class="neuwahl"><button type="button" class="kontur" onClick=${() => lege({})}>Aufgabe oder Termin</button>
      <button type="button" class="kontur" onClick=${() => lege({ von: null })}>To-do ohne Zeit</button>
      ${schmal && html`<button type="button" class="leise" onClick=${() => { setNeu(false); stelleFerien(); }}>${ferien ? "Doch keine Ferienwoche" : "Diese Woche sind Ferien"}</button>`}</div>`}
    ${planen && html`<div class="planzeile"><span>Woche planen: Ein Klick auf ein To-do legt es in den gewählten Tag.</span><button type="button" class="knopf" onClick=${schliesseSonntag}>Woche steht</button></div>`}
    ${schmal && html`<div class="tagwahl">${tage.map((d) => html`<button type="button" key=${d} aria-pressed=${d === tag ? "true" : "false"} class=${d === heute ? "ist-heute" : ""} onClick=${() => zeige(d)}>${formatKurz(d).slice(0, 2)}<b>${ausKey(d).getDate()}</b></button>`)}</div>`}
    <${Raster} tage=${schmal ? [tag] : tage} daten=${daten} entwurf=${entwurf} heute=${heute} jetztMin=${jetztMin} jetztId=${jetztId}
      ohneZeit=${todos} beiTodo=${(a) => legeAuf(a.id, tag)} fokus=${schmal} gewaehlt=${tag} waehle=${zeige}>
      ${leer && html`<span>${schmal ? "Tippe" : "Klick"} auf eine freie Stelle, um etwas einzutragen.</span>`}
    <//>
  </section>`;
}
