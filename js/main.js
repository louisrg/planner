// Phase 0: Probe. Prüft Anmeldung, Schrift und den synchronen Speicher.
// Wird ab Phase 2 durch die echte App ersetzt.
import { html, render, useState, useEffect, useRef }
  from "https://cdn.jsdelivr.net/npm/htm@3.1.1/preact/standalone.module.js";
import { onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-firestore.js";
import { eingerichtet, beobachteAnmeldung, meldeAn, dokument } from "./firebase.js";

const WARTET = { art: "wartet", text: "lädt" };

// Lädt Archivo und vergleicht zwei Breiten. Ohne Breiten-Achse wären beide gleich.
async function pruefeSchrift() {
  await document.fonts.load('700 32px "Archivo"');
  if (![...document.fonts].some((f) => f.family.replace(/"/g, "") === "Archivo" && f.status === "loaded")) {
    return { art: "fehlt", text: "nicht geladen" };
  }
  const breite = (stretch) => {
    const el = document.createElement("span");
    el.textContent = "Mi, 17. März 2027";
    el.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:700 100px Archivo;font-stretch:${stretch}`;
    document.body.append(el);
    const w = el.getBoundingClientRect().width;
    el.remove();
    return w;
  };
  return breite("72%") < breite("100%") * 0.95
    ? { art: "ok", text: "in Ordnung" }
    : { art: "fehlt", text: "ohne schmale Breite" };
}

function Zeile({ name, stand }) {
  return html`<li><span>${name}</span><span class=${stand.art}>${stand.text}</span></li>`;
}

function Anmeldung() {
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);

  async function absenden(e) {
    e.preventDefault();
    if (laeuft) return;
    const f = new FormData(e.currentTarget);
    setLaeuft(true);
    setMeldung("");
    const fehler = await meldeAn(String(f.get("email")).trim(), String(f.get("passwort")));
    setLaeuft(false);
    if (fehler) setMeldung(fehler);
  }

  return html`<main class="probe">
    <h1 class="titel">Life Planner 2027</h1>
    <form class="anmeldung" onSubmit=${absenden}>
      <label>E-Mail
        <input name="email" type="email" autocomplete="username" autocapitalize="none" required />
      </label>
      <label>Passwort
        <input name="passwort" type="password" autocomplete="current-password" required />
      </label>
      <button class="knopf" type="submit" disabled=${laeuft}>Anmelden</button>
      <p class="meldung" role="alert">${meldung}</p>
    </form>
  </main>`;
}

function Probe({ uid }) {
  const [schrift, setSchrift] = useState(WARTET);
  const [speicher, setSpeicher] = useState(WARTET);
  const [zahl, setZahl] = useState(null);      // null: noch kein bestätigter Stand
  const [meldung, setMeldung] = useState("");
  const stand = useRef(null);                  // letzter bekannter Wert, auch vor der Anzeige

  useEffect(() => {
    pruefeSchrift().then(setSchrift, () => setSchrift({ art: "fehlt", text: "nicht geladen" }));
  }, []);

  useEffect(() => {
    const frist = setTimeout(() => setSpeicher({ art: "fehlt", text: "antwortet nicht" }), 10000);
    const beenden = onSnapshot(dokument(uid, "planner/probe"), { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.fromCache) {
        // Vor dem ersten bestätigten Stand zählt der Zwischenspeicher nicht.
        if (stand.current !== null) setSpeicher({ art: "wartet", text: "ohne Netz" });
      } else {
        clearTimeout(frist);
        stand.current ??= 0;
        setSpeicher(snap.metadata.hasPendingWrites
          ? { art: "wartet", text: "speichert" }
          : { art: "ok", text: "verbunden" });
      }
      if (stand.current === null) return;
      stand.current = snap.exists() ? Number(snap.data().zahl) || 0 : 0;
      setZahl(stand.current);
    }, (e) => {
      clearTimeout(frist);
      stand.current = null;
      setSpeicher({ art: "fehlt", text: `Fehler: ${e.code}` });
    });
    return () => { clearTimeout(frist); beenden(); };
  }, [uid]);

  function zaehlen() {
    if (stand.current === null) return setMeldung("Daten laden noch.");
    setMeldung("");
    stand.current += 1;
    setDoc(dokument(uid, "planner/probe"), { zahl: stand.current })
      .catch((e) => setMeldung(`Nicht gespeichert (${e?.code || "unbekannt"}).`));
  }

  return html`<main class="probe">
    <h1 class="titel">Probe</h1>
    <p class="erklaerung">Öffne diese Seite auf MacBook und iPhone. Tippe auf einem Gerät. Die Zahl muss sich auch auf dem anderen ändern.</p>
    <p class="zahl" aria-live="polite">${zahl ?? "–"}</p>
    <button class="knopf" type="button" onClick=${zaehlen}>Zählen</button>
    <p class="meldung" aria-live="polite">${meldung}</p>
    <ul class="status">
      <${Zeile} name="Technik" stand=${{ art: "ok", text: "in Ordnung" }} />
      <${Zeile} name="Schrift" stand=${schrift} />
      <${Zeile} name="Speicher" stand=${speicher} />
    </ul>
  </main>`;
}

function App() {
  const [uid, setUid] = useState(undefined);   // undefined: noch nicht bekannt
  useEffect(() => {
    if (eingerichtet) return beobachteAnmeldung(setUid);
    setUid(null);
  }, []);
  if (uid === undefined) return null;
  return uid ? html`<${Probe} uid=${uid} />` : html`<${Anmeldung} />`;
}

render(html`<${App} />`, document.getElementById("app"));
