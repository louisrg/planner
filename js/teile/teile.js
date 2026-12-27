// Kleine Bauteile, die mehrere Ansichten benutzen.
import { html } from "../preact.js";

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
export const Balken = ({ anteil, soll }) => html`
  <span class="balken" aria-hidden="true"><i style=${{ width: prozent(anteil) }} />${soll != null && html`<u style=${{ left: prozent(soll) }} />`}</span>`;

const zahl = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
export const formatZahl = (n) => zahl.format(n);
// "1.500", "1500" und "3,5" → Zahl, sonst null
export function zahlAusText(text) {
  const t = String(text).trim().replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  return t !== "" && Number.isFinite(Number(t)) ? Number(t) : null;
}
