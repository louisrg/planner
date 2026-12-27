import { html, useState } from "../preact.js";
import { sicherung, sichereProfil } from "../aktionen.js";
import { zeigeAnsicht } from "../store.js";
import { jetzt } from "../uhr.js";
import { Chip } from "../teile/teile.js";

// Der Abgleich meldet sich mindestens einmal pro Stunde.
function googleStand(google) {
  if (!google) return "Google Kalender ist nicht verbunden.";
  const stunden = Math.floor((jetzt().getTime() - google.stand) / 3600000);
  return stunden < 3 ? "Google Kalender ist verbunden." : `Google Kalender: seit ${stunden} Stunden kein Abgleich.`;
}

export function Mehr({ daten, abmelden }) {
  const { zeiten } = daten.profil;
  const [meldung, setMeldung] = useState("");
  const setze = (teil) => sichereProfil({ zeiten: { ...zeiten, ...teil } });
  const block = (name, wort) => html`<div class="zeitblock"><span>${wort}</span>
    <input class="feld uhrzeit" type="time" aria-label=${wort} value=${zeiten[name].start} onChange=${(e) => e.target.value && setze({ [name]: { ...zeiten[name], start: e.target.value } })} />
    <div class="chips">${[60, 120, 180, 240].map((m) => html`<${Chip} key=${m} an=${zeiten[name].min === m} tu=${() => setze({ [name]: { ...zeiten[name], min: m } })}>${m / 60} h<//>`)}</div></div>`;
  const kopiere = async () => {
    // Safari erlaubt die Zwischenablage nur, wenn der Text als Versprechen schon beim Klick übergeben wird.
    try {
      const text = sicherung().then((t) => new Blob([t], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
      setMeldung("Kopiert. Füg den Text in eine Notiz ein.");
    } catch { setMeldung("Kopieren hat nicht geklappt."); }
  };
  return html`<section class="ablauf" aria-label="Einstellungen">
    <h1 class="titel">Einstellungen</h1>
    ${block("schultag", "An Schultagen ab")}${block("frei", "An freien Tagen ab")}
    <div class="zeitblock"><span>Spätestens Schluss um</span><input class="feld uhrzeit" type="time" aria-label="Schluss" value=${zeiten.schluss} onChange=${(e) => e.target.value && setze({ schluss: e.target.value })} /></div>
    <p class="meta">${googleStand(daten.google)}</p>
    <p class="unter" role="status">${meldung}</p>
    <div class="fuss"><button type="button" class="leise" onClick=${() => zeigeAnsicht("ziele")}>Zurück</button>
      <button type="button" class="leise" onClick=${kopiere}>Sicherung kopieren</button>
      ${abmelden && html`<button type="button" class="leise" onClick=${abmelden}>Abmelden</button>`}</div>
  </section>`;
}
