import { html } from "../preact.js";
import { macheRueckgaengig, ordne, setzeWochenart } from "../aktionen.js";
import { setzeUi } from "../store.js";
import { ausKey, formatKurz, formatSpanne, plusTage, tageDerWoche, wochenKey } from "../logik/datum.js";
import { ohneZeit } from "../logik/kalender.js";
import { Raster } from "../teile/raster.js";
import { Jahresuebersicht } from "../teile/jahresuebersicht.js";
import { Chip, Symbol } from "../teile/teile.js";

const LOSE = 6;                                 // mehr Schritte stehen bei den Zielen

export function Kalender({ daten, schmal, heute, jetztMin, jetztId, klemmt }) {
  const { entwurf, zurueck, gezeigterTag } = daten.ui;
  const tag = gezeigterTag ?? heute;
  const woche = wochenKey(tag);
  const laufend = wochenKey(heute);
  const tage = tageDerWoche(woche);
  const zeige = (d) => setzeUi({ gezeigterTag: d === heute ? null : d, entwurf: null });
  if (daten.ui.jahr) return html`<${Jahresuebersicht} daten=${daten} heute=${heute} zeigeTag=${(d) => setzeUi({ jahr: null, gezeigterTag: d === heute ? null : d })} zu=${() => setzeUi({ jahr: null })} />`;
  const lose = ohneZeit(woche, laufend, daten.aufgaben);
  const w = daten.wochen[woche];
  const leer = !Object.values(daten.aufgaben).length;

  return html`<section class="kalender" aria-label="Kalender">
    <header>
      <h1 class="titel">${formatSpanne(woche)}</h1>
      <div class="kopfrechts">
        ${zurueck ? html`<span class="meldung" role="status">${zurueck.text} <button type="button" class="leise" onClick=${macheRueckgaengig}>Rückgängig</button></span>`
          : klemmt > 0 && woche === laufend && html`<button type="button" class="kontur" onClick=${ordne}>Neu anordnen</button>`}
        ${woche !== laufend && html`<button type="button" class="leise" onClick=${() => zeige(heute)}>Diese Woche</button>`}
        ${!schmal && html`<span class="ferien">${[["ferien", "Ferienwoche"], ["klausur", "Klausurwoche"]].map(([k, wort]) => html`<${Chip} key=${k} an=${w?.[k]} tu=${() => setzeWochenart(woche, w?.[k] ? null : k)}>${wort}<//>`)}</span>`}
        <button type="button" class="leise" onClick=${() => setzeUi({ jahr: true, entwurf: null })}>Jahr</button>
        <button type="button" class="pfeil" aria-label="Vorige Woche" onClick=${() => zeige(plusTage(tag, -7))}><${Symbol} name="links" /></button>
        <button type="button" class="pfeil" aria-label="Nächste Woche" onClick=${() => zeige(plusTage(tag, 7))}><${Symbol} name="rechts" /></button>
      </div>
    </header>
    ${schmal && html`<div class="tagwahl">${tage.map((d) => html`<button type="button" key=${d} aria-pressed=${d === tag ? "true" : "false"} class=${d === heute ? "ist-heute" : ""} onClick=${() => zeige(d)}>${formatKurz(d).slice(0, 2)}<b>${ausKey(d).getDate()}</b></button>`)}</div>`}
    <${Raster} tage=${schmal ? [tag] : tage} daten=${daten} entwurf=${entwurf} heute=${heute} jetztMin=${jetztMin} jetztId=${jetztId}
      ohneZeit=${lose.slice(0, LOSE)}>
      ${lose.length > LOSE && html`<span>und ${lose.length - LOSE} weitere bei den Zielen</span>`}
      ${leer && html`<span>${schmal ? "Tippe" : "Klick"} auf eine freie Stelle, um etwas einzutragen.</span>`}
    <//>
  </section>`;
}
