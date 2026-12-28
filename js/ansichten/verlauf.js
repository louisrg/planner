// Das Jahr in Wochen. Eine Auswahl, ein Diagramm, darunter die Zahlen der angetippten Woche.
import { html, useRef, useState } from "../preact.js";
import { zahlenDerWoche } from "../aktionen-mehr.js";
import { formatDauer, formatSpanne, tageDerWoche, wochenKey, wochenNummer } from "../logik/datum.js";
import { geschafft, streak, wochenStand } from "../logik/gewohnheit.js";
import { aktiveZiele, jahresStand, leiste } from "../logik/lage.js";
import { verfuegbar } from "../logik/rechnen.js";
import { Chip, Monatsachse, tageWort } from "../teile/teile.js";
import { wochenZeilen } from "../ablaeufe/woche.js";
import { Zahlen } from "../ablaeufe/gefuehrt.js";

// Balken je Woche. Alle Reihen eines Diagramms haben dieselbe Skala.
function Balkenreihe({ name, wochen, wert, soll, hoechstens, gewaehlt, laufend }) {
  const h = (m) => `${Math.min(100, (m / hoechstens) * 100)}%`;
  return html`<div class="reihe-balken" aria-label=${name}>${wochen.map((w) => { const m = wert(w.woche) ?? 0; const s = soll?.(w.woche);
    return html`<span key=${w.woche} class=${`${w.woche === gewaehlt ? "gewaehlt" : ""} ${w.woche === laufend ? "laufend" : ""}`}><i style=${{ height: m > 0 ? `max(3px, ${h(m)})` : 0 }} />${s > 0 && html`<u style=${{ bottom: h(s) }} />`}</span>`; })}</div>`;
}

export function Verlauf({ daten, schmal, heute }) {
  const [was, setWas] = useState("fokus");
  const laufend = wochenKey(heute);
  const [gewaehlt, setGewaehlt] = useState(laufend);
  const feld = useRef();
  const wochen = leiste(daten.profil.eingerichtetAm, heute);
  const b = (w) => (w <= laufend ? zahlenDerWoche(w, daten) : null);
  const ziele = aktiveZiele(daten.ziele);
  const gewohnheiten = Object.values(daten.gewohnheiten);
  const ziel = ziele.find((z) => z.id === was);

  const proTag = was === "handy";
  const fokus = (w) => (ziel ? b(w)?.zielMin?.[ziel.id] : b(w)?.fokusMin) / (proTag ? 7 : 1) || 0;
  const handy = (w) => b(w)?.handyMinSchnitt;
  // Für kommende Wochen steht schon da, was er sich vorgenommen hat.
  const geplant = (w) => (w > laufend ? tageDerWoche(w).reduce((s, d) => s + verfuegbar(d, daten.profil, daten.wochen[w]), 0) : b(w)?.sollMin ?? 0);
  const soll = was === "fokus" ? geplant : null;
  const hoechstens = Math.max(60, ...wochen.flatMap(({ woche: w }) => [fokus(w), soll?.(w) ?? 0, proTag ? handy(w) ?? 0 : 0]));

  const waehle = (e) => {
    if (e.type === "pointermove" && !e.buttons && e.pointerType !== "mouse") return;
    const r = feld.current.getBoundingClientRect();
    const i = Math.floor(((e.clientX - r.left) / r.width) * wochen.length);
    const w = wochen[Math.max(0, Math.min(wochen.length - 1, i))].woche;
    setGewaehlt(w > laufend ? laufend : w);
  };
  const taste = (e) => {
    const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!n) return;
    e.preventDefault();
    const w = wochen[wochen.findIndex((x) => x.woche === gewaehlt) + n]?.woche;
    if (w && w <= laufend) setGewaehlt(w);
  };
  const mitte = b(gewaehlt);
  const summe = (wert) => wochen.reduce((s, { woche: w }) => s + (wert(w) ?? 0), 0);
  const stunden = (m) => Math.round(m / 60);
  const handyWochen = wochen.map(({ woche: w }) => handy(w)).filter((m) => m != null);
  const jahr = () => [["Fokus", stunden(summe((w) => b(w)?.fokusMin)), `von ${stunden(summe(geplant))} Stunden`], ["Aufgaben erledigt", summe((w) => b(w)?.erledigt)], ["Tage, an denen du dran warst", summe((w) => b(w)?.aktiveTage)],
    handyWochen.length > 0 && ["Handy am Tag", formatDauer(handyWochen.reduce((s, m) => s + m, 0) / handyWochen.length)],
    ...gewohnheiten.map((g) => [g.titel, summe((w) => (w <= laufend ? wochenStand(g, w).fertig : 0)), `von ${summe((w) => (w <= laufend ? wochenStand(g, w).von : 0))}`])];
  const zeile = proTag ? `${formatDauer(fokus(gewaehlt))} Fokus und ${mitte?.handyMinSchnitt == null ? "keine Angabe zum" : formatDauer(mitte.handyMinSchnitt)} Handy am Tag`
    : ziel ? `${formatDauer(fokus(gewaehlt))} für „${ziel.titel}“` : null;
  const anders = daten.rueckblicke[gewaehlt]?.antworten?.anders;
  const achse = html`<${Monatsachse} wochen=${wochen.map((w) => w.woche)} />`;

  return html`<section class="verlauf" aria-label="Verlauf">
    <h1 class="titel">${jahresStand(heute) === "Vorlauf" ? "Das Jahr beginnt am 4. Januar" : jahresStand(heute)}</h1>
    <div class="chips">${[["fokus", "Fokus"], ...ziele.map((z) => [z.id, z.titel]), ["handy", "Handyzeit"], ...(gewohnheiten.length ? [["gewohnheiten", "Gewohnheiten"]] : [])].map(([k, w]) => html`<${Chip} key=${k} an=${was === k} tu=${() => setWas(k)}>${w}<//>`)}</div>
    ${was === "gewohnheiten" ? gewohnheiten.map((g) => { const s = streak(g, heute); return html`<div key=${g.id} class="jahresgitter"><p><b>${g.titel}</b> <span>${tageWort(s.laenge)} am Stück, längster Streak ${tageWort(s.laengster)}</span></p>
      <div class="kaestel" role="img" aria-label=${`${g.titel}: an ${tageWort(Object.keys(g.haken).length)} geschafft`} style=${{ gridTemplateColumns: `repeat(${wochen.length}, 1fr)` }}>${wochen.map((w) => html`<div key=${w.woche}>${tageDerWoche(w.woche).map((d) => html`<i key=${d} title=${d.split("-").reverse().join(".")} class=${geschafft(g, d) ? "an" : s.eisTage.includes(d) ? "eis" : d === heute ? "ist-heute" : ""} />`)}</div>`)}</div>${achse}</div>`; })
      : html`<div class="diagramm" ref=${feld} tabindex="0" role="slider" aria-label="Woche" aria-valuemin="1" aria-valuemax=${wochen.length} aria-valuenow=${wochen.findIndex((w) => w.woche === gewaehlt) + 1} aria-valuetext=${`Woche ${wochenNummer(gewaehlt)}, ${formatDauer(mitte?.fokusMin ?? 0)} Fokus`} onPointerDown=${waehle} onPointerMove=${waehle} onKeyDown=${taste}>
        <p class="wort">${proTag ? "Fokus am Tag" : ziel ? "Stunden in der Woche" : "Stunden in der Woche, der Strich ist dein Soll"}</p>
        <${Balkenreihe} name="Fokus" wochen=${wochen} wert=${fokus} soll=${soll} hoechstens=${hoechstens} gewaehlt=${gewaehlt} laufend=${laufend} />
        ${proTag && html`<p class="wort">Handy am Tag</p><${Balkenreihe} name="Handy" wochen=${wochen} wert=${handy} hoechstens=${hoechstens} gewaehlt=${gewaehlt} laufend=${laufend} />`}
        ${achse}</div>
      <div class="unterm"><div class="gewaehlte" aria-live="polite"><p><b>Woche ${wochenNummer(gewaehlt)}</b> ${formatSpanne(gewaehlt)}</p>
        ${zeile ? html`<p class="unter">${zeile}.</p>` : html`<${Zahlen} zeilen=${wochenZeilen(mitte, daten.gewohnheiten, gewaehlt)} />`}
        ${anders && html`<p class="zitat">${anders}</p>`}</div>
        ${!schmal && html`<div class="gewaehlte"><p><b>Ganzes Jahr</b> bis 31. Dezember</p><${Zahlen} zeilen=${jahr()} /></div>`}</div>`}
  </section>`;
}
