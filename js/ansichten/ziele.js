// Die Ziele auf einer Seite, in der Reihenfolge, in der sie im Alltag zählen: erst die Woche, dann das Quartal, dann das Jahr.
import { html, useState } from "../preact.js";
import { lasseRuhen, zeige } from "../aktionen-mehr.js";
import { hake, oeffne, sichereZiel } from "../aktionen.js";
import { hakeQuartalsziel, loescheQuartalsziel, neuesQuartalsziel, neuesTodo } from "../aktionen-planen.js";
import { setzeUi, zeigeAnsicht } from "../store.js";
import { formatKurz, formatSpanne, formatUhr, wochenKey } from "../logik/datum.js";
import { BEREICHE, BEREICH_NAMEN, abstandWort, zielLage } from "../logik/lage.js";
import { JE_BEREICH, aufgabenDerWoche, jahresziele, quartalszieleIm, traeger } from "../logik/planen.js";
import { QUARTALE, planQuartal, quartalsWoche } from "../logik/rueckblick.js";
import { Balken, Chip, Dazu, Kaestchen, Symbol, formatZahl, zahlAusText } from "../teile/teile.js";

// Die große Zahl. Bei "selbst eintragen" wird sie beim Anklicken zum Feld.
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

// Alles, was diese Woche zu tun ist, zum Abhaken. Das Erledigte liegt zusammengeklappt darunter, damit die Liste kurz bleibt.
function Woche({ daten, heute }) {
  const [mitErledigten, setMit] = useState(false);
  const laufend = wochenKey(heute);
  const aufgaben = aufgabenDerWoche(laufend, laufend, daten.aufgaben);
  const offene = aufgaben.filter((a) => a.status === "offen");
  const fertige = aufgaben.filter((a) => a.status !== "offen");
  const wann = (a) => (a.datum ? `${a.datum === heute ? "Heute" : formatKurz(a.datum).slice(0, 2)} ${formatUhr(a.von ?? 0).replace(/^0/, "")}` : "ohne Zeit");
  const zeile = (a) => html`<li key=${a.id} class=${a.status === "erledigt" ? "fertig" : ""}><${Kaestchen} an=${a.status === "erledigt"} name=${a.titel} tu=${() => hake(a.id)} />
    <button type="button" class="was" onClick=${() => oeffne({ art: "aufgabe", id: a.id })}>${a.wichtig && a.status === "offen" ? html`<span class="marker">${a.titel}</span>` : a.titel}</button><small>${wann(a)}</small></li>`;
  return html`<div class="wochenteil">
    <h1 class="titel">Diese Woche</h1>
    <p class="meta untertitel">${aufgaben.length ? `${fertige.length} von ${aufgaben.length} erledigt` : formatSpanne(laufend)}</p>
    <ul class="danach steine">${offene.map(zeile)}</ul>
    <${Dazu} platzhalter=${aufgaben.length ? "Noch ein To-do für diese Woche" : "Ein To-do für diese Woche"} tu=${(text) => neuesTodo(text, laufend)} />
    ${fertige.length > 0 && html`<button type="button" class="leise" aria-expanded=${mitErledigten ? "true" : "false"} onClick=${() => setMit(!mitErledigten)}>${fertige.length} erledigt${mitErledigten ? ", einklappen" : ", zeigen"}</button>`}
    ${mitErledigten && html`<ul class="danach steine">${fertige.map(zeile)}</ul>`}
  </div>`;
}

// Die Ziele eines Quartals in den drei Bereichen: abhaken, entfernen, direkt hineinschreiben.
// Steht auf der Seite „Ziele" und im Quartalsrückblick.
export const Quartalsliste = ({ nr, daten }) => BEREICHE.map((bereich) => {
  const ziele = quartalszieleIm(daten.ziele, bereich, nr);
  return html`<div class="bereich" key=${bereich}><p class="wort">${BEREICH_NAMEN[bereich]}</p>
    <ul class="danach steine">${ziele.map((q) => html`<li key=${`${q.zielId}-${q.index}-${q.text}`} class=${q.erledigt ? "fertig" : ""}>
      <${Kaestchen} an=${q.erledigt} name=${q.text} tu=${() => hakeQuartalsziel(q)} /><span class="was">${q.text}</span>
      <button type="button" class="entfernen" aria-label=${`${q.text} entfernen`} onClick=${() => loescheQuartalsziel(q)}><${Symbol} name="kreuz" /></button></li>`)}</ul>
    ${ziele.length < JE_BEREICH && html`<${Dazu} key=${`${bereich}-${nr}`} name=${`Ziel für ${BEREICH_NAMEN[bereich]}, Quartal ${nr}`} platzhalter=${ziele.length ? "Noch ein Ziel" : "Ziel für dieses Quartal"} tu=${(text) => neuesQuartalsziel(bereich, nr, text)} />`}
  </div>`;
});

function Quartal({ daten, heute }) {
  const laufendes = planQuartal(heute, daten.rueckblicke).nr;
  const [gewaehlt, setGewaehlt] = useState(null);
  const nr = gewaehlt ?? laufendes;
  const s = quartalsWoche(heute);
  const alle = BEREICHE.flatMap((b) => quartalszieleIm(daten.ziele, b, nr));
  return html`<div class="quartalsteil">
    <div class="teilkopf"><h2 class="teiltitel">Quartal ${nr}</h2>
      <div class="chips eng">${QUARTALE.map((q) => html`<${Chip} key=${q.nr} an=${q.nr === nr} tu=${() => setGewaehlt(q.nr)}>Q${q.nr}<//>`)}</div></div>
    <p class="meta untertitel">${alle.length ? `${alle.filter((q) => q.erledigt).length} von ${alle.length} erreicht` : "noch keine Ziele"}${nr === s.nr && s.woche > 0 ? `, Woche ${s.woche} von ${s.von}` : `, bis ${QUARTALE[nr - 1].kurz}`}</p>
    ${nr === s.nr && s.woche > 0 && html`<i class="kette" aria-hidden="true">${s.wochen.map((w, i) => html`<b key=${w} class=${i + 1 < s.woche ? "an" : i + 1 === s.woche ? "laufend" : ""} />`)}</i>`}
    <${Quartalsliste} nr=${nr} daten=${daten} />
  </div>`;
}

// Die Jahresziele mit Zahl und Balken. Ein Ziel, das nur Quartalsziele trägt, ist noch kein Jahresziel.
function Jahr({ daten, heute }) {
  const wochen = Object.values(daten.wochen);
  const ruhende = Object.values(daten.ziele).filter((z) => z.ruht);
  return html`<div class="jahresteil">
    <h2 class="teiltitel">2027</h2>
    ${BEREICHE.map((bereich) => {
      const ziele = jahresziele(daten.ziele, bereich);
      return html`<div class="bereich" key=${bereich}><p class="wort">${BEREICH_NAMEN[bereich]}</p>
        ${ziele.map((z) => { const l = zielLage(z, wochen, heute);
          return html`<div class="jahresziel" key=${z.id}>
            <div class="zielzeile"><b class="zieltitel">${z.titel}</b><button type="button" class="leise" aria-label=${`${z.titel} ändern`} onClick=${() => setzeUi({ zielform: z.id })}>Ändern</button></div>
            <${Stand} ziel=${z} wert=${l.ist} /><${Balken} anteil=${l.anteil} soll=${l.sollAnteil} />
            ${abstandWort(l, formatZahl) && html`<p class="meta">${abstandWort(l, formatZahl)}</p>`}</div>`; })}
        ${!ziele.length && html`<div class="zielzeile"><span class="grau">Noch kein Jahresziel.</span>
          <button type="button" class="kontur" aria-label=${`Jahresziel für ${BEREICH_NAMEN[bereich]} setzen`} onClick=${() => setzeUi({ zielform: traeger(daten.ziele, bereich)?.id ?? `neu:${bereich}` })}>Jahresziel setzen</button></div>`}
      </div>`;
    })}
    ${ruhende.map((z) => html`<p class="meta ruht" key=${z.id}>${z.titel} ruht. <button type="button" class="leise" onClick=${() => lasseRuhen(z.id, false)}>Wieder aufnehmen</button></p>`)}
    <div class="fuss"><button type="button" class="leise" onClick=${() => zeige({ art: "jahresplan" })}>Jahresplanung</button>
      <button type="button" class="leise" onClick=${() => zeigeAnsicht("mehr")}>Einstellungen</button></div>
  </div>`;
}

export function Ziele({ daten, heute }) {
  return html`<section class="ziele" aria-label="Ziele">
    <${Woche} daten=${daten} heute=${heute} />
    <div class="zieleweiter"><${Quartal} daten=${daten} heute=${heute} /><${Jahr} daten=${daten} heute=${heute} /></div>
  </section>`;
}
