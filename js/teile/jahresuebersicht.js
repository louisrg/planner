// Zwölf Monate auf einen Blick. Antippen öffnet den Tag oder markiert die ganze Woche als Ferien.
// Hier trägt man auch die bayerischen Schulferien auf einmal ein. Ändern lässt sich danach jede Woche einzeln.
import { html, useState } from "../preact.js";
import { setzeWochenart } from "../aktionen.js";
import { trageFerienEin } from "../aktionen-planen.js";
import { formatTag, plusTage, wochenKey, wochentag } from "../logik/datum.js";
import { fehlendeFerien } from "../logik/planen.js";
import { QUARTALE } from "../logik/rueckblick.js";
import { Chip } from "./teile.js";

const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const enden = QUARTALE.map((q) => q.bis);

function wochenVon(monat) {
  const erster = `2027-${String(monat + 1).padStart(2, "0")}-01`;
  const reihen = [];
  for (let d = plusTage(erster, 1 - wochentag(erster)); d.slice(0, 7) <= erster.slice(0, 7); d = plusTage(d, 7)) reihen.push(Array.from({ length: 7 }, (_, i) => plusTage(d, i)));
  return reihen.map((tage) => tage.map((d) => (d.slice(0, 7) === erster.slice(0, 7) ? d : null)));
}

export function Jahresuebersicht({ daten, heute, zeigeTag, zu }) {
  const [aendern, setAendern] = useState(false);
  const laufend = wochenKey(heute);
  const tippe = (d) => {
    if (!aendern) return zeigeTag(d);
    const w = wochenKey(d);
    return w >= laufend && setzeWochenart(w, daten.wochen[w]?.ferien ? null : "ferien");
  };
  return html`<section class="jahr" aria-label="Jahr 2027">
    <header><h1 class="titel">2027</h1><div class="kopfrechts">
      <${Chip} an=${aendern} tu=${() => setAendern(!aendern)}>${aendern ? "Fertig" : "Ferien ändern"}<//>
      ${fehlendeFerien(daten.wochen, heute).length > 0 && html`<button type="button" class="kontur" onClick=${trageFerienEin}>Bayerische Schulferien eintragen</button>`}
      <button type="button" class="leise" onClick=${zu}>Zur Woche</button></div></header>
    <p class="meta" role="status">${aendern ? "Klick auf eine Woche: Ferien an oder aus." : "Grau sind Ferien, unterstrichen ist das Ende eines Quartals. In den Ferien rechnet der Kalender mit deinen freien Tagen."}</p>
    <div class="monatsblaetter">${MONATE.map((m, i) => html`<div key=${m}><p><b>${m}</b></p>${wochenVon(i).map((tage) => { const da = tage.find(Boolean); const w = daten.wochen[wochenKey(da)];
      return html`<div key=${da} class=${`jahreswoche ${w?.ferien ? "ferienwoche" : ""}`}>${tage.map((d, j) => (d ? html`<button type="button" key=${d} class=${`${d === heute ? "ist-heute" : ""} ${enden.includes(d) ? "ende" : ""} ${d < heute ? "vorbei" : ""}`} aria-label=${`${formatTag(d)}${w?.ferien ? ", Ferien" : ""}`} onClick=${() => tippe(d)}>${Number(d.slice(8))}</button>` : html`<span key=${j} />`))}</div>`; })}</div>`)}</div>
  </section>`;
}
