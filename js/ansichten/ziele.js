import { html, useState } from "../preact.js";
import { plane, zeige } from "../aktionen-mehr.js";
import { oeffne, setzeWochenziel, sichereZiel } from "../aktionen.js";
import { setzeUi, zeigeAnsicht } from "../store.js";
import { formatKurz, formatUhr, wochenKey } from "../logik/datum.js";
import { naechsteFuer } from "../logik/kalender.js";
import { BEREICHE, abstandWort, aktiveZiele, zielLage } from "../logik/lage.js";
import { planQuartal, quartalsWoche, wegVon } from "../logik/rueckblick.js";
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

export function Wochenziel({ ziel, woche, eintrag }) {
  const [text, setText] = useState(null);
  const sichere = (e) => { e.preventDefault(); if (text != null) setzeWochenziel(woche, ziel.id, { text: text.trim() }); setText(null); };
  return html`<div class="diese"><span>Diese Woche</span><form onSubmit=${sichere}>
    ${eintrag && text == null && html`<${Kaestchen} an=${eintrag.erledigt} name=${eintrag.text} tu=${() => setzeWochenziel(woche, ziel.id, { erledigt: !eintrag.erledigt })} />`}
    ${eintrag && text == null ? html`<button type="button" class=${eintrag.erledigt ? "durch" : ""} onClick=${() => setText(eintrag.text)}>${eintrag.text}</button>`
      : html`<input class="feld" maxlength="120" autocomplete="off" placeholder="Was schaffst du dafür?" aria-label=${`Diese Woche für ${ziel.titel}`} value=${text ?? ""} ref=${(el) => el && eintrag && document.activeElement !== el && el.focus()}
        onInput=${(e) => setText(e.target.value)} onBlur=${sichere} />`}
  </form></div>`;
}

// Was als Nächstes für das Ziel im Kalender steht. Ohne Termin der vorgemerkte Schritt, mit "Einplanen".
function AlsNaechstes({ ziel, daten, heute }) {
  const a = naechsteFuer(ziel.id, daten.aufgaben, heute);
  const wort = a?.datum && (a.datum === heute ? "Heute" : formatKurz(a.datum));
  return html`<div class="naechstes"><span>Als Nächstes</span>${a?.datum
    ? html`<button type="button" onClick=${() => oeffne({ art: "aufgabe", id: a.id })}>${a.titel}<small>${wort}, ${formatUhr(a.von).replace(/^0/, "")}</small></button>`
    : html`<button type="button" onClick=${() => plane({ schritt: a, zielId: ziel.id })}>${a?.titel ?? "Noch nichts geplant"}<small class="link">Einplanen</small></button>`}</div>`;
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
      const eintrag = daten.wochen[woche]?.ziele?.find((x) => x.zielId === z.id);
      // Am Handy nur, was man auf einen Blick braucht. Alles andere steht auf der Zielseite.
      if (schmal) return html`<li key=${z.id}><button type="button" class="kompakt" onClick=${() => setzeUi({ ziel: z.id })}>
        <span class="zieltitel">${z.titel}</span><span class="kurzstand"><b>${formatZahl(l.ist)}</b> von ${formatZahl(z.ziel)}</span>
        <${Balken} anteil=${l.anteil} soll=${l.sollAnteil} />${eintrag && html`<span class=${`meta ${eintrag.erledigt ? "durch" : ""}`}>${eintrag.text}</span>`}</button></li>`;
      return html`<li key=${z.id}>
        <${Stand} ziel=${z} wert=${l.ist} />
        <div class="mitte">
          <button type="button" class="zieltitel" onClick=${() => setzeUi({ ziel: z.id })}>${z.titel}</button>
          ${wegVon(z, nr) ? html`<p class="weg">Dein Weg: ${wegVon(z, nr)}</p>` : html`<p>${z.warum} <button type="button" class="leise" onClick=${() => zeige({ art: "plan", id: z.id, nr })}>Quartal planen</button></p>`}
          <${Balken} anteil=${l.anteil} soll=${l.sollAnteil} etappen=${l.etappenAnteile} />
          <p class="meta">${abstandWort(l, formatZahl)} Bis ${l.etappe.bis}: ${formatZahl(l.etappe.wert)}${l.etappe.name === "Etappe" ? `, bis 31.12.: ${formatZahl(z.ziel)}` : ""}</p>
        </div>
        <div><${Wochenziel} ziel=${z} woche=${woche} eintrag=${eintrag} /><${AlsNaechstes} ziel=${z} daten=${daten} heute=${heute} /></div>
      </li>`;
    })}</ul>
    ${ruhende.map((z) => html`<button type="button" class="leise ruht" key=${z.id} onClick=${() => setzeUi({ ziel: z.id })}>${z.titel} ruht</button>`)}
    <div class="fuss">${platz && html`<button type="button" class="leise" onClick=${() => setzeUi({ zielform: "neu" })}>+ Ziel</button>`}
      ${Object.keys(daten.gewohnheiten).length < HOECHSTENS && html`<button type="button" class="leise" onClick=${() => zeige({ art: "gewohnheit", id: "neu" })}>+ Gewohnheit</button>`}
      <button type="button" class="leise" onClick=${() => zeigeAnsicht("mehr")}>Einstellungen</button></div>
  </section>`;
}
