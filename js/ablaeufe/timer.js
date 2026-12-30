import { html, useEffect, useState } from "../preact.js";
import { brichTimerAb, gelaufenMs, pausiere } from "../aktionen.js";
import { macheLeicht } from "../aktionen-mehr.js";
import { schliesseFokus, starteMit } from "../aktionen-planen.js";
import { setzeUi } from "../store.js";
import { useJetzt } from "../uhr.js";
import { formatDauer } from "../logik/datum.js";
import { aktiveZiele } from "../logik/lage.js";
import { timerTitel } from "../logik/planen.js";
import { Chip } from "../teile/teile.js";

const zwei = (n) => String(n).padStart(2, "0");
const uhr = (sek) => `${zwei(Math.floor(sek / 60))}:${zwei(sek % 60)}`;
// Beim Hochzählen läuft die Zeit hoch, sonst herunter.
const stand = (t, ms) => {
  const gelaufen = gelaufenMs(t, ms);
  const rest = Math.ceil((t.blockMin * 60000 - gelaufen) / 1000);
  return { gelaufen, rest, zeigt: t.art === "offen" ? Math.floor(gelaufen / 1000) : Math.max(0, rest) };
};

export function Timer({ daten }) {
  const zeit = useJetzt(1000);
  const [faktor, setFaktor] = useState(1);
  const [fertig, setFertig] = useState(false);
  const t = daten.timer;
  const a = daten.aufgaben[t.aufgabeId];
  const { gelaufen, rest, zeigt } = stand(t, zeit.getTime());
  const fuenf = t.art === "fuenf";
  const klein = t.art === "klein";
  const wobei = (klein && daten.ziele[a?.zielId]?.klein) || timerTitel(daten);
  const schliesse = (danach, f = faktor) => schliesseFokus({ faktor: f, danach });

  if (rest <= 0 || fertig) {
    if (klein) return html`<div class="timer"><p class="frage">Das zählt für heute.</p><div class="handlung">
      <button type="button" class="knopf" onClick=${() => schliesse("erledigt", 1)}>Fertig für heute</button>
      <button type="button" class="leise" onClick=${() => schliesse("weiter", 1)}>Weitermachen</button></div></div>`;
    if (fuenf) return html`<div class="timer"><p class="frage">5 Minuten geschafft.</p><div class="handlung">
      <button type="button" class="knopf" onClick=${() => schliesse("weiter", 1)}>Weitermachen</button>
      <button type="button" class="leise" onClick=${() => schliesse("spaeter", 1)}>Reicht</button></div></div>`;
    // Was der Timer gemessen hat. Nur das zählt als Fokus.
    return html`<div class="timer"><p class="wobei">${wobei}</p><p class="gemessen">${formatDauer(Math.floor(gelaufen / 60000))}</p><p class="frage">Warst du dran?</p>
      <div class="chips">${[["Ja", 1], ["Halb", 0.5], ["Nein", 0]].map(([w, f]) => html`<${Chip} key=${w} an=${faktor === f} tu=${() => setFaktor(f)}>${w}<//>`)}</div>
      <div class="handlung">${a
        ? html`<button type="button" class="knopf" onClick=${() => schliesse("erledigt")}>Erledigt</button>
          <button type="button" class="kontur" onClick=${() => schliesse("weiter")}>Noch ein Block</button>
          <button type="button" class="leise" onClick=${() => schliesse("spaeter")}>Später weiter</button>`
        // Ein Fokus ohne Aufgabe hat nichts abzuhaken.
        : html`<button type="button" class="knopf" onClick=${() => schliesse("spaeter")}>Fertig</button>`}</div></div>`;
  }
  return html`<div class="timer">
    <button type="button" class="leise verkleinern" onClick=${() => setzeUi({ timerKlein: t.gestartetAm })}>Verkleinern</button>
    <p class="wobei">${wobei}</p>
    <b class=${`restzeit ${zeigt >= 6000 ? "lang" : ""}`} role="timer">${uhr(zeigt)}</b>
    ${t.pausiertSeit && html`<p class="meta">Pause</p>`}
    <div class="handlung"><button type="button" class="knopf" onClick=${pausiere}>${t.pausiertSeit ? "Weiter" : "Pause"}</button>
      ${gelaufen < 60000 ? html`<button type="button" class="leise" onClick=${brichTimerAb}>Abbrechen</button>`
        : html`<button type="button" class="leise" onClick=${() => { if (!t.pausiertSeit) pausiere(); setFertig(true); }}>Fertig</button>`}</div>
  </div>`;
}

// Der laufende Fokus als Zeile über der Seite: Name, Zeit, und ein Klick öffnet den Timer wieder.
export function Fokuszeile({ daten }) {
  const zeit = useJetzt(1000);
  const t = daten.timer;
  const { rest, zeigt } = stand(t, zeit.getTime());
  const um = rest <= 0;
  // Ist die Zeit um, kommt der Timer von selbst nach vorn.
  useEffect(() => { if (um) setzeUi({ timerKlein: null }); }, [um]);
  return html`<button type="button" class="fokuszeile" onClick=${() => setzeUi({ timerKlein: null })}>
    <span>${t.pausiertSeit ? "Pause" : "Fokus läuft"}: ${timerTitel(daten)}</span><b>${um ? "Zeit um" : uhr(zeigt)}</b></button>`;
}

export function KeinBock({ id, daten, heute }) {
  const a = daten.aufgaben[id];
  const ziel = daten.ziele[a?.zielId];
  const warum = (ziel ?? aktiveZiele(daten.ziele)[0])?.warum;
  const kleine = aktiveZiele(daten.ziele).map((z) => z.klein).filter(Boolean);
  // Nur einmal am Tag, und nur, wenn für ein Ziel eine kleine Version hinterlegt ist.
  const leicht = !daten.tage[heute]?.leicht && kleine.length > 0;
  // Drei Wege, kleiner anzufangen. Unter jedem steht, was er tut.
  const weg = (gelb, wort, dazu, tu) => html`<div class="ausweg"><button type="button" class=${gelb ? "knopf" : "kontur"} onClick=${tu}>${wort}</button><p class="meta">${dazu}</p></div>`;
  return html`<div class="timer links">
    <p class="gross">${warum || a?.titel}</p>
    ${ziel?.wenn && ziel.dann && html`<p class="unter">Wenn ${ziel.wenn}, dann ${ziel.dann}.</p>`}
    ${a?.handgriff && html`<p class="unter">Der erste Handgriff: ${a.handgriff}.</p>`}
    <div class="wege">
      ${weg(true, "5 Minuten starten", "Nur 5 Minuten an dieser Aufgabe. Danach darfst du aufhören.", () => starteMit(id, "fuenf"))}
      ${ziel?.klein && weg(false, `10 Minuten: ${ziel.klein}`, "Die kleinste Version. Sie zählt für heute.", () => starteMit(id, "klein"))}
      ${leicht && weg(false, "Leichtester Tag", `Heute zählt nur: ${kleine.join(", ")}. Alles andere von heute wartet ohne Zeit in der Woche.`, macheLeicht)}
      <button type="button" class="leise" onClick=${() => setzeUi({ keinBock: null })}>Zurück</button>
    </div>
  </div>`;
}
