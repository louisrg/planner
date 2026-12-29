// Alles zu einem Ziel: Zahl, Quartale mit Meilensteinen, nächste Schritte und das ganze Warum.
import { html, useState } from "../preact.js";
import { hake, oeffne, sichereZiel } from "../aktionen.js";
import { lasseRuhen, neuerSchritt, plane, schliesse, setzeMeilensteine, zeige } from "../aktionen-mehr.js";
import { setzeUi } from "../store.js";
import { wochenKey } from "../logik/datum.js";
import { schritteFuer } from "../logik/kalender.js";
import { TIEFE } from "../logik/fragen.js";
import { abstandWort, zielLage } from "../logik/lage.js";
import { QUARTALE, etappeVon, planQuartal, wegVon } from "../logik/rueckblick.js";
import { Balken, Chip, Kaestchen, formatZahl } from "../teile/teile.js";
import { Stand, Wochenziel } from "./ziele.js";

function Dazu({ platzhalter, tu }) {
  const [text, setText] = useState("");
  const sichere = (e) => { e.preventDefault(); if (text.trim() && tu(text.trim()) !== false) setText(""); };
  return html`<form onSubmit=${sichere}><input class="feld" maxlength="120" autocomplete="off" aria-label=${platzhalter} placeholder=${platzhalter} value=${text} onInput=${(e) => setText(e.target.value)} onBlur=${sichere} /></form>`;
}

export function Zielseite({ id, daten, heute }) {
  const z = daten.ziele[id];
  const [nr, setNr] = useState(planQuartal(heute, daten.rueckblicke).nr);
  const [offen, setOffen] = useState(false);
  const q = QUARTALE[nr - 1];
  const l = zielLage(z, Object.values(daten.wochen), heute);
  const steine = z.quartale?.[nr]?.meilensteine ?? [];
  const schritte = schritteFuer(id, daten.aufgaben);
  const woche = wochenKey(heute);
  const antworten = Object.entries(TIEFE).filter(([k]) => z.tiefe?.[k]);
  return html`<section class="zielseite" aria-label=${z.titel}>
    <div class="zielkopf"><button type="button" class="leise" onClick=${schliesse}>Zurück</button>
      <span><button type="button" class="leise" onClick=${() => setzeUi({ zielform: id })}>Bearbeiten</button>
      <button type="button" class="leise" onClick=${() => lasseRuhen(id, !z.ruht) && schliesse()}>${z.ruht ? "Wieder aufnehmen" : "Ruhen lassen"}</button></span></div>
    <h1 class="titel">${z.titel}</h1>
    ${z.warum && html`<p class="unter">${z.warum}</p>`}
    <div class="zweispaltig"><div>
      <${Stand} ziel=${z} wert=${l.ist} />
      <${Balken} anteil=${l.anteil} soll=${l.sollAnteil} etappen=${l.etappenAnteile} />
      <p class="meta">${abstandWort(l, formatZahl) || `Bis ${l.etappe.bis}: ${formatZahl(l.etappe.wert)}`}</p>
      <div class="chips eng quartale">${QUARTALE.map((x) => html`<${Chip} key=${x.nr} an=${x.nr === nr} tu=${() => setNr(x.nr)}>bis ${x.kurz}<//>`)}</div>
      <p class="unter quartalszahl"><b>${formatZahl(etappeVon(z, nr))}</b> ${z.einheit} bis ${q.kurz}</p>
      ${wegVon(z, nr) ? html`<p class="wort">Dein Weg</p><div class="weg"><p>${wegVon(z, nr)}</p><button type="button" class="leise" onClick=${() => zeige({ art: "plan", id, nr })}>Ändern</button></div>`
        : html`<div class="handlung"><button type="button" class="kontur" onClick=${() => zeige({ art: "plan", id, nr })}>Quartal planen</button><span class="meta">5 Fragen, 5 Minuten</span></div>`}
      <ul class="danach steine">${steine.map((m, i) => html`<li key=${m.text} class=${m.erledigt ? "fertig" : ""}><${Kaestchen} an=${m.erledigt} name=${m.text} tu=${() => setzeMeilensteine(z, nr, steine.map((x, j) => (j === i ? { ...x, erledigt: !x.erledigt } : x)))} />
        <span class="was">${m.text}</span><button type="button" class="leise" aria-label=${`${m.text} entfernen`} onClick=${() => setzeMeilensteine(z, nr, steine.filter((x) => x !== m))}>Weg</button></li>`)}</ul>
      ${steine.length < 3 && html`<${Dazu} key=${nr} platzhalter="+ Meilenstein" tu=${(text) => setzeMeilensteine(z, nr, [...steine, { text, erledigt: false }])} />`}
    </div><div>
      <${Wochenziel} ziel=${z} woche=${woche} eintrag=${daten.wochen[woche]?.ziele?.find((x) => x.zielId === id)} />
      <p class="wort">Nächste Schritte</p>
      <ul class="danach steine">${schritte.map((a) => html`<li key=${a.id}><${Kaestchen} an=${false} name=${a.titel} tu=${() => hake(a.id)} /><button type="button" class="was" onClick=${() => oeffne({ art: "aufgabe", id: a.id })}>${a.titel}</button><button type="button" class="leise" onClick=${() => plane({ schritt: a })}>Einplanen</button></li>`)}</ul>
      <${Dazu} platzhalter="+ Schritt" tu=${(titel) => neuerSchritt(id, titel)} />
      ${z.wenn && z.dann && html`<p class="wort">Wenn es schwer wird</p><p>Wenn ${z.wenn}, dann ${z.dann}.</p>`}
      <p class="wort">An schlechten Tagen, 10 Minuten</p>${z.klein ? html`<p>${z.klein}</p>` : html`<${Dazu} platzhalter="+ Was immer geht" tu=${(klein) => sichereZiel(id, { klein })} />`}
      ${antworten.length > 0 && html`<button type="button" class="leise" aria-expanded=${offen ? "true" : "false"} onClick=${() => setOffen(!offen)}>${offen ? "Antworten zuklappen" : "Dein ganzes Warum lesen"}</button>
        ${offen && html`<dl class="lesen">${antworten.map(([k, f]) => html`<div key=${k}><dt>${f}</dt><dd>${z.tiefe[k]}</dd></div>`)}</dl><button type="button" class="leise" onClick=${() => zeige({ art: "tiefe", id })}>Antworten ändern</button>`}`}
      ${!z.tiefe?.fertig && html`<div class="handlung"><button type="button" class="kontur" onClick=${() => zeige({ art: "tiefe", id })}>Warum vertiefen</button><span class="meta">7 Fragen, 10 Minuten</span></div>`}
    </div></div>
  </section>`;
}
