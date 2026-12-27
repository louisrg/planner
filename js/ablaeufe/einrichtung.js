// Beim ersten Öffnen: je Bereich ein Ziel, dann die Zeiten. Eine Frage pro Bildschirm.
import { html, useLayoutEffect, useRef, useState } from "../preact.js";
import { VORGABE_ZEITEN, richteEin } from "../aktionen.js";
import { zeigeAnsicht } from "../store.js";
import { formatStunden, minAusUhr } from "../logik/datum.js";
import { BEREICHE, etappenVorschlag } from "../logik/lage.js";
import { Chip, zahlAusText } from "../teile/teile.js";

const NAMEN = { business: "Business", koerper: "Körper", kopf: "Kopf" };
const BEISPIELE = {
  business: [["Kunden", "selbst"], ["€ im Monat", "selbst"], ["Erstgespräche", "aufgaben"]],
  koerper: [["Trainings", "aufgaben"], ["kg Körpergewicht", "selbst"], ["kg Bankdrücken", "selbst"]],
  kopf: [["Bücher", "selbst"], ["Lerneinheiten", "aufgaben"], ["Stunden Handy am Tag", "selbst"]],
};
const SCHRITTE = ["los", ...BEREICHE.flatMap((b) => [`${b}:was`, `${b}:zahl`, `${b}:warum`]), "schule", "zeiten"];
const MERKER = "planner.einrichtung";
const leeresZiel = { titel: "", einheit: "", start: "0", ziel: "", zaehlweise: "selbst", warum: "" };
const anfang = { schritt: 0, ziele: { business: leeresZiel, koerper: leeresZiel, kopf: leeresZiel }, ohne: [], schule: { an: true, von: "08:00", bis: "15:00" },
  schulStart: VORGABE_ZEITEN.schultag.start, schulMin: 120, freiStart: VORGABE_ZEITEN.frei.start, freiMin: 180, schluss: VORGABE_ZEITEN.schluss };

// Halb fertige Eingaben überstehen das Neuladen auf diesem Gerät.
const lies = () => { try { return { ...anfang, ...JSON.parse(localStorage.getItem(MERKER)) }; } catch { return anfang; } };

export function Einrichtung() {
  const [e, setRoh] = useState(lies);
  const [meldung, setMeldung] = useState("");
  const form = useRef();
  const setE = (teil) => { const neu = { ...e, ...teil }; setRoh(neu); try { localStorage.setItem(MERKER, JSON.stringify(neu)); } catch { /* gilt dann bis zum Neuladen */ } };
  const schritt = SCHRITTE[e.schritt];
  const [bereich, was] = schritt.split(":");
  const z = e.ziele[bereich];
  const setZ = (teil) => setE({ ziele: { ...e.ziele, [bereich]: { ...z, ...teil } } });
  useLayoutEffect(() => { form.current.querySelector("input.feld")?.focus(); }, [e.schritt]);

  const geh = (n, teil = {}) => { setMeldung(""); setE({ ...teil, schritt: n }); };
  const naechster = (von = e.schritt) => von + 1;
  const ueberspringe = () => geh(SCHRITTE.indexOf(`${bereich}:warum`) + 1, { ohne: [...new Set([...e.ohne, bereich])] });
  function zurueck() {
    let n = e.schritt - 1;
    while (n > 0 && e.ohne.includes(SCHRITTE[n].split(":")[0]) && !SCHRITTE[n].endsWith(":was")) n--;
    geh(n);
  }

  function weiter(ev) {
    ev.preventDefault();
    if (was === "was") {
      if (!z.titel.trim()) return setMeldung("Ein Satz genügt.");
      return geh(naechster(), { ohne: e.ohne.filter((b) => b !== bereich) });
    }
    if (was === "zahl") {
      const [s, zi] = [zahlAusText(z.start), zahlAusText(z.ziel)];
      if (s == null || zi == null || !z.einheit.trim()) return setMeldung("Zahl und Einheit fehlen noch.");
      if (s === zi) return setMeldung("Start und Ziel sind gleich.");
    }
    if (schritt === "zeiten") return fertig();
    if (schritt === "schule" && e.ohne.length === 3) return setMeldung("Mindestens ein Ziel brauchst du. Geh zurück und trag eins ein.");
    if (schritt === "schule" && e.schule.an && !(e.schule.von && e.schule.bis && minAusUhr(e.schule.bis) > minAusUhr(e.schule.von))) return setMeldung("Die Zeiten passen nicht zusammen.");
    return geh(naechster());
  }

  function fertig() {
    if (![e.schulStart, e.freiStart, e.schluss].every(Boolean)) return setMeldung("Eine Uhrzeit fehlt noch.");
    const ziele = BEREICHE.filter((b) => !e.ohne.includes(b)).map((b) => {
      const x = e.ziele[b];
      const [start, ziel] = [zahlAusText(x.start), zahlAusText(x.ziel)];
      return { bereich: b, titel: x.titel.trim(), einheit: x.einheit.trim(), start, ziel, aktuell: start, zaehlweise: x.zaehlweise, etappen: etappenVorschlag(start, ziel), warum: x.warum.trim() };
    });
    const von = minAusUhr(e.schule.von || "08:00");
    const ok = richteEin({
      ziele, zeiten: { schultag: { start: e.schulStart, min: e.schulMin }, frei: { start: e.freiStart, min: e.freiMin }, schluss: e.schluss },
      schule: e.schule.an ? { von, dauerMin: minAusUhr(e.schule.bis) - von } : null,
    });
    if (!ok) return undefined;
    try { localStorage.removeItem(MERKER); } catch { /* egal */ }
    return zeigeAnsicht("kalender");
  }

  const dauer = (name) => html`<div class="chips">${[60, 120, 180, 240].map((m) => html`<${Chip} key=${m} an=${e[name] === m} tu=${() => setE({ [name]: m })}>${m / 60} h<//>`)}</div>`;
  const zeit = (wert, tu, wort) => html`<input class="feld uhrzeit" type="time" aria-label=${wort} value=${wert} onInput=${(x) => tu(x.target.value)} />`;

  return html`<form class="ablauf" ref=${form} onSubmit=${weiter}>
    ${e.schritt > 0 && html`<p class="meta">${e.schritt} / ${SCHRITTE.length - 1}</p>`}
    ${schritt === "los" && html`<h1 class="gross">2027.</h1><p class="unter">Drei Bereiche, je ein Ziel. Das dauert 5 Minuten, und du kannst später alles ändern.</p>`}
    ${was === "was" && html`<h1 class="frage">Was willst du im Bereich ${NAMEN[bereich]} bis Ende 2027 erreicht haben?</h1>
      <input class="feld weit" maxlength="120" aria-label="Ziel" value=${z.titel} onInput=${(x) => setZ({ titel: x.target.value })} />`}
    ${was === "zahl" && html`<h1 class="frage">Woran erkennst du am 31.12., dass du es geschafft hast? Eine Zahl.</h1>
      <div class="reihe"><label>Am 31.12.<input class="feld" inputmode="decimal" value=${z.ziel} onInput=${(x) => setZ({ ziel: x.target.value })} /></label>
        <label>Einheit<input class="feld" maxlength="30" value=${z.einheit} onInput=${(x) => setZ({ einheit: x.target.value })} /></label>
        <label>Heute<input class="feld" inputmode="decimal" value=${z.start} onInput=${(x) => setZ({ start: x.target.value })} /></label></div>
      <div class="chips">${BEISPIELE[bereich].map(([w, zw]) => html`<${Chip} key=${w} an=${z.einheit === w} tu=${() => setZ({ einheit: w, zaehlweise: zw })}>${w}<//>`)}</div>
      <p class="unter">Wie wird gezählt?</p>
      <div class="chips"><${Chip} an=${z.zaehlweise === "selbst"} tu=${() => setZ({ zaehlweise: "selbst" })}>Ich trage selbst ein<//><${Chip} an=${z.zaehlweise === "aufgaben"} tu=${() => setZ({ zaehlweise: "aufgaben" })}>Jede erledigte Aufgabe zählt<//></div>`}
    ${was === "warum" && html`<h1 class="frage">Warum willst du das?</h1><input class="feld weit" maxlength="200" aria-label="Warum" value=${z.warum} onInput=${(x) => setZ({ warum: x.target.value })} />
      <p class="unter">Den Satz siehst du, wenn du mal keinen Bock hast.</p>`}
    ${schritt === "schule" && html`<h1 class="frage">Wann bist du in der Schule?</h1>
      <div class="chips"><${Chip} an=${e.schule.an} tu=${() => setE({ schule: { ...e.schule, an: true } })}>Mo bis Fr<//><${Chip} an=${!e.schule.an} tu=${() => setE({ schule: { ...e.schule, an: false } })}>Trage ich selbst ein<//></div>
      ${e.schule.an && html`<div class="zeiten">${zeit(e.schule.von, (v) => setE({ schule: { ...e.schule, von: v } }), "Von")}<span>bis</span>${zeit(e.schule.bis, (v) => setE({ schule: { ...e.schule, bis: v } }), "Bis")}</div>`}`}
    ${schritt === "zeiten" && html`<h1 class="frage">Wann arbeitest du an deinen Zielen?</h1>
      <div class="zeitblock"><span>An Schultagen ab</span>${zeit(e.schulStart, (v) => setE({ schulStart: v }), "Schultage ab")}${dauer("schulMin")}</div>
      <div class="zeitblock"><span>An freien Tagen ab</span>${zeit(e.freiStart, (v) => setE({ freiStart: v }), "Freie Tage ab")}${dauer("freiMin")}</div>
      <div class="zeitblock"><span>Spätestens Schluss um</span>${zeit(e.schluss, (v) => setE({ schluss: v }), "Schluss")}</div>
      <p class="unter">Das sind ${formatStunden(e.schulMin * 5 + e.freiMin * 2).replace(/:00$/, "")} Stunden pro Woche.</p>`}
    <p class="alarm" role="alert">${meldung}</p>
    <div class="fuss">${e.schritt > 0 && html`<button type="button" class="leise" onClick=${zurueck}>Zurück</button>`}
      ${was === "was" && html`<button type="button" class="leise" onClick=${ueberspringe}>Überspringen</button>`}
      <button class="knopf" type="submit">${schritt === "los" ? "Los" : schritt === "zeiten" ? "Fertig" : "Weiter"}</button></div>
  </form>`;
}
