// Der Rahmen aller geführten Abläufe: eine Frage, eine Antwort, weiter.
// schritte: [{ key, frage, hilfe, zeigt }]. zeigt({ a, setze }) zeichnet etwas anderes als ein Textfeld.
// merke(antworten, naechsterSchritt) sichert nach jedem Schritt, fertig(antworten) nach dem letzten.
import { html, useLayoutEffect, useRef, useState } from "../preact.js";
import { Textfeld } from "../teile/teile.js";

export function Gefuehrt({ kopf, schritte, start = 0, antworten, merke, fertig, zu, ende = "Fertig" }) {
  const [a, setA] = useState(antworten);
  const liste = schritte(a);
  const [i, setI] = useState(Math.min(start, liste.length - 1));
  const [meldung, setMeldung] = useState("");
  const form = useRef();
  const s = liste[Math.min(i, liste.length - 1)];
  const letzter = i >= liste.length - 1;
  const setze = (teil) => { setMeldung(""); setA((alt) => ({ ...alt, ...teil })); };
  useLayoutEffect(() => { form.current.closest("main")?.scrollTo(0, 0); form.current.querySelector("textarea, input.feld:not([type=time])")?.focus({ preventScroll: true }); }, [i]);

  function weiter(e) {
    e.preventDefault();
    const fehlt = s.pruefe?.(a);
    if (fehlt) return setMeldung(fehlt);
    if (letzter) { if (fertig(a) === false) setMeldung("Das hat gerade nicht geklappt. Versuch es gleich nochmal."); return undefined; }
    if (merke && merke(a, i + 1) === false) return setMeldung("Daten laden noch. Versuch es gleich nochmal.");
    return setI(i + 1);
  }
  const schliesse = () => { if (merke) merke(a, i); zu(); };

  return html`<form class="ablauf gefuehrt" ref=${form} onSubmit=${weiter}>
    <div class="ablaufkopf"><p class="meta">${kopf ? `${kopf}, ` : ""}${i + 1} von ${liste.length}</p><button type="button" class="leise" onClick=${schliesse}>${merke ? "Später weiter" : "Schließen"}</button></div>
    <div key=${s.key} class="schritt"><h1 class="frage">${s.frage}</h1>
      ${s.hilfe && html`<p class="unter">${s.hilfe}</p>`}
      ${s.zeigt ? s.zeigt({ a, setze }) : html`<${Textfeld} wert=${a[s.key]} name=${s.frage} tu=${(t) => setze({ [s.key]: t })} />`}</div>
    <p class="alarm" role="alert">${meldung}</p>
    <div class="fuss">${i > 0 && html`<button type="button" class="leise" onClick=${() => { setMeldung(""); setI(i - 1); }}>Zurück</button>`}
      <button class="knopf" type="submit">${letzter ? ende : "Weiter"}</button></div>
  </form>`;
}

// Zeilen aus Wort und Zahl. leer lässt eine Zeile weg.
export const Zahlen = ({ zeilen }) => html`<dl class="zahlen">${zeilen.filter(Boolean).map(([wort, zahl, dazu]) => html`<div key=${wort}><dt>${wort}</dt><dd><b>${zahl}</b>${dazu && html` <span>${dazu}</span>`}</dd></div>`)}</dl>`;

// Der Schritt "Wo stehst du?": je Ziel, das er selbst einträgt, eine Zahl.
export const standSchritt = (ziele, formatZahl) => {
  const selbst = ziele.filter((z) => z.zaehlweise !== "aufgaben");
  return selbst.length > 0 && { key: "staende", frage: "Wo stehst du heute?", zeigt: ({ a, setze }) => selbst.map((z) => html`<label class="zahlzeile" key=${z.id}><span>${z.titel}</span>
    <input class="feld" inputmode="decimal" value=${a.staende?.[z.id] ?? formatZahl(z.aktuell)} onInput=${(e) => setze({ staende: { ...a.staende, [z.id]: e.target.value } })} /><span>${z.einheit}</span></label>`) };
};
