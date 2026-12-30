// Kleine Bauteile, die mehrere Ansichten benutzen.
import { html, useLayoutEffect, useRef, useState } from "../preact.js";
import { tageDerWoche } from "../logik/datum.js";
import { nachbarMonat, tageImMonat } from "../logik/planen.js";

const PFADE = { haken: "M5 12.5l4.5 4.5L19 7.5", links: "M15 5l-7 7 7 7", rechts: "M9 5l7 7-7 7", kreuz: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14", stift: "M4 20l1-4L16.5 4.5l3 3L8 19l-4 1z" };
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

// Ein einzeiliges Feld, das beim Verlassen oder mit Enter übernimmt und sich dann leert.
export function Dazu({ platzhalter, tu, name }) {
  const [text, setText] = useState("");
  // Das Feld steht auch in geführten Abläufen, die selbst ein Formular sind: Enter gilt nur hier.
  const sichere = (e) => { e.preventDefault(); e.stopPropagation(); if (text.trim() && tu(text.trim()) !== false) setText(""); };
  return html`<form class="dazufeld" onSubmit=${sichere}><input class="feld" maxlength="120" autocomplete="off" aria-label=${name ?? platzhalter} placeholder=${platzhalter} value=${text} onInput=${(e) => setText(e.target.value)} onBlur=${sichere} /></form>`;
}

const MONATE_LANG = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
// Ein Monat als Gitter, Montag zuerst. Was in einem Feld steht, bestimmt der Aufrufer: zelle(tag).
export function Monatsblatt({ monat, setMonat, kopf, heute, zelle }) {
  const m = tageImMonat(monat);
  const letzter = monat >= heute.slice(0, 7);
  return html`<div class="monat">
    <div class="monatskopf"><b>${MONATE_LANG[Number(monat.slice(5)) - 1]} ${monat.slice(0, 4)}</b><span>${kopf}</span>
      <button type="button" class="pfeil" aria-label="Voriger Monat" onClick=${() => setMonat(nachbarMonat(monat, -1))}><${Symbol} name="links" /></button>
      <button type="button" class="pfeil" aria-label="Nächster Monat" disabled=${letzter} onClick=${() => setMonat(nachbarMonat(monat, 1))}><${Symbol} name="rechts" /></button></div>
    <div class="monatsgitter">${["M", "D", "M", "D", "F", "S", "S"].map((t, i) => html`<small key=${`t${i}`} aria-hidden="true">${t}</small>`)}
      ${Array.from({ length: m.davor }, (_, i) => html`<span key=${`l${i}`} />`)}${m.tage.map(zelle)}</div>
  </div>`;
}

// Ein Tag im Monat aller Gewohnheiten. anteil null: nichts vorgesehen oder noch nicht dran.
// Sonst füllt sich der Ring, bei 100 % ist der Kreis gelb.
export function Tagesring({ tag, anteil, heute, name }) {
  const voll = anteil != null && anteil >= 1;
  const umfang = 2 * Math.PI * 14;
  return html`<span class=${`tagesring ${voll ? "voll" : ""} ${anteil == null ? "leer" : ""} ${heute ? "ist-heute" : ""}`} role="img" aria-label=${name}>
    ${anteil != null && html`<svg viewBox="0 0 34 34" aria-hidden="true">${voll ? html`<circle class="ganz" cx="17" cy="17" r="15.5" />`
      : html`<circle class="grund" cx="17" cy="17" r="14" /><circle class="teil" cx="17" cy="17" r="14" stroke-dasharray=${`${umfang * anteil} ${umfang}`} transform="rotate(-90 17 17)" />`}</svg>`}
    <i>${Number(tag.slice(8))}</i></span>`;
}
