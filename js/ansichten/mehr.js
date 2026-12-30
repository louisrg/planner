import { html, useState } from "../preact.js";
import { sicherung, sichereProfil, sichereZiel } from "../aktionen.js";
import { setzeHandyLimit } from "../aktionen-planen.js";
import { BEREICHE, BEREICH_NAMEN } from "../logik/lage.js";
import { traeger } from "../logik/planen.js";
import { zeigeAnsicht } from "../store.js";
import { jetzt } from "../uhr.js";
import { Chip } from "../teile/teile.js";

const LIMITS = [[30, "30 min"], [60, "1 h"], [90, "1,5 h"], [120, "2 h"], [180, "3 h"]];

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
    <p class="wort">Leichtester Tag</p>
    <p class="meta">Für Tage ohne Antrieb: je Bereich das Kleinste, das trotzdem zählt. Bei „Kein Bock?“ kannst du den Tag darauf herunterschrauben.</p>
    ${BEREICHE.map((b) => traeger(daten.ziele, b)).filter(Boolean).map((z) => html`<label key=${z.id}>${BEREICH_NAMEN[z.bereich]}<input class="feld" maxlength="120" autocomplete="off" placeholder="Eine Firma anschreiben" value=${z.klein ?? ""} onChange=${(e) => sichereZiel(z.id, { klein: e.target.value.trim() })} /></label>`)}
    <div class="zeitblock"><span>So lange je Bereich</span><div class="chips">${[5, 10, 15, 20, 30].map((min) => html`<${Chip} key=${min} an=${(daten.profil.leicht?.min ?? 10) === min} tu=${() => sichereProfil({ leicht: { min } })}>${min} min<//>`)}</div></div>
    <p class="wort">Handyzeit</p>
    <p class="meta">Die Handyzeit zählt das iPhone. Hier stellst du nur ein, wie viel am Tag in Ordnung ist.</p>
    <div class="zeitblock"><span>Limit am Tag</span><div class="chips">${LIMITS.map(([min, wort]) => html`<${Chip} key=${min} an=${(daten.profil.handy?.zielMin ?? 60) === min} tu=${() => setzeHandyLimit(min)}>${wort}<//>`)}</div></div>
    <p class="meta">${googleStand(daten.google)}</p>
    <p class="unter" role="status">${meldung}</p>
    <div class="fuss"><button type="button" class="leise" onClick=${() => zeigeAnsicht("ziele")}>Zurück</button>
      <button type="button" class="leise" onClick=${kopiere}>Sicherung kopieren</button>
      ${abmelden && html`<button type="button" class="leise" onClick=${abmelden}>Abmelden</button>`}</div>
  </section>`;
}
