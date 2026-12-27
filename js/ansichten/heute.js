import { html, useState } from "../preact.js";
import { hake, macheRueckgaengig, oeffne, oeffneKeinBock, oeffneNeu, ordne, setzeHandyzeit, starteTimer } from "../aktionen.js";
import { hakeGewohnheit, plane, zeige } from "../aktionen-mehr.js";
import { setzeUi, zeigeAnsicht } from "../store.js";
import { dauerAusText, formatDauer, formatLang, formatTag, formatUhr, plusTage, wochenKey } from "../logik/datum.js";
import { aufgabenDesTages, naechsterPlatz, schritteFuer } from "../logik/kalender.js";
import { aktiveZiele, zielLage } from "../logik/lage.js";
import { fokusMin } from "../logik/rechnen.js";
import { Raster } from "../teile/raster.js";
import { geschafft, streak, vorgesehen } from "../logik/gewohnheit.js";
import { quartalFaellig, wocheFaellig } from "../logik/rueckblick.js";
import { jahresplanStand } from "../ablaeufe/jahr.js";
import { Balken, Kaestchen, formatZahl, tageWort } from "../teile/teile.js";

const kurz = (m) => formatUhr(m).replace(/^0/, "");
const ABEND = 20 * 60;                          // ab dann räumt der Abendabschluss auf, nicht "Neu anordnen"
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

// Ein Tipp je Tag. Rechts der Streak, daneben das Eis auf Vorrat.
function Gewohnheiten({ daten, heute }) {
  const alle = Object.values(daten.gewohnheiten).filter((g) => vorgesehen(g, heute) || geschafft(g, heute)).sort((a, b) => (a.erstellt < b.erstellt ? -1 : 1));
  if (!alle.length) return null;
  return html`<ul class="gewohnheiten" aria-label="Gewohnheiten">${alle.map((g) => {
    const [an, s] = [geschafft(g, heute), streak(g, heute)];
    const gesternEis = s.eisTage.includes(plusTage(heute, -1));
    return html`<li key=${g.id} class=${an ? "fertig" : ""}><${Kaestchen} an=${an} name=${g.titel} tu=${() => hakeGewohnheit(g.id, heute)} />
      <button type="button" class="was" onClick=${() => zeige({ art: "gewohnheit", id: g.id })}>${g.titel}</button>
      <span class="streak">${s.laenge > 0 && html`<b>${tageWort(s.laenge)}</b>`}${gesternEis ? " gestern auf Eis" : s.eis ? ` ${s.eis} Eis` : ""}</span></li>`;
  })}</ul>`;
}

// Nur wenn der Tag leer ist: je Ziel ein Vorschlag, der mit einem Tipp im Kalender steht.
const Vorschlaege = ({ daten }) => html`<ul class="vorschlaege" aria-label="Für deine Ziele">${aktiveZiele(daten.ziele).map((z) => { const schritt = schritteFuer(z.id, daten.aufgaben)[0];
  return html`<li key=${z.id}><button type="button" onClick=${() => plane({ schritt, zielId: z.id })}><span><b>${schritt?.titel ?? z.titel}</b>${schritt && html`<small>${z.titel}</small>`}</span><i>Einplanen</i></button></li>`; })}</ul>`;

// Am MacBook unten: wo er bei jedem Ziel steht, damit es nicht aus dem Blick gerät.
const Zielstreifen = ({ daten, heute }) => html`<ul class="zielstreifen" aria-label="Ziele">${aktiveZiele(daten.ziele).slice(0, 3).map((z) => { const l = zielLage(z, Object.values(daten.wochen), heute); const dieseWoche = daten.wochen[wochenKey(heute)]?.ziele?.find((x) => x.zielId === z.id);
  return html`<li key=${z.id}><button type="button" onClick=${() => setzeUi({ ziel: z.id })}><b>${z.titel}</b><${Balken} anteil=${l.anteil} soll=${l.sollAnteil} />
    <span class="meta">${formatZahl(l.ist)} von ${formatZahl(z.ziel)} ${z.einheit}</span>${dieseWoche && html`<span class="meta">${dieseWoche.erledigt ? html`<s>${dieseWoche.text}</s>` : dieseWoche.text}</span>`}</button></li>`; })}</ul>`;

const Hinweis = ({ text, knopf, tu }) => html`<div class="hinweis"><span>${text}</span><button type="button" class="kontur" onClick=${tu}>${knopf}</button></div>`;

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
  const morgenErste = aufgabenDesTages(morgen, daten.aufgaben).find((a) => a.id === daten.tage[morgen]?.zuerst) ?? aufgabenDesTages(morgen, daten.aufgaben)[0];
  const abend = () => zeige({ art: "abend" });
  const abendOffen = !daten.tage[heute]?.abend;
  const lage = { heute, profil: daten.profil, rueckblicke: daten.rueckblicke, wochen: daten.wochen };
  const quartal = quartalFaellig(lage);
  const woche = wocheFaellig(lage);
  const plan = jahresplanStand(daten);
  const leer = !liste.length && abendOffen;
  const platz = leer && naechsterPlatz({ dauer: 50, ab: heute, heute, jetztMin, daten });

  // Höchstens ein Hinweis, der dringendste zuerst.
  const hinweis = () => {
    if (jetzt && jetztMin >= ABEND && abendOffen) return html`<${Hinweis} text="Der Tag geht zu Ende." knopf="Abschließen" tu=${abend} />`;
    if (klemmt > 0) return html`<${Hinweis} text=${`${klemmt === 1 ? "1 Aufgabe passt" : `${klemmt} Aufgaben passen`} so nicht mehr.`} knopf="Neu anordnen" tu=${ordne} />`;
    if (daten.ui.zurueck) return html`<div class="hinweis" role="status"><span>${daten.ui.zurueck.text}</span><button type="button" class="leise" onClick=${macheRueckgaengig}>Rückgängig</button></div>`;
    if (quartal) return html`<${Hinweis} text=${`Quartal ${quartal.nr} geht zu Ende.`} knopf="Rückblick" tu=${() => zeigeAnsicht("rueckblick")} />`;
    if (woche) return html`<${Hinweis} text="Wochenrückblick, 10 Minuten." knopf="Anfangen" tu=${() => zeige({ art: "woche", id: woche })} />`;
    if (handyFehlt) return html`<${Handyzeit} gestern=${gestern} />`;
    if (plan.fertig < plan.von && heute < "2027-02-01") return html`<${Hinweis} text=${`Jahresplanung: ${plan.fertig} von ${plan.von} Teilen.`} knopf=${plan.fertig ? "Weiter" : "Anfangen"} tu=${() => zeige({ art: "jahresplan" })} />`;
    return null;
  };

  return html`<section class="heute" aria-label="Heute">
    <div class="links">
      <h1 class="titel">${formatLang(heute)}</h1>
      ${jetzt ? html`<${Jetzt} a=${jetzt} />` : html`<div class="jetztteil">
        <p class="gross">${liste.length ? "Erledigt." : "Heute ist nichts geplant."}</p>
        ${liste.length > 0 && fokus > 0 && html`<p class="unter">${formatDauer(fokus)} Fokus.</p>`}
        ${!abendOffen && morgenErste && html`<p class="unter">Morgen um ${kurz(morgenErste.von)}: ${morgenErste.titel}.</p>`}
        ${platz && html`<p class="unter">Der nächste freie Platz ist ${platz.datum === heute ? "heute" : platz.datum === morgen ? "morgen" : `am ${formatTag(platz.datum)}`} um ${kurz(platz.von)}.</p>`}
        ${abendOffen && html`<div class="handlung">${liste.length || jetztMin >= ABEND
          ? html`<button type="button" class="knopf" onClick=${abend}>Tag abschließen</button>`
          : html`<button type="button" class="knopf" onClick=${() => oeffneNeu()}>Planen</button>`}</div>`}
      </div>`}
      ${leer && html`<${Vorschlaege} daten=${daten} />`}
      <ul class="danach">
        ${gezeigt.map((a) => html`<li key=${a.id} class=${a.status === "erledigt" ? "fertig" : ""}>
          <${Kaestchen} an=${a.status === "erledigt"} name=${a.titel} tu=${() => hake(a.id)} />
          <span class="wann">${kurz(a.von)}</span><button type="button" class="was" onClick=${() => oeffne(a)}>${a.titel}</button></li>`)}
      </ul>
      ${rest.length > gezeigt.length && html`<button type="button" class="leise" onClick=${() => zeigeAnsicht("kalender")}>${rest.length - gezeigt.length} weitere im Kalender</button>`}
      <div class="dazureihe">${liste.length > 0 && html`<button type="button" class="leise dazu" onClick=${() => oeffneNeu()}>+ Aufgabe</button>`}
        ${!Object.keys(daten.gewohnheiten).length && html`<button type="button" class="leise dazu" onClick=${() => zeige({ art: "gewohnheit", id: "neu" })}>+ Gewohnheit</button>`}</div>
      <${Gewohnheiten} daten=${daten} heute=${heute} />
      <div class="unten">${!schmal && !leer && html`<${Zielstreifen} daten=${daten} heute=${heute} />`}${hinweis()}</div>
    </div>
    ${!schmal && html`<div class="rechts"><${Raster} tage=${[heute]} daten=${daten} entwurf=${daten.ui.entwurf} heute=${heute} jetztMin=${jetztMin} jetztId=${jetztId} kopf=${false} /></div>`}
  </section>`;
}
