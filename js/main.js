// Start, Anmeldung und die Wahl der Ansicht.
import { html, render, useEffect, useState } from "./preact.js";
import { LOKAL } from "./umgebung.js";
import { useJetzt } from "./uhr.js";
import { halteAn, pruefeFenster, setzeUi, sperre, starte, useStore, warteAufDaten, zeigeAnsicht } from "./store.js";
import { schliesseEntwurf } from "./aktionen.js";
import { firestoreSpeicher, lokalerSpeicher } from "./speicher.js";
import { datumKey, formatLang } from "./logik/datum.js";
import { aufgabenDesTages, probleme } from "./logik/kalender.js";
import { Anmeldung } from "./ansichten/anmeldung.js";
import { Heute } from "./ansichten/heute.js";
import { Kalender } from "./ansichten/kalender.js";
import { Ziele } from "./ansichten/ziele.js";
import { Mehr } from "./ansichten/mehr.js";
import { Bearbeiten } from "./ablaeufe/bearbeiten.js";
import { Einrichtung } from "./ablaeufe/einrichtung.js";
import { KeinBock, Timer } from "./ablaeufe/timer.js";
import { ZielBearbeiten } from "./ablaeufe/ziel.js";

const SCHMAL = matchMedia("(max-width: 759px)");
const TABS = [["heute", "Heute"], ["kalender", "Kalender"], ["ziele", "Ziele"]];
const SEITEN = { heute: Heute, kalender: Kalender, ziele: Ziele, mehr: Mehr };

function useSchmal() {
  const [schmal, setSchmal] = useState(SCHMAL.matches);
  useEffect(() => {
    const neu = () => setSchmal(SCHMAL.matches);
    SCHMAL.addEventListener("change", neu);
    return () => SCHMAL.removeEventListener("change", neu);
  }, []);
  return schmal;
}

// Höchstens eine Zeile über der Seite. Nicht gespeichert wiegt am schwersten.
function Lage({ zustand }) {
  if (zustand.fehler) return html`<button class="lage alarm" type="button" role="alert" onClick=${zustand.fehler.nochmal}>Nicht gespeichert. Nochmal versuchen</button>`;
  if (zustand.gesperrt || zustand.verzoegert) return html`<p class="lage" role="status">Daten gerade nicht erreichbar. Die Anzeige kann veraltet sein.</p>`;
  return zustand.laedtNoch && html`<p class="lage" role="status">Daten laden noch.</p>`;
}

function App({ anmeldung, abmelden }) {
  const daten = useStore((z) => z);
  const zeit = useJetzt();
  const schmal = useSchmal();
  const heute = datumKey(zeit);
  const jetztMin = zeit.getHours() * 60 + zeit.getMinutes();
  const { ansicht, entwurf, gezeigterTag, keinBock, ziel } = daten.ui;
  useEffect(pruefeFenster, [heute, gezeigterTag, daten.bereit]);
  useEffect(() => { document.querySelector("main")?.scrollTo(0, 0); }, [ansicht, ziel]);

  const rahmen = (inhalt, tabs = false) => html`<div class=${`huelle ${schmal ? "schmal" : "weit"}`}>
    ${tabs && !schmal && tabs}<main key=${ansicht}><${Lage} zustand=${daten} />${inhalt}</main>${tabs && schmal && tabs}
    ${tabs && entwurf && html`${schmal && html`<div class="schleier" onClick=${schliesseEntwurf} />`}<${Bearbeiten} key=${entwurf.id} e=${entwurf} daten=${daten} schmal=${schmal} />`}
  </div>`;

  if (anmeldung) return rahmen(html`<${Anmeldung} melde=${anmeldung} />`);
  // Ohne bestätigten Stand steht nur das Datum da. Die Einrichtung kommt erst, wenn sicher nichts da ist.
  if (!daten.profil?.eingerichtet) return rahmen(daten.bereit ? html`<${Einrichtung} />` : html`<h1 class="titel">${formatLang(heute)}</h1>`);
  if (daten.timer?.laeuft && daten.aufgaben[daten.timer.aufgabeId]) return rahmen(html`<${Timer} key=${daten.timer.gestartetAm} daten=${daten} />`);
  if (keinBock) return rahmen(html`<${KeinBock} id=${keinBock} daten=${daten} />`);
  if (ziel) return rahmen(html`<${ZielBearbeiten} key=${ziel} id=${ziel} daten=${daten} />`);

  const jetztId = aufgabenDesTages(heute, daten.aufgaben).find((a) => a.status === "offen")?.id;
  const klemmt = probleme({ heute, jetztMin, daten }).length;
  const Seite = SEITEN[ansicht];
  return rahmen(html`<${Seite} ...${{ daten, schmal, heute, jetztMin, jetztId, klemmt, abmelden }} />`, html`<nav class="nav">
    ${TABS.map(([k, wort]) => html`<button type="button" key=${k} aria-current=${k === ansicht ? "page" : null} onClick=${() => { schliesseEntwurf(); setzeUi({ gezeigterTag: null }); zeigeAnsicht(k); }}>${wort}</button>`)}</nav>`);
}

const wurzel = document.getElementById("app");
const zeichne = (anmeldung = null, abmelden = null) => render(html`<${App} anmeldung=${anmeldung} abmelden=${abmelden} />`, wurzel);

zeichne();
if (LOKAL) {
  const speicher = lokalerSpeicher();
  const { bereiteVor } = await import("../../dev/dev.js");
  bereiteVor(speicher);
  starte(speicher);
} else {
  warteAufDaten();
  try {
    const { beobachteAnmeldung, meldeAb, meldeAn, verbindung } = await import("./firebase.js");
    beobachteAnmeldung((uid) => {
      if (uid) starte(firestoreSpeicher(verbindung, uid));
      else halteAn();
      zeichne(uid ? null : meldeAn, meldeAb);
    });
  } catch (e) {
    console.error("Firebase:", e);
    sperre();
  }
}
