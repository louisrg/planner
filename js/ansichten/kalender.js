import { html } from "../preact.js";
import { macheRueckgaengig, ordne, setzeFerien } from "../aktionen.js";
import { setzeUi } from "../store.js";
import { ausKey, formatKurz, formatSpanne, plusTage, tageDerWoche, wochenKey } from "../logik/datum.js";
import { ohneZeit } from "../logik/kalender.js";
import { Raster } from "../teile/raster.js";
import { Chip, Symbol } from "../teile/teile.js";

export function Kalender({ daten, schmal, heute, jetztMin, jetztId, klemmt }) {
  const { entwurf, zurueck, gezeigterTag } = daten.ui;
  const tag = gezeigterTag ?? heute;
  const woche = wochenKey(tag);
  const laufend = wochenKey(heute);
  const tage = tageDerWoche(woche);
  const zeige = (d) => setzeUi({ gezeigterTag: d === heute ? null : d, entwurf: null });
  const leer = !Object.values(daten.aufgaben).length;

  return html`<section class="kalender" aria-label="Kalender">
    <header>
      <h1 class="titel">${formatSpanne(woche)}</h1>
      <div class="kopfrechts">
        ${zurueck ? html`<span class="meldung" role="status">${zurueck.text} <button type="button" class="leise" onClick=${macheRueckgaengig}>Rückgängig</button></span>`
          : klemmt > 0 && woche === laufend && html`<button type="button" class="kontur" onClick=${ordne}>Neu anordnen</button>`}
        ${woche !== laufend && html`<button type="button" class="leise" onClick=${() => zeige(heute)}>Diese Woche</button>`}
        <button type="button" class="pfeil" aria-label="Vorige Woche" onClick=${() => zeige(plusTage(tag, -7))}><${Symbol} name="links" /></button>
        <button type="button" class="pfeil" aria-label="Nächste Woche" onClick=${() => zeige(plusTage(tag, 7))}><${Symbol} name="rechts" /></button>
      </div>
    </header>
    ${schmal && html`<div class="tagwahl">${tage.map((d) => html`<button type="button" key=${d} aria-pressed=${d === tag ? "true" : "false"} class=${d === heute ? "ist-heute" : ""} onClick=${() => zeige(d)}>${formatKurz(d).slice(0, 2)}<b>${ausKey(d).getDate()}</b></button>`)}</div>`}
    <${Raster} tage=${schmal ? [tag] : tage} daten=${daten} entwurf=${entwurf} heute=${heute} jetztMin=${jetztMin} jetztId=${jetztId}
      ohneZeit=${ohneZeit(woche, laufend, daten.aufgaben)}>
      ${leer && html`<span>${schmal ? "Tippe" : "Klick"} auf eine freie Stelle, um etwas einzutragen.</span>`}
      <span class="ferien"><${Chip} an=${daten.wochen[woche]?.ferien} tu=${() => setzeFerien(woche, !daten.wochen[woche]?.ferien)}>Ferienwoche<//></span>
    <//>
  </section>`;
}
