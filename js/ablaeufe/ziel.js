// Ein Ziel anlegen oder bearbeiten. Eine Seite, von oben nach unten.
import { html, useState } from "../preact.js";
import { loescheZiel, sichereZiel } from "../aktionen.js";
import { setzeUi } from "../store.js";
import { BEREICHE, BEREICH_NAMEN, etappenVorschlag } from "../logik/lage.js";
import { Chip, formatZahl, zahlAusText } from "../teile/teile.js";

export function ZielBearbeiten({ id, daten }) {
  const z = daten.ziele[id];
  const frei = BEREICHE.filter((b) => Object.values(daten.ziele).filter((x) => x.bereich === b && !x.ruht).length < 2);
  const [f, setF] = useState(z
    ? { bereich: z.bereich, titel: z.titel, einheit: z.einheit, start: formatZahl(z.start), ziel: formatZahl(z.ziel), zaehlweise: z.zaehlweise, warum: z.warum, etappen: z.etappen.map(formatZahl) }
    : { bereich: frei[0], titel: "", einheit: "", start: "0", ziel: "", zaehlweise: "selbst", warum: "", etappen: null });
  const [meldung, setMeldung] = useState("");
  const [sicher, setSicher] = useState(false);
  const zu = () => setzeUi({ zielform: null });
  const start = zahlAusText(f.start);
  const ziel = zahlAusText(f.ziel);
  const etappen = f.etappen ?? (start != null && ziel != null ? etappenVorschlag(start, ziel).map(formatZahl) : ["", "", ""]);
  const feld = (name) => ({ value: f[name], onInput: (e) => setF({ ...f, [name]: e.target.value, ...(name === "start" || name === "ziel" ? { etappen: null } : {}) }) });

  function sichere(e) {
    e.preventDefault();
    const et = etappen.map(zahlAusText);
    if (!f.titel.trim() || !f.einheit.trim()) return setMeldung("Titel und Einheit fehlen noch.");
    if (start == null || ziel == null || et.includes(null)) return setMeldung("Hier gehören Zahlen hin.");
    if (start === ziel) return setMeldung("Start und Ziel sind gleich.");
    const felder = { bereich: f.bereich, titel: f.titel.trim(), einheit: f.einheit.trim(), start, ziel, zaehlweise: f.zaehlweise, warum: f.warum.trim(), etappen: et };
    if (sichereZiel(z ? id : null, z ? felder : { ...felder, aktuell: start })) zu();
  }

  return html`<form class="ablauf" onSubmit=${sichere}>
    <h1 class="frage">${z ? "Ziel bearbeiten" : "Neues Ziel"}</h1>
    ${!z && html`<div class="chips">${frei.map((b) => html`<${Chip} key=${b} an=${f.bereich === b} tu=${() => setF({ ...f, bereich: b })}>${BEREICH_NAMEN[b]}<//>`)}</div>`}
    <label>Was willst du erreichen?<input class="feld" maxlength="120" ...${feld("titel")} /></label>
    <div class="reihe"><label>Heute<input class="feld" inputmode="decimal" ...${feld("start")} /></label><label>Am 31.12.<input class="feld" inputmode="decimal" ...${feld("ziel")} /></label><label>Einheit<input class="feld" maxlength="30" placeholder="Kunden" ...${feld("einheit")} /></label></div>
    <div class="chips"><${Chip} an=${f.zaehlweise === "selbst"} tu=${() => setF({ ...f, zaehlweise: "selbst" })}>Ich trage selbst ein<//><${Chip} an=${f.zaehlweise === "aufgaben"} tu=${() => setF({ ...f, zaehlweise: "aufgaben" })}>Jede erledigte Aufgabe zählt<//></div>
    <div class="reihe">${["31.3.", "30.6.", "30.9."].map((t, i) => html`<label key=${t}>Bis ${t}<input class="feld" inputmode="decimal" value=${etappen[i]} onInput=${(e) => setF({ ...f, etappen: etappen.map((x, j) => (j === i ? e.target.value : x)) })} /></label>`)}</div>
    <label>Warum willst du das?<input class="feld" maxlength="200" ...${feld("warum")} /></label>
    <p class="alarm" role="alert">${meldung}</p>
    <div class="fuss"><button type="button" class="leise" onClick=${zu}>Zurück</button>
      ${z && html`<button type="button" class=${sicher ? "leise alarm" : "leise"} onClick=${() => (sicher ? loescheZiel(id) : setSicher(true))}>${sicher ? "Wirklich löschen" : "Löschen"}</button>`}
      <button class="knopf" type="submit">Speichern</button></div>
  </form>`;
}
