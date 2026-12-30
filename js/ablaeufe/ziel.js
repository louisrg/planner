// Ein Jahresziel anlegen oder ändern. Eine Seite, von oben nach unten.
// Zwischenstände gibt es nicht mehr zum Eintragen, dafür sind die Quartalsziele da: Der Weg wird gleichmäßig aufs Jahr verteilt.
import { html, useState } from "../preact.js";
import { heute, sichereZiel } from "../aktionen.js";
import { loescheJahresziel } from "../aktionen-planen.js";
import { setzeUi } from "../store.js";
import { BEREICHE, BEREICH_NAMEN, etappenVorschlag } from "../logik/lage.js";
import { nurTraeger } from "../logik/planen.js";
import { Chip, formatZahl, zahlAusText } from "../teile/teile.js";

// id: ein Ziel, "neu" oder "neu:<bereich>".
export function ZielBearbeiten({ id, daten }) {
  const da = daten.ziele[id];
  // Ein Ziel, das bisher nur Quartalsziele trägt, bekommt hier seinen Titel und seine Zahl: Es wird zum Jahresziel.
  const traeger = Boolean(da) && nurTraeger(da);
  const z = traeger ? null : da;
  const frei = BEREICHE.filter((b) => Object.values(daten.ziele).filter((x) => x.bereich === b && !x.ruht).length < 2);
  const fest = da?.bereich ?? (id.startsWith("neu:") ? id.slice(4) : null);
  const [f, setF] = useState(z
    ? { bereich: z.bereich, titel: z.titel, einheit: z.einheit, start: formatZahl(z.start), ziel: formatZahl(z.ziel), zaehlweise: z.zaehlweise, warum: z.warum ?? "" }
    : { bereich: fest ?? frei[0] ?? "business", titel: "", einheit: "", start: "0", ziel: "", zaehlweise: "selbst", warum: "" });
  const [meldung, setMeldung] = useState("");
  const [sicher, setSicher] = useState(false);
  const zu = () => setzeUi({ zielform: null });
  const feld = (name) => ({ value: f[name], onInput: (e) => setF({ ...f, [name]: e.target.value }) });

  function sichere(e) {
    e.preventDefault();
    const [start, ziel] = [zahlAusText(f.start), zahlAusText(f.ziel)];
    if (!f.titel.trim() || !f.einheit.trim()) return setMeldung("Titel und Einheit fehlen noch.");
    if (start == null || ziel == null) return setMeldung("Hier gehören Zahlen hin.");
    if (start === ziel) return setMeldung("Start und Ziel sind gleich.");
    const felder = { bereich: f.bereich, titel: f.titel.trim(), einheit: f.einheit.trim(), start, ziel, zaehlweise: f.zaehlweise, warum: f.warum.trim() };
    const neueZahl = !z || z.start !== start || z.ziel !== ziel;
    if (neueZahl) felder.etappen = etappenVorschlag(start, ziel);
    // Ein neues Jahresziel fängt heute beim Startwert an, auch wenn es bisher schon Quartalsziele getragen hat.
    if (!z) felder.aktuell = start;
    if (traeger) felder.startDatum = heute();
    if (sichereZiel(da ? id : null, felder)) zu();
    return undefined;
  }

  return html`<form class="ablauf" onSubmit=${sichere}>
    <h1 class="frage">${z ? "Jahresziel ändern" : `Jahresziel für ${BEREICH_NAMEN[f.bereich]}`}</h1>
    ${!da && !fest && html`<div class="chips">${frei.map((b) => html`<${Chip} key=${b} an=${f.bereich === b} tu=${() => setF({ ...f, bereich: b })}>${BEREICH_NAMEN[b]}<//>`)}</div>`}
    <label>Was willst du erreichen?<input class="feld" maxlength="120" ...${feld("titel")} /></label>
    <div class="reihe"><label>Startwert<input class="feld" inputmode="decimal" ...${feld("start")} /></label><label>Am 31.12.<input class="feld" inputmode="decimal" ...${feld("ziel")} /></label><label>Einheit<input class="feld" maxlength="30" placeholder="Kunden" ...${feld("einheit")} /></label></div>
    <div class="chips"><${Chip} an=${f.zaehlweise === "selbst"} tu=${() => setF({ ...f, zaehlweise: "selbst" })}>Ich trage selbst ein<//><${Chip} an=${f.zaehlweise === "aufgaben"} tu=${() => setF({ ...f, zaehlweise: "aufgaben" })}>Jede erledigte Aufgabe zählt<//></div>
    <label>Warum willst du das?<input class="feld" maxlength="200" ...${feld("warum")} /></label>
    <p class="alarm" role="alert">${meldung}</p>
    <div class="fuss"><button type="button" class="leise" onClick=${zu}>Zurück</button>
      ${z && html`<button type="button" class=${sicher ? "leise alarm" : "leise"} onClick=${() => (sicher ? loescheJahresziel(id) : setSicher(true))}>${sicher ? "Wirklich löschen" : "Löschen"}</button>`}
      <button class="knopf" type="submit">Speichern</button></div>
  </form>`;
}
