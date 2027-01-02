import { html, useState } from "../preact.js";
import { hake, oeffne, oeffneKeinBock, oeffneNeu, ordne } from "../aktionen.js";
import { hakeGewohnheit, ueberspringe, zeige } from "../aktionen-mehr.js";
import { legeAuf, starteFokus, starteFrei } from "../aktionen-planen.js";
import { setzeUi, zeigeAnsicht } from "../store.js";
import { formatDauer, formatLang, formatSpanne, formatStunden, formatUhr, plusTage, wochenKey, wochentag } from "../logik/datum.js";
import { aufgabenDesTages } from "../logik/kalender.js";
import { BEREICHE, zielLage } from "../logik/lage.js";
import { FOKUS_WAHL, handyLimit, handyStand, handyzeit, jahresziele, lageWort, quartalszieleIm, todosOhneZeit } from "../logik/planen.js";
import { fokusMin, restAufgabe } from "../logik/rechnen.js";
import { Raster } from "../teile/raster.js";
import { geschafft, streak, vorgesehen } from "../logik/gewohnheit.js";
import { planQuartal, quartalFaellig, wocheFaellig } from "../logik/rueckblick.js";
import { Balken, Kaestchen, formatZahl, tageWort } from "../teile/teile.js";

const kurz = (m) => formatUhr(m).replace(/^0/, "");
const ABEND = 20 * 60;                          // ab dann ist "Tag abschließen" die eine gelbe Sache
const MITTAG = 12 * 60;                         // sonntags ab dann steht der Wochenrückblick auf dieser Seite
const DANACH = 4;                               // mehr steht im Kalender

// Die Dauer neben dem Start-Knopf bleibt auf diesem Gerät gespeichert. 0: wie geplant, -1: hochzählen, sonst Minuten.
const MERKER = "planner.fokusMin";
function liesWahl() {
  try { const n = Number(localStorage.getItem(MERKER)); return FOKUS_WAHL.includes(n) ? n : 0; } catch { return 0; }
}
function useWahl() {
  const [wahl, setWahl] = useState(liesWahl);
  return [wahl, (n) => { setWahl(n); try { localStorage.setItem(MERKER, String(n)); } catch { /* gilt dann bis zum Neuladen */ } }];
}
// Ohne Aufgabe gibt es nichts Geplantes: Dann fehlt "wie geplant", und die Zeit läuft hoch, außer es ist eine feste Dauer gewählt.
const Dauer = ({ wahl, setWahl, geplant }) => html`<span class="dauer"><select aria-label="Dauer" value=${String(geplant || wahl ? wahl : -1)} onChange=${(e) => setWahl(Number(e.target.value))}>
  ${FOKUS_WAHL.filter((n) => geplant || n).map((n) => html`<option key=${n} value=${String(n)}>${n === 0 ? `Wie geplant, ${geplant} min` : n === -1 ? "Hochzählen" : `${n} min`}</option>`)}</select></span>`;

// Was sich statt der geplanten Aufgabe starten lässt: das Übrige von heute, die To-dos der Woche, oder ein Fokus ohne Aufgabe.
function Wahlliste({ daten, heute, ausser, wahl }) {
  const woche = wochenKey(heute);
  const tag = aufgabenDesTages(heute, daten.aufgaben).filter((a) => a.status === "offen" && a.id !== ausser).slice(0, 6);
  const todos = todosOhneZeit(woche, woche, daten.aufgaben).slice(0, 6);
  return html`<div class="auswahl anderes" role="group" aria-label="Etwas anderes starten">
    ${tag.map((a) => html`<button type="button" key=${a.id} onClick=${() => starteFokus(a.id, wahl)}>${a.titel} <small>${kurz(a.von)}</small></button>`)}
    ${todos.map((a) => html`<button type="button" key=${a.id} onClick=${() => starteFokus(a.id, wahl)}>${a.titel} <small>ohne Zeit</small></button>`)}
    <button type="button" onClick=${() => starteFrei("Fokus", wahl > 0 ? wahl : null)}>Ohne Aufgabe <small>${wahl > 0 ? `${wahl} min` : "Hochzählen"}</small></button>
  </div>`;
}

// Die eine Aufgabe. Gelb ist sie, solange sie das ist, was jetzt dran ist.
function Jetzt({ a, gelb, daten, heute, jetztMin }) {
  const [wahl, setWahl] = useWahl();
  const [anderes, setAnderes] = useState(false);
  const laeuft = Boolean(daten.timer?.laeuft);     // ein verkleinerter Fokus: Dann startet hier kein zweiter
  return html`<div class="jetztteil">
    <p class="lagewort"><b>${lageWort(a, jetztMin)}</b> ${kurz(a.von)}–${kurz(a.von + a.dauerMin)}</p>
    <button type="button" class="gross" onClick=${() => oeffne(a)}>${gelb ? html`<span class="marker">${a.titel}</span>` : a.titel}</button>
    ${a.handgriff && html`<p class="unter">${a.handgriff}</p>`}
    <div class="handlung">
      <button type="button" class=${gelb ? "knopf" : "kontur"} onClick=${() => (laeuft ? setzeUi({ timerKlein: null }) : starteFokus(a.id, wahl))}>${laeuft ? "Fokus läuft" : "Fokus starten"}</button>
      ${!laeuft && html`<${Dauer} wahl=${wahl} setWahl=${setWahl} geplant=${Math.min(50, restAufgabe(a))} />`}
    </div>
    ${!laeuft && html`<div class="auswege"><button type="button" class="leise" onClick=${() => oeffneKeinBock(a.id)}>Kein Bock?</button>
      <button type="button" class="leise" aria-expanded=${anderes ? "true" : "false"} onClick=${() => setAnderes(!anderes)}>Etwas anderes</button></div>`}
    ${anderes && !laeuft && html`<${Wahlliste} daten=${daten} heute=${heute} ausser=${a.id} wahl=${wahl} />`}
  </div>`;
}

// Nichts geplant oder alles erledigt. Ein Fokus lässt sich trotzdem starten.
function OhneJetzt({ daten, heute, jetztMin, liste, abendOffen }) {
  const [wahl, setWahl] = useWahl();
  const [offen, setOffen] = useState(false);
  const laeuft = Boolean(daten.timer?.laeuft);
  const morgen = plusTage(heute, 1);
  const morgige = aufgabenDesTages(morgen, daten.aufgaben);
  const erste = morgige.find((a) => a.id === daten.tage[morgen]?.zuerst) ?? morgige[0];
  const woche = wochenKey(heute);
  const waehlbar = todosOhneZeit(woche, woche, daten.aufgaben).length > 0;
  // Der gelbe Knopf ist das, was jetzt dran ist: am leeren Tag anfangen, sonst den Tag abschließen.
  const abschliessen = abendOffen && (liste.length > 0 || jetztMin >= ABEND);
  const fokus = (gelb) => html`<button type="button" class=${gelb && !laeuft ? "knopf" : "kontur"} aria-expanded=${waehlbar && !laeuft ? String(offen) : null}
    onClick=${() => (laeuft ? setzeUi({ timerKlein: null }) : waehlbar ? setOffen(!offen) : starteFrei("Fokus", wahl > 0 ? wahl : null))}>${laeuft ? "Fokus läuft" : "Fokus starten"}</button>
    ${!laeuft && html`<${Dauer} wahl=${wahl} setWahl=${setWahl} />`}`;
  return html`<div class="jetztteil">
    <p class="gross">${liste.length ? "Erledigt." : "Heute ist nichts geplant."}</p>
    ${!abendOffen && erste && html`<p class="unter">Morgen um ${kurz(erste.von)}: ${erste.titel}.</p>`}
    <div class="handlung">
      ${abschliessen && html`<button type="button" class="knopf" onClick=${() => zeige({ art: "abend" })}>Tag abschließen</button>`}
      ${fokus(!abschliessen && abendOffen)}
      ${!abschliessen && abendOffen && html`<button type="button" class="kontur" onClick=${() => zeigeAnsicht("kalender")}>Tag planen</button>`}
    </div>
    ${offen && !laeuft && html`<${Wahlliste} daten=${daten} heute=${heute} wahl=${wahl} />`}
  </div>`;
}

// Die Internetseite misst nichts. Sie zeigt, was das iPhone gezählt hat, neben dem Limit, das an dem Tag galt.
function Handyzeit({ daten, heute }) {
  const gestern = plusTage(heute, -1);
  const tag = handyzeit(daten, heute, heute) != null ? heute : handyzeit(daten, gestern, heute) != null ? gestern : null;
  if (!tag) return null;
  const min = handyzeit(daten, tag, heute);
  const stand = tag === heute ? handyStand(daten, heute)?.um : null;
  const limit = handyLimit(daten.profil, tag);
  const ueber = min > limit;
  const abstand = ueber ? `${formatDauer(min - limit)} über deinem Limit` : tag === heute ? `noch ${formatDauer(limit - min)} bis zu deinem Limit` : `${formatDauer(limit - min)} unter deinem Limit`;
  return html`<p class=${`handyzeit ${ueber ? "ueber" : ""}`}><span>Handyzeit ${tag === heute ? "heute" : "gestern"}</span><b>${formatStunden(min)}</b><span>${abstand}${stand != null ? `, Stand ${formatUhr(stand)}` : ""}</span></p>`;
}

// Ein Tipp je Tag. Rechts der Streak, daneben das Eis auf Vorrat.
function Gewohnheiten({ daten, heute }) {
  const gestern = plusTage(heute, -1);
  const alle = Object.values(daten.gewohnheiten).filter((g) => vorgesehen(g, heute) || geschafft(g, heute)).sort((a, b) => (a.erstellt < b.erstellt ? -1 : 1));
  if (!alle.length) return null;
  return html`<ul class="gewohnheiten" aria-label="Jeden Tag">${alle.map((g) => {
    const [an, s] = [geschafft(g, heute), streak(g, heute)];
    const gesternEis = s.eisTage.includes(gestern);
    return html`<li key=${g.id} class=${an ? "fertig" : ""}><${Kaestchen} an=${an} name=${g.titel} tu=${() => hakeGewohnheit(g.id, heute)} />
      <button type="button" class="was" onClick=${() => zeige({ art: "gewohnheit", id: g.id })}>${g.titel}</button>
      <span class="streak">${s.laenge > 0 && html`<b>${tageWort(s.laenge)}</b>`}${gesternEis ? " gestern auf Eis" : s.eis ? ` ${s.eis} Eis` : ""}</span></li>`;
  })}</ul>`;
}

// Nur wenn der Tag leer ist: die To-dos der Woche, die noch keine Zeit haben. Ein Klick legt eins in den heutigen Tag.
function Vorschlaege({ daten, heute }) {
  const woche = wochenKey(heute);
  const todos = todosOhneZeit(woche, woche, daten.aufgaben).slice(0, 5);
  return todos.length > 0 && html`<ul class="vorschlaege" aria-label="To-dos dieser Woche">${todos.map((a) => html`<li key=${a.id}>
    <button type="button" aria-label=${`${a.titel} einplanen`} onClick=${() => legeAuf(a.id, heute)}><span><b>${a.titel}</b></span><i>Einplanen</i></button></li>`)}</ul>`;
}

// Am MacBook unten: wo er bei seinen Jahreszielen steht, damit es nicht aus dem Blick gerät.
function Zielstreifen({ daten, heute }) {
  const ziele = BEREICHE.flatMap((b) => jahresziele(daten.ziele, b)).slice(0, 3);
  return ziele.length > 0 && html`<ul class="zielstreifen" aria-label="Jahresziele">${ziele.map((z) => { const l = zielLage(z, Object.values(daten.wochen), heute);
    return html`<li key=${z.id}><button type="button" onClick=${() => zeigeAnsicht("ziele")}><b>${z.titel}</b><${Balken} anteil=${l.anteil} soll=${l.sollAnteil} />
      <span class="meta">${formatZahl(l.ist)} von ${formatZahl(z.ziel)} ${z.einheit}</span></button></li>`; })}</ul>`;
}

const Hinweis = ({ text, knopf, tu }) => html`<div class="hinweis"><span>${text}</span><button type="button" class="kontur" onClick=${tu}>${knopf}</button></div>`;

export function Heute({ daten, schmal, heute, jetztMin, jetztId, klemmt }) {
  const liste = aufgabenDesTages(heute, daten.aufgaben);
  const jetzt = daten.aufgaben[jetztId];
  const rest = liste.filter((a) => a !== jetzt);
  const offen = rest.filter((a) => a.status === "offen");
  const gezeigt = [...rest.filter((a) => a.status !== "offen"), ...offen].slice(offen.length < DANACH ? -DANACH : rest.length - offen.length).slice(0, DANACH)
    .sort((a, b) => a.von - b.von);
  const fokus = fokusMin(daten.tage[heute]);
  const abendOffen = !daten.tage[heute]?.abend;
  const lage = { heute, profil: daten.profil, rueckblicke: daten.rueckblicke, wochen: daten.wochen };
  const quartal = quartalFaellig(lage);
  const woche = wocheFaellig(lage);
  // Sonntags ab Mittag, und solange die letzte Woche noch offen ist: der Wochenrückblick als Aufgabe des Tages.
  const rueckblick = woche && (wochentag(heute) !== 7 || jetztMin >= MITTAG);
  const planQ = planQuartal(heute, daten.rueckblicke);
  const leer = !liste.length && abendOffen;
  // Ab 20 Uhr ist das Abschließen die eine gelbe Sache. Die offene Aufgabe steht dann ruhig darunter.
  const abend = Boolean(jetzt) && jetztMin >= ABEND && abendOffen;

  // Höchstens ein Hinweis, der dringendste zuerst. "Rückgängig" steht als eigene Zeile unter der Seite.
  const hinweis = () => {
    if (klemmt > 0) return html`<${Hinweis} text=${`${klemmt === 1 ? "1 Aufgabe passt" : `${klemmt} Aufgaben passen`} so nicht mehr.`} knopf="Neu anordnen" tu=${ordne} />`;
    if (quartal) return html`<${Hinweis} text=${`Quartal ${quartal.nr} geht zu Ende.`} knopf="Rückblick" tu=${() => zeigeAnsicht("rueckblick")} />`;
    if (BEREICHE.every((b) => !quartalszieleIm(daten.ziele, b, planQ.nr).length)) return html`<${Hinweis} text=${`Noch keine Ziele für Quartal ${planQ.nr}.`} knopf="Setzen" tu=${() => zeigeAnsicht("ziele")} />`;
    return null;
  };

  return html`<section class=${`heute ${leer ? "leer" : ""}`} aria-label="Heute">
    <div class="links">
      <h1 class="titel">${formatLang(heute)}</h1>
      ${fokus > 0 && html`<p class="meta untertitel">Heute ${formatDauer(fokus)} Fokus</p>`}
      ${abend && html`<div class="abend"><p>Der Tag geht zu Ende.</p><button type="button" class="knopf" onClick=${() => zeige({ art: "abend" })}>Tag abschließen</button></div>`}
      ${jetzt ? html`<${Jetzt} key=${jetzt.id} a=${jetzt} gelb=${!abend && !daten.timer?.laeuft} daten=${daten} heute=${heute} jetztMin=${jetztMin} />`
        : html`<${OhneJetzt} daten=${daten} heute=${heute} jetztMin=${jetztMin} liste=${liste} abendOffen=${abendOffen} />`}
      ${rueckblick && html`<div class="streifen"><div><b>Woche abschließen</b><p class="meta">Rückblick auf ${formatSpanne(woche)}, dann die nächste Woche planen. Etwa 10 Minuten.</p></div>
        <div class="handlung"><button type="button" class="leise" onClick=${() => ueberspringe(woche, "woche")}>Überspringen</button>
          <button type="button" class="kontur" onClick=${() => zeige({ art: "woche", id: woche })}>${daten.rueckblicke[woche] ? "Weiter" : "Anfangen"}</button></div></div>`}
      ${leer && html`<${Vorschlaege} daten=${daten} heute=${heute} />`}
      <ul class="danach">
        ${gezeigt.map((a) => html`<li key=${a.id} class=${a.status === "erledigt" ? "fertig" : ""}>
          <${Kaestchen} an=${a.status === "erledigt"} name=${a.titel} tu=${() => hake(a.id)} />
          <span class="wann">${kurz(a.von)}</span><button type="button" class="was" onClick=${() => oeffne(a)}>${a.titel}</button></li>`)}
      </ul>
      ${rest.length > gezeigt.length && html`<button type="button" class="leise" onClick=${() => zeigeAnsicht("kalender")}>${rest.length - gezeigt.length} weitere im Kalender</button>`}
      ${liste.length > 0 && html`<button type="button" class="leise dazu" onClick=${() => oeffneNeu()}>+ Aufgabe</button>`}
      <${Gewohnheiten} daten=${daten} heute=${heute} />
      <${Handyzeit} daten=${daten} heute=${heute} />
      <div class="unten">${!schmal && !leer && html`<${Zielstreifen} daten=${daten} heute=${heute} />`}${hinweis()}</div>
    </div>
    ${!schmal && html`<div class="rechts"><${Raster} tage=${[heute]} daten=${daten} entwurf=${daten.ui.entwurf} heute=${heute} jetztMin=${jetztMin} jetztId=${abend || daten.timer?.laeuft ? null : jetztId} kopf=${false} /></div>`}
  </section>`;
}
