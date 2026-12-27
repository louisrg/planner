// Zwölf Monate auf einen Blick. Antippen öffnet den Tag oder markiert die ganze Woche als Ferien oder Klausurwoche.
import { html, useState } from "../preact.js";
import { setzeWochenart } from "../aktionen.js";
import { formatTag, plusTage, wochenKey, wochentag } from "../logik/datum.js";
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
  const [art, setArt] = useState(null);
  const laufend = wochenKey(heute);
  const tippe = (d) => {
    if (!art) return zeigeTag(d);
    const w = wochenKey(d);
    return w >= laufend && setzeWochenart(w, daten.wochen[w]?.[art] ? null : art);
  };
  return html`<section class="jahr" aria-label="Jahr 2027">
    <header><h1 class="titel">2027</h1><div class="kopfrechts">
      ${[["ferien", "Ferien"], ["klausur", "Klausuren"]].map(([k, w]) => html`<${Chip} key=${k} an=${art === k} tu=${() => setArt(art === k ? null : k)}>${w}<//>`)}
      <button type="button" class="leise" onClick=${zu}>Zur Woche</button></div></header>
    <p class="meta" role="status">${art ? `Tipp auf eine Woche: ${art === "ferien" ? "Ferien" : "Klausurwoche"} an oder aus.` : "Grau sind Ferien, umrandet Klausurwochen, unterstrichen ist das Ende eines Quartals."}</p>
    <div class="monatsblaetter">${MONATE.map((m, i) => html`<div key=${m}><p><b>${m}</b></p>${wochenVon(i).map((tage) => { const da = tage.find(Boolean); const w = daten.wochen[wochenKey(da)];
      return html`<div key=${da} class=${`jahreswoche ${w?.ferien ? "ferienwoche" : ""} ${w?.klausur ? "klausurwoche" : ""}`}>${tage.map((d, j) => (d ? html`<button type="button" key=${d} class=${`${d === heute ? "ist-heute" : ""} ${enden.includes(d) ? "ende" : ""} ${d < heute ? "vorbei" : ""}`} aria-label=${formatTag(d)} onClick=${() => tippe(d)}>${Number(d.slice(8))}</button>` : html`<span key=${j} />`))}</div>`; })}</div>`)}</div>
  </section>`;
}
