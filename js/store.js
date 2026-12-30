// Der Zustand der App. Er bildet die Abos ab, dazu kommt nur die Bedienung (ui).
import { useEffect, useState } from "./preact.js";
import { jetzt } from "./uhr.js";
import { datumKey, nachbarWoche, wochenKey } from "./logik/datum.js";

const FRIST_MS = 10000;
const ANSICHTEN = ["heute", "kalender", "ziele", "gewohnheiten", "rueckblick", "verlauf", "mehr"];

// Alles, was sich über eine Seite legt. ablauf: { art, id }, zum Beispiel { art: "woche", id: "2027-W11" }
export const ZU = { keinBock: null, zielform: null, ablauf: null, jahr: null };

const leer = () => ({
  bereit: false,          // alle Abos haben einen bestätigten Stand geliefert
  gesperrt: false,        // keine Datenbank: nur anzeigen, nie schreiben
  verzoegert: false,      // seit 10 Sekunden kein bestätigter Stand
  fehler: null,           // { nochmal } nach einem fehlgeschlagenen Schreibvorgang
  laedtNoch: false,       // eine Aktion kam, bevor die Daten da waren
  profil: null, timer: null, ziele: {}, wochen: {}, aufgaben: {}, tage: {}, termine: {},
  gewohnheiten: {}, rueckblicke: {},
  google: null,           // { json, stand }: Termine aus Google Kalender, geschrieben vom Abgleich (google/)
  fenster: [],            // Wochen, deren Aufgaben und Tage geladen sind
  ui: {
    ansicht: ausHash(),
    gezeigterTag: null,   // im Kalender, null: heute. Seine Woche ist die gezeigte Woche
    entwurf: null,        // der Block, der gerade bearbeitet wird
    zurueck: null,        // { text, schritte } für "Rückgängig"
    timerKlein: null,     // gestartetAm des Timers, der nur als Zeile über der Seite steht
    planen: null,         // die Woche, die nach dem Wochenrückblick im Kalender geplant wird
    ...ZU,
  },
});

function ausHash() {
  const name = location.hash.slice(1);
  return ANSICHTEN.includes(name) ? name : "heute";
}

export let zustand = leer();
const hoerer = new Set();

export function setze(teil) {
  zustand = { ...zustand, ...teil };
  hoerer.forEach((f) => f());
}
export const setzeUi = (teil) => setze({ ui: { ...zustand.ui, ...teil } });

export function useStore(auswahl) {
  const [wert, setWert] = useState(() => auswahl(zustand));
  useEffect(() => {
    const pruefe = () => setWert(() => auswahl(zustand));
    hoerer.add(pruefe);
    pruefe();                                  // falls sich vor dem Abo etwas geändert hat
    return () => hoerer.delete(pruefe);
  }, []);
  return wert;
}

// ---------- Abos ----------

export let speicher = null;
let bestaetigt = {};
let beenden = {};
let frist = null;
let wechsel = null;                            // läuft gerade ein Wechsel des Fensters?

const nachId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const alsWert = (daten) => (Array.isArray(daten) ? nachId(daten) : daten);

// "lose" sind offene Aufgaben ohne Zeit, egal aus welcher Woche. Sie stehen zusammen mit denen im Fenster in aufgaben.
let [lose, imFenster] = [{}, {}];
function alsTeil(name, daten) {
  const wert = alsWert(daten);
  if (name !== "lose" && name !== "aufgaben") return { [name]: wert };
  if (name === "lose") lose = wert; else imFenster = wert;
  return { aufgaben: { ...lose, ...imFenster } };
}

function abonniere(name, was) {
  bestaetigt[name] = false;
  let aktuell = true;
  const ende = speicher.abonniere(was, ({ daten, bestaetigt: ja }) => {
    if (!aktuell) return;                      // Nachzügler eines beendeten Abos
    if (ja) bestaetigt[name] = true;
    const bereit = Object.values(bestaetigt).every(Boolean);
    if (bereit) clearTimeout(frist);
    setze({ ...alsTeil(name, daten), bereit, ...(bereit ? { verzoegert: false, laedtNoch: false } : {}) });
  }, (e) => {
    console.error(`Abo ${name}:`, e?.code || e);
    if (aktuell) sperre();
  });
  beenden[name] = () => { aktuell = false; ende(); };
}

const umWoche = (woche) => [nachbarWoche(woche, -1), woche, nachbarWoche(woche, 1)];
const wochenUm = (tag) => {
  const laufend = wochenKey(datumKey(jetzt()));
  return [...new Set([...umWoche(laufend), ...umWoche(tag ? wochenKey(tag) : laufend)])].sort();
};

// Tauscht die beiden Fenster-Abos erst aus, wenn die neuen einen bestätigten Stand haben.
// Bis dahin bleibt das alte Fenster stehen, und nichts flackert.
function wechsleFenster(fenster) {
  if (fenster.every((w) => zustand.fenster.includes(w))) return;
  if (wechsel?.schluessel === fenster.join()) return;
  wechsel?.ab();
  const neu = {};
  const mein = { schluessel: fenster.join(), enden: {}, uebernommen: false };
  mein.ab = () => Object.values(mein.enden).forEach((f) => f());
  wechsel = mein;
  for (const name of ["aufgaben", "tage"]) {
    mein.enden[name] = speicher.abonniere({ pfad: name, wo: [["woche", "in", fenster]] }, ({ daten, bestaetigt: ja }) => {
      if (mein.uebernommen) { setze(alsTeil(name, daten)); return; }
      if (wechsel !== mein || !ja) return;
      neu[name] = daten;
      if (!neu.aufgaben || !neu.tage) return;
      for (const n of ["aufgaben", "tage"]) { beenden[n](); beenden[n] = () => { mein.uebernommen = false; mein.enden[n](); }; }
      mein.uebernommen = true;
      wechsel = null;
      setze({ ...alsTeil("aufgaben", neu.aufgaben), ...alsTeil("tage", neu.tage), fenster });
    }, (e) => console.error(`Abo ${name}:`, e?.code || e));
  }
}

export function starte(neuerSpeicher) {
  beendeAlles();
  speicher = neuerSpeicher;
  const fenster = wochenUm(null);
  zustand = { ...leer(), fenster };
  const feste = ["profil", "timer", "ziele", "wochen", "termine", "google", "gewohnheiten", "rueckblicke"];
  [lose, imFenster] = [{}, {}];
  bestaetigt = Object.fromEntries([...feste, "lose", "aufgaben", "tage"].map((n) => [n, false]));
  warteAufDaten();
  for (const pfad of feste) abonniere(pfad, { pfad });
  abonniere("lose", { pfad: "aufgaben", wo: [["datum", "==", null], ["status", "==", "offen"]] });
  for (const pfad of ["aufgaben", "tage"]) abonniere(pfad, { pfad, wo: [["woche", "in", fenster]] });
}

// Schon beim Öffnen rufen: auch die Verbindung selbst kann hängen.
export function warteAufDaten() {
  clearTimeout(frist);
  frist = setTimeout(() => setze({ verzoegert: true }), FRIST_MS);
}

function beendeAlles() {
  clearTimeout(frist);
  wechsel?.ab();
  wechsel = null;
  Object.values(beenden).forEach((f) => f());
  beenden = {};
}

// Abmeldung: nichts vom alten Stand behalten.
export function halteAn() {
  beendeAlles();
  speicher = null;
  zustand = leer();
  setze({});
}

export function sperre() {
  clearTimeout(frist);
  setze({ gesperrt: true });
}

// Um Mitternacht am Sonntag und beim Blättern wandert das Fenster. Liest nur.
export function pruefeFenster() {
  if (speicher && zustand.bereit) wechsleFenster(wochenUm(zustand.ui.gezeigterTag));
}

// ---------- Schreiben ----------

// Der einzige Weg zum Speicher. arbeit bekommt den Speicher und gibt ein Promise zurück.
// Ohne Netz bleibt das Promise offen. Das ist kein Fehler: Die Änderung geht später hinaus.
export async function schreibe(arbeit) {
  if (zustand.gesperrt) return false;
  if (!zustand.bereit) {
    setze({ laedtNoch: true });
    return false;
  }
  try {
    await arbeit(speicher);
    if (zustand.fehler) setze({ fehler: null });
    return true;
  } catch (e) {
    console.error("Speichern:", e?.code || e);
    setze({ fehler: { nochmal: () => schreibe(arbeit) } });
    return false;
  }
}

// ---------- Bedienung ----------

export function zeigeAnsicht(ansicht) {
  if (location.hash !== `#${ansicht}`) location.hash = ansicht;
}
addEventListener("hashchange", () => setzeUi({ ...ZU, ansicht: ausHash(), entwurf: null }));
