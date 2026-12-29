import { html, useState } from "../preact.js";
import { neuerSchritt, plane, setzeMeilensteine, zeige } from "../aktionen-mehr.js";
import { hake, oeffne, sichereZiel } from "../aktionen.js";
import { setzeUi, zeigeAnsicht } from "../store.js";
import { formatKurz, formatUhr, wochenKey } from "../logik/datum.js";
import { wochenTodos } from "../logik/kalender.js";
import { BEREICHE, BEREICH_NAMEN, abstandWort, aktiveZiele, zielLage } from "../logik/lage.js";
import { QUARTALE, planQuartal, quartalsWoche, quartalsziele } from "../logik/rueckblick.js";
import { HOECHSTENS } from "../logik/gewohnheit.js";
import { Balken, Kaestchen, formatZahl, zahlAusText } from "../teile/teile.js";

// Die große Zahl. Bei "selbst eintragen" wird sie beim Antippen zum Feld.
export function Stand({ ziel, wert }) {
  const [text, setText] = useState(null);
  const sichere = (e) => {
    e.preventDefault();
    const neu = zahlAusText(text ?? "");
    if (neu != null && neu !== wert) sichereZiel(ziel.id, { aktuell: neu });
    setText(null);
  };
  const von = html`<span>von ${formatZahl(ziel.ziel)} ${ziel.einheit}</span>`;
  if (text != null) return html`<form class="stand" onSubmit=${sichere}><input class="zahlfeld" inputmode="decimal" aria-label=${ziel.einheit} value=${text} ref=${(el) => el && document.activeElement !== el && el.focus()}
    onInput=${(e) => setText(e.target.value)} onBlur=${sichere} />${von}</form>`;
  return ziel.zaehlweise === "aufgaben" ? html`<div class="stand"><b>${formatZahl(wert)}</b>${von}</div>`
    : html`<button type="button" class="stand" aria-label=${`${formatZahl(wert)} ${ziel.einheit}, ändern`} onClick=${() => setText(formatZahl(wert))}><b>${formatZahl(wert)}</b>${von}</button>`;
}

const ZEIGEN = 4;
// Die To-dos der Woche für ein Ziel: abhaken, einplanen, eins dazuschreiben.
export function Wochenliste({ ziel, woche, daten }) {
  const [text, setText] = useState("");
  const todos = wochenTodos(ziel.id, woche, daten.aufgaben);
  // Hier steht nur, was noch offen ist. Erledigtes zählt oben mit.
  const offene = todos.filter((a) => a.status === "offen");
  const sichere = (e) => { e.preventDefault(); if (text.trim() && neuerSchritt(ziel.id, text.trim()) !== false) setText(""); };
  return html`<div class="diese"><span>Diese Woche${todos.length ? `, ${todos.filter((a) => a.status === "erledigt").length} von ${todos.length}` : ""}</span>
    <ul class="danach steine">${offene.slice(0, ZEIGEN).map((a) => html`<li key=${a.id}><${Kaestchen} an=${a.status === "erledigt"} name=${a.titel} tu=${() => hake(a.id)} />
      <button type="button" class="was" onClick=${() => oeffne({ art: "aufgabe", id: a.id })}>${a.titel}</button>
      ${a.datum ? html`<small>${formatKurz(a.datum)}${a.von != null ? ` ${formatUhr(a.von).replace(/^0/, "")}` : ""}</small>` : html`<button type="button" class="leise" onClick=${() => plane({ schritt: a })}>Einplanen</button>`}</li>`)}</ul>
    ${offene.length > ZEIGEN && html`<p class="meta">und ${offene.length - ZEIGEN} weitere im Kalender</p>`}
    <form onSubmit=${sichere}><input class="feld" maxlength="120" autocomplete="off" placeholder="+ To-do" aria-label=${`To-do für ${ziel.titel}`} value=${text} onInput=${(e) => setText(e.target.value)} onBlur=${sichere} /></form></div>`;
}

// Wo er im Quartal steht: ein Kästchen je Woche.
function Quartalsstand({ heute }) {
  const s = quartalsWoche(heute);
  return html`<div class="quartalsstand"><span>${s.woche ? `Quartal ${s.nr}, Woche ${s.woche} von ${s.von}` : "Quartal 1 beginnt am 4. Januar"}</span>
    <i class="kette" aria-hidden="true">${s.wochen.map((w, i) => html`<b key=${w} class=${i + 1 < s.woche ? "an" : i + 1 === s.woche ? "laufend" : ""} />`)}</i></div>`;
}

export function Ziele({ daten, schmal, heute }) {
  const ziele = aktiveZiele(daten.ziele);
  const ruhende = Object.values(daten.ziele).filter((z) => z.ruht);
  const wochen = Object.values(daten.wochen);
  const woche = wochenKey(heute);
  const { nr } = planQuartal(heute, daten.rueckblicke);
  const platz = BEREICHE.some((b) => ziele.filter((z) => z.bereich === b).length < 2);
  return html`<section class="ziele" aria-label="Ziele">
    <header><h1 class="titel">2027</h1><${Quartalsstand} heute=${heute} /></header>
    <ul>${ziele.map((z) => {
      const l = zielLage(z, wochen, heute);
      const todos = wochenTodos(z.id, woche, daten.aufgaben);
      const steine = quartalsziele(z, nr);
      // Am Handy nur, was man auf einen Blick braucht. Alles andere steht auf der Zielseite.
      if (schmal) return html`<li key=${z.id}><button type="button" class="kompakt" onClick=${() => setzeUi({ ziel: z.id })}>
        <span class="zieltitel">${z.titel}</span><span class="kurzstand"><b>${formatZahl(l.ist)}</b> von ${formatZahl(z.ziel)}</span>
        <${Balken} anteil=${l.anteil} soll=${l.sollAnteil} />${todos.length > 0 && html`<span class="meta">Diese Woche ${todos.filter((a) => a.status === "erledigt").length} von ${todos.length}</span>`}</button></li>`;
      return html`<li key=${z.id}>
        <${Stand} ziel=${z} wert=${l.ist} />
        <div class="mitte">
          <span class="meta">${BEREICH_NAMEN[z.bereich]}</span>
          <button type="button" class="zieltitel" onClick=${() => setzeUi({ ziel: z.id })}>${z.titel}</button>
          ${steine.length ? html`<ul class="danach steine quartalsziele" aria-label=${`Bis ${QUARTALE[nr - 1].kurz}`}>${steine.map((m, i) => html`<li key=${m.text} class=${m.erledigt ? "fertig" : ""}>
            <${Kaestchen} an=${m.erledigt} name=${m.text} tu=${() => setzeMeilensteine(z, nr, steine.map((x, j) => (j === i ? { ...x, erledigt: !x.erledigt } : x)))} /><span class="was">${m.text}</span><small>bis ${QUARTALE[nr - 1].kurz}</small></li>`)}</ul>`
            : html`<p>${z.warum} <button type="button" class="leise" onClick=${() => zeige({ art: "plan", id: z.id, nr })}>Quartalsziele setzen</button></p>`}
          <${Balken} anteil=${l.anteil} soll=${l.sollAnteil} etappen=${l.etappenAnteile} />
          <p class="meta">${abstandWort(l, formatZahl)} Bis ${l.etappe.bis}: ${formatZahl(l.etappe.wert)}${l.etappe.name === "Etappe" ? `, bis 31.12.: ${formatZahl(z.ziel)}` : ""}</p>
        </div>
        <div><${Wochenliste} ziel=${z} woche=${woche} daten=${daten} /></div>
      </li>`;
    })}</ul>
    ${ruhende.map((z) => html`<button type="button" class="leise ruht" key=${z.id} onClick=${() => setzeUi({ ziel: z.id })}>${z.titel} ruht</button>`)}
    <div class="fuss">${platz && html`<button type="button" class="leise" onClick=${() => setzeUi({ zielform: "neu" })}>+ Ziel</button>`}
      ${Object.keys(daten.gewohnheiten).length < HOECHSTENS && html`<button type="button" class="leise" onClick=${() => zeige({ art: "gewohnheit", id: "neu" })}>+ Gewohnheit</button>`}
      <button type="button" class="leise" onClick=${() => zeigeAnsicht("mehr")}>Einstellungen</button></div>
  </section>`;
}
