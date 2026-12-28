// Kleine Bauteile, die mehrere Ansichten benutzen.
import { html, useLayoutEffect, useRef } from "../preact.js";
import { tageDerWoche } from "../logik/datum.js";

const PFADE = { haken: "M5 12.5l4.5 4.5L19 7.5", links: "M15 5l-7 7 7 7", rechts: "M9 5l7 7-7 7" };
export const Symbol = ({ name }) => html`<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d=${PFADE[name]} /></svg>`;

export const Kaestchen = ({ an, name, tu }) => html`
  <button class="kaestchen" type="button" role="checkbox" aria-checked=${an ? "true" : "false"} aria-label=${name} onClick=${tu}>
    <span>${an && html`<${Symbol} name="haken" />`}</span>
  </button>`;

export const Chip = ({ an, tu, children }) => html`
  <button type="button" class="chip" aria-pressed=${an ? "true" : "false"} onClick=${tu}>${children}</button>`;

const prozent = (x) => `${Math.round(x * 10000) / 100}%`;
// Die Zahl zum Balken steht immer daneben, deshalb ist er für Vorleser unsichtbar.
// etappen: Anteile, an denen der Balken eine schmale Lücke bekommt.
export const Balken = ({ anteil, soll, etappen = [] }) => html`
  <span class="balken" aria-hidden="true"><i style=${{ width: prozent(anteil) }} />${etappen.map((e) => html`<em key=${e} style=${{ left: prozent(e) }} />`)}${soll != null && html`<u style=${{ left: prozent(soll) }} />`}</span>`;

export { formatZahl, zahlAusText } from "../logik/zahl.js";

// Ein mehrzeiliges Feld, das mit dem Text wächst.
export function Textfeld({ wert, tu, name, zeilen = 3, platzhalter = "" }) {
  const feld = useRef();
  useLayoutEffect(() => { const el = feld.current; el.style.height = "auto"; el.style.height = `${el.scrollHeight + 2}px`; }, [wert]);
  return html`<textarea class="feld lang" ref=${feld} rows=${zeilen} maxlength="4000" aria-label=${name} placeholder=${platzhalter} value=${wert ?? ""} onInput=${(e) => tu(e.target.value)} />`;
}

const MONATE = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
// Die Monate unter einer Reihe aus Wochen. Eine Woche zählt zum Monat ihres Donnerstags.
export function Monatsachse({ wochen }) {
  const monat = (w) => Number(tageDerWoche(w)[3].slice(5, 7)) - 1;
  return html`<div class="monate" aria-hidden="true">${wochen.map((w, i) => html`<span key=${w}>${i === 0 || monat(w) !== monat(wochen[i - 1]) ? MONATE[monat(w)] : ""}</span>`)}</div>`;
}

export const tageWort = (n) => `${n} ${n === 1 ? "Tag" : "Tage"}`;
