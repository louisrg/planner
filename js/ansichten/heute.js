import { html, useState } from "../preact.js";
import { hake, macheRueckgaengig, oeffne, oeffneKeinBock, oeffneNeu, ordne, setzeHandyzeit, starteTimer } from "../aktionen.js";
import { setzeUi, zeigeAnsicht } from "../store.js";
import { dauerAusText, formatDauer, formatLang, formatUhr, plusTage } from "../logik/datum.js";
import { aufgabenDesTages } from "../logik/kalender.js";
import { fokusMin } from "../logik/rechnen.js";
import { Raster } from "../teile/raster.js";
import { Kaestchen } from "../teile/teile.js";

const kurz = (m) => formatUhr(m).replace(/^0/, "");
const DANACH = 4;                               // mehr steht im Kalender

function Jetzt({ a }) {
  return html`<div class="jetztteil">
    <button type="button" class="gross" onClick=${() => oeffne(a)}><span class="marker">${a.titel}</span></button>
    <p class="unter">${kurz(a.von)}–${kurz(a.von + a.dauerMin)}${a.handgriff ? `. ${a.handgriff}` : ""}</p>
    <div class="handlung">
      <button type="button" class="knopf" onClick=${() => starteTimer(a.id)}>Start</button>
      <button type="button" class="leise" onClick=${() => oeffneKeinBock(a.id)}>Kein Bock</button>
    </div>
  </div>`;
}

function Handyzeit({ gestern }) {
  const [text, setText] = useState("");
  const [falsch, setFalsch] = useState(false);
  const sichere = (e) => {
    e.preventDefault();
    const min = dauerAusText(text);
    if (min == null) setFalsch(Boolean(text)); else setzeHandyzeit(gestern, min);
  };
  return html`<form class="hinweis" onSubmit=${sichere}>
    <label for="handy">Handyzeit gestern?</label>
    <input id="handy" class="feld kurz" type="text" inputmode="text" autocomplete="off" placeholder="3:40" aria-invalid=${falsch ? "true" : "false"} value=${text}
      onInput=${(e) => { setText(e.target.value); setFalsch(false); }} onBlur=${sichere} />
  </form>`;
}

export function Heute({ daten, schmal, heute, jetztMin, jetztId, klemmt }) {
  const liste = aufgabenDesTages(heute, daten.aufgaben);
  const jetzt = daten.aufgaben[jetztId];
  const rest = liste.filter((a) => a !== jetzt);
  const offen = rest.filter((a) => a.status === "offen");
  const gezeigt = [...rest.filter((a) => a.status !== "offen"), ...offen].slice(offen.length < DANACH ? -DANACH : rest.length - offen.length).slice(0, DANACH)
    .sort((a, b) => a.von - b.von);
  const gestern = plusTage(heute, -1);
  const morgen = plusTage(heute, 1);
  const fokus = fokusMin(daten.tage[heute]);
  const handyFehlt = daten.tage[gestern]?.handyMin == null && heute > daten.profil.eingerichtetAm;
  const planeMorgen = () => { setzeUi({ gezeigterTag: morgen }); zeigeAnsicht("kalender"); };

  return html`<section class="heute" aria-label="Heute">
    <div class="links">
      <h1 class="titel">${formatLang(heute)}</h1>
      ${jetzt ? html`<${Jetzt} a=${jetzt} />` : html`<div class="jetztteil">
        <p class="gross">${liste.length ? "Erledigt." : "Heute ist nichts geplant."}</p>
        ${liste.length > 0 && fokus > 0 && html`<p class="unter">${formatDauer(fokus)} Fokus.</p>`}
        <div class="handlung">${liste.length && !aufgabenDesTages(morgen, daten.aufgaben).length
          ? html`<button type="button" class="knopf" onClick=${planeMorgen}>Morgen planen</button>`
          : !liste.length && html`<button type="button" class="knopf" onClick=${() => oeffneNeu()}>Planen</button>`}</div>
      </div>`}
      <ul class="danach">
        ${gezeigt.map((a) => html`<li key=${a.id} class=${a.status === "erledigt" ? "fertig" : ""}>
          <${Kaestchen} an=${a.status === "erledigt"} name=${a.titel} tu=${() => hake(a.id)} />
          <span class="wann">${kurz(a.von)}</span><button type="button" class="was" onClick=${() => oeffne(a)}>${a.titel}</button></li>`)}
      </ul>
      ${rest.length > gezeigt.length && html`<button type="button" class="leise" onClick=${() => zeigeAnsicht("kalender")}>${rest.length - gezeigt.length} weitere im Kalender</button>`}
      ${liste.length > 0 && html`<button type="button" class="leise dazu" onClick=${() => oeffneNeu()}>+ Aufgabe</button>`}
      <div class="unten">${klemmt > 0
        ? html`<div class="hinweis"><span>${klemmt === 1 ? "1 Aufgabe passt" : `${klemmt} Aufgaben passen`} so nicht mehr.</span><button type="button" class="kontur" onClick=${ordne}>Neu anordnen</button></div>`
        : daten.ui.zurueck ? html`<div class="hinweis" role="status"><span>${daten.ui.zurueck.text}</span><button type="button" class="leise" onClick=${macheRueckgaengig}>Rückgängig</button></div>`
        : handyFehlt && html`<${Handyzeit} gestern=${gestern} />`}</div>
    </div>
    ${!schmal && html`<div class="rechts"><${Raster} tage=${[heute]} daten=${daten} entwurf=${daten.ui.entwurf} heute=${heute} jetztMin=${jetztMin} jetztId=${jetztId} kopf=${false} /></div>`}
  </section>`;
}
