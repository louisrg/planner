// Zwei kurze Bildschirme rund um den Tag: abends abschließen, nach einer Pause neu anfangen.
import { html, useState } from "../preact.js";
import { hakeGewohnheit, schliesse, schliesseTagAb, starteNeu, weiterOhneNeustart } from "../aktionen-mehr.js";
import { formatUhr, plusTage, wochenKey } from "../logik/datum.js";
import { geschafft, vorgesehen } from "../logik/gewohnheit.js";
import { aufgabenDesTages } from "../logik/kalender.js";
import { aktiveZiele } from "../logik/lage.js";
import { rangfolge } from "../logik/planung.js";
import { Chip, Kaestchen } from "../teile/teile.js";
import { Gefuehrt } from "./gefuehrt.js";

const nachName = (liste) => liste.filter((x, i) => liste.findIndex((y) => y.titel === x.titel) === i);

export function AbendAblauf({ daten, heute }) {
  const morgen = plusTage(heute, 1);
  // Beim Öffnen festgehalten: Was hier abgehakt wird, soll nicht unter dem Finger verschwinden.
  const [offene] = useState(() => aufgabenDesTages(heute, daten.aufgaben).filter((a) => a.status === "offen"));
  const [fehlt] = useState(() => Object.values(daten.gewohnheiten).filter((g) => vorgesehen(g, heute) && !geschafft(g, heute)).map((g) => g.id));
  const morgige = aufgabenDesTages(morgen, daten.aufgaben).filter((a) => a.status === "offen");
  const wochenziele = (daten.wochen[wochenKey(morgen)]?.ziele ?? []).filter((x) => !x.erledigt && x.text).map((x) => x.text).join(", ");
  const lose = Object.values(daten.aufgaben).filter((a) => a.status === "offen" && !a.datum);

  const wahlen = (a) => nachName([...offene.filter((x) => (a.offen?.[x.id] ?? "morgen") === "morgen"), ...morgige, ...rangfolge(lose, heute).slice(0, 3)]).slice(0, 6);
  const schritte = (a) => [
    offene.length > 0 && { key: "offen", frage: offene.length === 1 ? "Eine Aufgabe ist noch offen." : `${offene.length} Aufgaben sind noch offen.`, zeigt: ({ setze }) => html`<ul class="wahlliste">${offene.map((x) => {
      const nimm = (v) => setze({ offen: { ...a.offen, [x.id]: v } });
      return html`<li key=${x.id}><span>${x.titel}</span><span class="chips">${[["morgen", "Morgen"], ["erledigt", "Erledigt"], ["weg", "Streichen"]].map(([k, w]) => html`<${Chip} key=${k} an=${(a.offen?.[x.id] ?? "morgen") === k} tu=${() => nimm(k)}>${w}<//>`)}</span></li>`;
    })}</ul>` },
    fehlt.length > 0 && { key: "gewohnheiten", frage: "Hast du das heute gemacht?", zeigt: () => html`<ul class="danach">${fehlt.map((id) => daten.gewohnheiten[id]).filter(Boolean).map((g) => html`<li key=${g.id}>
      <${Kaestchen} an=${geschafft(g, heute)} name=${g.titel} tu=${() => hakeGewohnheit(g.id, heute)} /><button type="button" class="was breit" onClick=${() => hakeGewohnheit(g.id, heute)}>${g.titel}</button></li>`)}</ul>` },
    { key: "erste", frage: "Womit fängst du morgen an?", hilfe: wochenziele && `Diese Woche: ${wochenziele}.`, zeigt: ({ setze }) => html`
      <div class="auswahl">${wahlen(a).map((x) => html`<button type="button" key=${x.id} aria-pressed=${a.wahl === x.id ? "true" : "false"} onClick=${() => setze({ wahl: x.id, text: "", handgriff: x.handgriff ?? "" })}>${x.titel}${x.datum === morgen ? html` <small>${formatUhr(x.von)}</small>` : ""}</button>`)}</div>
      <input class="feld weit" maxlength="120" autocomplete="off" aria-label="Etwas anderes" placeholder=${wahlen(a).length ? "Oder etwas anderes" : "Eine Aufgabe"} value=${a.text} onInput=${(e) => setze({ text: e.target.value, wahl: e.target.value ? "neu" : null })} />
      ${a.wahl === "neu" && html`<div class="chips">${aktiveZiele(daten.ziele).map((z) => html`<${Chip} key=${z.id} an=${a.zielId === z.id} tu=${() => setze({ zielId: a.zielId === z.id ? null : z.id })}>${z.titel}<//>`)}</div>`}` },
    a.wahl && { key: "handgriff", frage: "Was ist der allererste Handgriff?", hilfe: "So klein, dass du ihn auch ohne Lust machst.", zeigt: ({ setze }) => html`<input class="feld weit" maxlength="120" autocomplete="off" aria-label="Erster Handgriff" placeholder="Laptop auf, Liste öffnen" value=${a.handgriff} onInput=${(e) => setze({ handgriff: e.target.value })} />` },
  ].filter(Boolean);

  return html`<${Gefuehrt} kopf="Tag abschließen" schritte=${schritte} antworten=${{ offen: {}, wahl: null, text: "", zielId: null, handgriff: "" }} ende="Gute Nacht" fertig=${(a) => schliesseTagAb(offene, a)} zu=${schliesse} />`;
}

export function Neustart({ daten, heute, tage }) {
  const [text, setText] = useState("");
  const offene = rangfolge(Object.values(daten.aufgaben).filter((a) => a.status === "offen" && (!a.datum || a.datum <= heute)), heute);
  const kurz = [...offene].sort((a, b) => a.dauerMin - b.dauerMin)[0];
  const klein = aktiveZiele(daten.ziele).filter((z) => z.klein);
  const wahl = nachName([...offene.slice(0, 1).map((a) => ({ titel: a.titel, dauer: a.dauerMin, id: a.id })), ...(kurz ? [{ titel: kurz.titel, dauer: kurz.dauerMin, id: kurz.id }] : []),
    ...klein.map((z) => ({ titel: z.klein, dauer: 10, zielId: z.id }))]).slice(0, 4);
  return html`<section class="ablauf" aria-label="Neustart">
    <h1 class="gross">${tage} Tage Pause.</h1><p class="unter">Weiter geht es mit einer Aufgabe. Alles, was liegen geblieben ist, verliert seine Zeit und wartet im Kalender.</p>
    <div class="auswahl">${wahl.map((w) => html`<button type="button" key=${w.titel} onClick=${() => starteNeu(w)}>${w.titel} <small>${w.dauer} min</small></button>`)}</div>
    <form onSubmit=${(e) => { e.preventDefault(); if (text.trim()) starteNeu({ titel: text }); }}>
      <input class="feld weit" maxlength="120" autocomplete="off" aria-label="Etwas anderes" placeholder=${wahl.length ? "Oder etwas anderes" : "Womit fängst du an?"} value=${text} onInput=${(e) => setText(e.target.value)} />
      <div class="fuss"><button type="button" class="leise" onClick=${weiterOhneNeustart}>Alles lassen, wie es ist</button>${text.trim() && html`<button class="knopf" type="submit">Damit anfangen</button>`}</div></form>
  </section>`;
}
