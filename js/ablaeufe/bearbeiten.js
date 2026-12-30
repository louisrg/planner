// Der Kasten neben einem Block (MacBook) oder unten am Rand (Handy).
import { html, useEffect, useLayoutEffect, useRef, useState } from "../preact.js";
import { aendereEntwurf, hake, loescheEntwurf, schliesseEntwurf, verwirfEntwurf } from "../aktionen.js";
import { starteBlock } from "../aktionen-planen.js";
import { jetzt } from "../uhr.js";
import { zustand } from "../store.js";
import { datumKey, formatLang, formatUhr, minAusUhr, wochentag } from "../logik/datum.js";
import { naechsterPlatz } from "../logik/kalender.js";
import { BEREICH_NAMEN, aktiveZiele } from "../logik/lage.js";
import { startbar } from "../logik/planen.js";
import { Chip } from "../teile/teile.js";

const KURZTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export function Bearbeiten({ e, daten, schmal, heute, jetztMin }) {
  const kasten = useRef();
  const [ort, setOrt] = useState(null);
  const [texte, setTexte] = useState({});
  const termin = e.art === "termin";
  const zielName = (z) => (aktiveZiele(daten.ziele).filter((x) => x.bereich === z.bereich).length > 1 ? z.einheit || z.titel : BEREICH_NAMEN[z.bereich]);
  // Ein offener Block von heute, der gerade läuft oder noch kommt, lässt sich von hier aus starten: Fokus für seine Zeit.
  const block = { id: e.id, quelleId: e.quelleId, art: e.art, titel: e.titel.trim() || "Fokus", datum: e.datum, von: e.von, dauer: e.dauer, fertig: e.fertig, ganztags: e.ganztags };
  const start = !e.neu && !daten.timer?.laeuft && startbar(block, heute, jetztMin);

  useLayoutEffect(() => {
    if (schmal) return;
    const r = document.querySelector(`.block[data-id="${e.id}"], .lose[data-id="${e.id}"]`)?.getBoundingClientRect();
    const [b, h] = [340, kasten.current.offsetHeight];
    if (!r) { setOrt({ left: (innerWidth - b) / 2, top: 96 }); return; }
    setOrt({ left: r.right + b + 24 < innerWidth ? r.right + 8 : Math.max(16, r.left - b - 8), top: Math.max(16, Math.min(r.top, innerHeight - h - 24)) });
  }, [e.id, e.datum, e.von == null, e.art, schmal]);
  useLayoutEffect(() => { if (e.neu && (schmal || ort)) kasten.current.querySelector("input").focus(); }, [Boolean(ort)]);
  useEffect(() => {
    const taste = (ev) => { if (ev.key === "Escape") verwirfEntwurf(); };
    addEventListener("keydown", taste);
    return () => removeEventListener("keydown", taste);
  }, []);

  if (e.fremd) return html`<div class=${`bearbeiten ${schmal ? "unten" : ""}`} ref=${kasten} style=${ort && !schmal ? { left: `${ort.left}px`, top: `${ort.top}px` } : {}}>
    <p class="titelfeld">${e.titel}</p><p class="meta">${formatLang(e.datum)}${e.ganztags ? "" : `, ${formatUhr(e.von)} bis ${formatUhr(e.von + e.dauer)}`}. Aus Google Kalender.</p>
    <div class="fuss">${start && html`<button type="button" class="kontur" onClick=${() => { verwirfEntwurf(); starteBlock(block); }}>Fokus starten</button>`}<button type="button" class="kontur" onClick=${verwirfEntwurf}>Schließen</button></div></div>`;

  // Halb getippte Zeiten bleiben im Feld stehen und gelten erst, wenn sie stimmen.
  const zeitfeld = (name, wert, gilt, wort) => html`<input class="feld" type="time" aria-label=${wort} value=${texte[name] ?? formatUhr(wert)}
    onInput=${(ev) => { const t = ev.target.value; setTexte({ ...texte, [name]: t }); if (t) gilt(minAusUhr(t)); }}
    onBlur=${() => setTexte({ ...texte, [name]: undefined })} />`;
  const gibZeit = () => {
    const d = jetzt();
    const heute = datumKey(d);
    const tag = zustand.ui.gezeigterTag ?? heute;
    const frage = { dauer: e.dauer, heute, jetztMin: d.getHours() * 60 + d.getMinutes(), daten: zustand };
    const platz = naechsterPlatz({ ...frage, ab: tag < heute ? heute : tag }) ?? { datum: heute, von: 960 };
    aendereEntwurf(platz);
  };
  const jede = e.wochentage?.length > 0;

  return html`<form class=${`bearbeiten ${schmal ? "unten" : ""}`} ref=${kasten}
    style=${schmal ? {} : { visibility: ort ? "visible" : "hidden", ...(ort && { left: `${ort.left}px`, top: `${ort.top}px` }) }}
    onSubmit=${(ev) => { ev.preventDefault(); schliesseEntwurf(); }}>
    <input class="feld titelfeld" value=${e.titel} placeholder="Was?" aria-label="Titel" maxlength="120" autocomplete="off" onInput=${(ev) => aendereEntwurf({ titel: ev.target.value })} />
    ${!termin && html`<input class="feld" value=${e.handgriff} placeholder="Erster Handgriff" aria-label="Erster Handgriff" maxlength="120" autocomplete="off" onInput=${(ev) => aendereEntwurf({ handgriff: ev.target.value })} />`}
    ${e.von == null ? html`<div class="zeiten"><button type="button" class="kontur" onClick=${gibZeit}>Zeit geben</button><span class="meta">${e.dauer} min</span></div>`
      : html`<div class="zeiten">
        ${!jede && html`<input class="feld tag" type="date" aria-label="Tag" value=${e.datum} onInput=${(ev) => ev.target.value && aendereEntwurf({ datum: ev.target.value })} />`}
        ${zeitfeld("von", e.von, (m) => aendereEntwurf({ von: Math.min(m, 1435 - e.dauer) }), "Von")}<span>bis</span>
        ${zeitfeld("bis", e.von + e.dauer, (m) => m >= e.von + 5 && aendereEntwurf({ dauer: m - e.von }), "Bis")}
      </div>`}
    ${e.neu && e.von != null && html`<div class="chips">
      <${Chip} an=${!termin} tu=${() => aendereEntwurf({ art: "aufgabe", wochentage: null })}>Aufgabe<//>
      <${Chip} an=${termin} tu=${() => aendereEntwurf({ art: "termin", zielId: null })}>Fester Termin<//></div>`}
    ${!termin && html`<div class="chips">
      ${aktiveZiele(daten.ziele).map((z) => html`<${Chip} key=${z.id} an=${e.zielId === z.id} tu=${() => aendereEntwurf({ zielId: e.zielId === z.id ? null : z.id })}>${zielName(z)}<//>`)}
      <${Chip} an=${e.wichtig} tu=${() => aendereEntwurf({ wichtig: !e.wichtig })}>wichtig<//></div>`}
    ${termin && html`<div class="chips">
      <${Chip} an=${jede} tu=${() => aendereEntwurf({ wochentage: jede ? null : [wochentag(e.datum)], schulzeit: false })}>Jede Woche<//>
      ${jede && html`<${Chip} an=${e.schulzeit} tu=${() => aendereEntwurf({ schulzeit: !e.schulzeit })}>nur in der Schulzeit<//>`}</div>
      ${jede && html`<div class="chips eng">${KURZTAGE.map((t, i) => {
        const an = e.wochentage.includes(i + 1);
        return html`<${Chip} key=${t} an=${an} tu=${() => (!an || e.wochentage.length > 1) && aendereEntwurf({ wochentage: an ? e.wochentage.filter((x) => x !== i + 1) : [...e.wochentage, i + 1].sort() })}>${t}<//>`;
      })}</div>`}`}
    <div class="fuss">
      ${!e.neu && html`<button type="button" class="leise" onClick=${() => loescheEntwurf()}>${termin && jede ? "Alle löschen" : "Löschen"}</button>`}
      ${!e.neu && termin && jede && html`<button type="button" class="leise" onClick=${() => loescheEntwurf(true)}>Fällt aus</button>`}
      ${!e.neu && !termin && html`<button type="button" class="leise" onClick=${() => { const id = e.quelleId; schliesseEntwurf(); hake(id); }}>${e.fertig ? "Wieder offen" : "Erledigt"}</button>`}
      ${!termin && e.von != null && !e.fertig && html`<button type="button" class="leise" onClick=${() => aendereEntwurf({ von: null })}>Ohne Zeit</button>`}
      ${start && html`<button type="button" class="kontur" onClick=${() => { schliesseEntwurf(); starteBlock(block); }}>Fokus starten</button>`}
      <button class="kontur" type="submit">Fertig</button>
    </div>
  </form>`;
}
