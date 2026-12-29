// Was als Nächstes dran ist, die Jahresplanung und alles, was schon geschrieben ist.
import { html } from "../preact.js";
import { schliesse, ueberspringe, zeige } from "../aktionen-mehr.js";
import { formatSpanne, formatTag, plusTage, tageDerWoche, wochenKey, wochenNummer } from "../logik/datum.js";
import { JAHR, LEBEN, QUARTAL, WOCHE } from "../logik/fragen.js";
import { QUARTALE, planQuartal, planStand, quartalAm, quartalFaellig, wocheFaellig, wocheMachbar } from "../logik/rueckblick.js";
import { Teile, jahresplanStand } from "../ablaeufe/jahr.js";
import { wochenZeilen } from "../ablaeufe/woche.js";
import { quartalsZahlen } from "../ablaeufe/quartal.js";
import { Zahlen } from "../ablaeufe/gefuehrt.js";
import { aktiveZiele, leiste } from "../logik/lage.js";
import { Monatsachse } from "../teile/teile.js";

const wochenName = (w) => `Woche ${wochenNummer(w)}`;
const quartalsName = (id) => `Quartal ${id.slice(-1)}`;

// Das ganze Jahr als Reihe: dunkel sind die Wochen mit Rückblick, ein Tipp öffnet ihn.
function Wochenreihe({ daten, heute }) {
  const wochen = leiste("2027-01-04", heute).map((w) => w.woche);
  const laufend = wochenKey(heute);
  return html`<div class="wochenreihe"><p class="wort">Wochen mit Rückblick</p><div class="reihe-wochen">${wochen.map((w) => { const r = daten.rueckblicke[w]; const da = r?.am && !r.uebersprungen;
    return da ? html`<button type="button" key=${w} class="an" title=${`${wochenName(w)}, ${formatSpanne(w)}`} aria-label=${`${wochenName(w)} lesen`} onClick=${() => zeige({ art: "lesen", id: w })} />`
      : html`<span key=${w} class=${w === laufend ? "laufend" : ""} title=${`${wochenName(w)}, ${formatSpanne(w)}`} />`; })}</div><${Monatsachse} wochen=${wochen} /></div>`;
}

export function Rueckblick({ daten, schmal, heute }) {
  const lage = { heute, profil: daten.profil, rueckblicke: daten.rueckblicke, wochen: daten.wochen };
  const machbar = wocheMachbar(lage);
  const quartal = quartalFaellig(lage);
  const faellig = quartal ? "quartal" : wocheFaellig(lage) ? "woche" : null;
  const plan = jahresplanStand(daten);
  const planOffen = plan.fertig < plan.von;
  const planQ = planQuartal(heute, daten.rueckblicke);
  const wege = planStand(aktiveZiele(daten.ziele), planQ.nr);
  const wegeOffen = !quartal && wege.offen.length > 0;
  const angefangen = (id) => daten.rueckblicke[id] && !daten.rueckblicke[id].am;
  const naechsterSonntag = tageDerWoche(wochenKey(heute))[6];
  const naechstesQ = quartalAm(heute);
  const fertige = Object.values(daten.rueckblicke).filter((r) => r.am && !r.uebersprungen && r.art !== "jahr").sort((a, b) => (a.am < b.am ? 1 : -1));
  const knopf = (gelb, wort, tu) => html`<button type="button" class=${gelb ? "knopf" : "kontur"} onClick=${tu}>${wort}</button>`;
  const vorsatz = !schmal && fertige.find((r) => r.art === "woche" && r.antworten.anders);
  const gezeigt = schmal ? fertige : fertige.slice(0, vorsatz ? 4 : 6);
  const start = (id) => (angefangen(id) ? "Weiter" : "Anfangen");

  return html`<section class="rueckblick" aria-label="Rückblick">
    <h1 class="titel">Rückblick</h1>
    <div class="zweispaltig"><div>
    <ul class="dran">
      <li><div><b>Woche</b><p>${machbar ? `${formatSpanne(machbar)}, etwa 10 Minuten` : `wieder ab ${formatTag(naechsterSonntag > heute ? plusTage(naechsterSonntag, -2) : plusTage(naechsterSonntag, 5))}`}</p></div>
        ${machbar && html`<div class="handlung">${faellig === "woche" && html`<button type="button" class="leise" onClick=${() => ueberspringe(machbar, "woche")}>Überspringen</button>`}${knopf(faellig === "woche", start(machbar), () => zeige({ art: "woche", id: machbar }))}</div>`}</li>
      <li><div><b>Quartal ${quartal?.nr ?? planQ.nr}</b><p>${quartal ? "Rückblick, etwa 30 Minuten" : wegeOffen ? `Plan bis ${planQ.kurz} für ${wege.fertig} von ${wege.von} Zielen` : `Rückblick ab ${formatTag(plusTage(naechstesQ.bis, -6))}`}</p></div>
        ${wegeOffen && html`<div class="handlung">${knopf(!faellig, wege.fertig ? "Weiter planen" : "Quartal planen", () => zeige({ art: "plan", id: wege.offen[0].id, nr: planQ.nr }))}</div>`}
        ${quartal && html`<div class="handlung"><button type="button" class="leise" onClick=${() => ueberspringe(quartal.id, "quartal")}>Überspringen</button>${knopf(true, start(quartal.id), () => zeige({ art: "quartal", id: quartal.id }))}</div>`}</li>
      <li><div><b>Jahr 2027</b><p>${planOffen ? `${plan.fertig} von ${plan.von} Teilen fertig` : "geplant"}</p></div>
        <div class="handlung">${planOffen ? knopf(!faellig && !wegeOffen, plan.fertig ? "Weiter planen" : "Jahr planen", () => zeige({ art: "jahresplan" })) : knopf(false, "Ansehen", () => zeige({ art: "lesen", id: "2027" }))}</div></li>
    </ul>
    </div><div>
    ${vorsatz && html`<p class="wort">Das wolltest du anders machen</p><p class="vorsatz">${vorsatz.antworten.anders}</p>`}
    ${fertige.length > 0 ? html`<p class="wort">Zum Nachlesen</p><ul class="fertige">${gezeigt.map((r) => html`<li key=${r.id}><button type="button" onClick=${() => zeige({ art: "lesen", id: r.id })}><b>${r.art === "woche" ? wochenName(r.id) : quartalsName(r.id)}</b>
      <span>${(r.art === "woche" ? r.antworten.gut || r.antworten.anders : r.antworten.fokus || r.antworten.stolz) || (r.art === "woche" ? formatSpanne(r.id) : "")}</span></button></li>`)}</ul>` : !schmal && html`<p class="wort">${planOffen ? "Was zur Jahresplanung gehört" : "Dein Jahr 2027"}</p><${Teile} daten=${daten} />`}
    </div></div>
    ${!schmal && html`<${Wochenreihe} daten=${daten} heute=${heute} />`}
  </section>`;
}

export function Lesen({ id, daten }) {
  const r = daten.rueckblicke[id];
  const a = r?.antworten ?? {};
  const paare = (fragen, praefix = "") => Object.entries(fragen).map(([k, f]) => [f, a[praefix + k]]).filter(([, t]) => typeof t === "string" && t.trim());
  const liste = (p) => html`<dl class="lesen">${p.map(([f, t]) => html`<div key=${f}><dt>${f}</dt><dd>${t}</dd></div>`)}</dl>`;
  if (id === "2027") {
    const noten = a.stand_noten ?? {};
    return html`<section class="ablauf" aria-label="Jahresplanung lesen"><h1 class="titel">Dein Jahr 2027</h1>
      ${Object.values(noten).length > 0 && html`<${Zahlen} zeilen=${LEBEN.filter(([n]) => noten[n]).map(([n, wort]) => [wort, noten[n], "von 10"])} />`}
      ${liste(Object.entries(JAHR).flatMap(([teil, { fragen }]) => paare(fragen, `${teil}_`)))}
      <div class="fuss"><button type="button" class="leise" onClick=${schliesse}>Zurück</button><button type="button" class="kontur" onClick=${() => zeige({ art: "jahresplan" })}>Ändern</button></div></section>`;
  }
  const woche = r.art === "woche";
  const b = woche ? wochenZeilen(daten.wochen[id]?.bilanz, daten.gewohnheiten, id) : quartalsZahlen(QUARTALE.find((q) => q.id === id), daten);
  const antworten = woche ? paare(WOCHE).concat(a.bremse ? [[WOCHE.bremse, [a.bremse, a.bremseText].filter(Boolean).join(". ")]] : []) : paare(QUARTAL);
  return html`<section class="ablauf" aria-label="Rückblick lesen"><h1 class="titel">${woche ? wochenName(id) : quartalsName(id)}</h1>
    ${woche && html`<p class="unter">${formatSpanne(id)}</p>`}
    <${Zahlen} zeilen=${b} />${liste([...new Map(antworten)])}
    <div class="fuss"><button type="button" class="leise" onClick=${schliesse}>Zurück</button></div></section>`;
}
