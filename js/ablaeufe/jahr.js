// Die Jahresplanung: eine Liste aus Teilen, jeder Teil ein kurzer Ablauf. Dazu "Ziel vertiefen", das es auch einzeln gibt.
import { html } from "../preact.js";
import { merke, merkeTiefe, schliesse, schliesseTeilAb, zeige } from "../aktionen-mehr.js";
import { setzeUi } from "../store.js";
import { JAHR, LEBEN, TIEFE } from "../logik/fragen.js";
import { HOECHSTENS } from "../logik/gewohnheit.js";
import { aktiveZiele } from "../logik/lage.js";
import { quartalAm } from "../logik/rueckblick.js";
import { Chip, Symbol, Textfeld, formatZahl } from "../teile/teile.js";
import { Gefuehrt } from "./gefuehrt.js";
import { Quartalsziel } from "./quartal.js";

// Die Teile je Ziel stehen in der Mitte, nach dem Blick auf das Ganze.
export const alleTeile = (daten) => [
  ...["rueck", "bild", "stand"].map((id) => ({ id, titel: JAHR[id].titel })),
  ...aktiveZiele(daten.ziele).map((z) => ({ id: `ziel_${z.id}`, titel: z.titel, zielId: z.id })),
  ...["nein", "alltag", "anfang"].map((id) => ({ id, titel: JAHR[id].titel })),
];
const istFertig = (t, daten) => Boolean(t.zielId ? daten.ziele[t.zielId].tiefe?.fertig : daten.rueckblicke["2027"]?.teile?.[t.id]);
export function jahresplanStand(daten) {
  const teile = alleTeile(daten);
  return { fertig: teile.filter((t) => istFertig(t, daten)).length, von: teile.length };
}
export const oeffneTeil = (t) => zeige(t.zielId ? { art: "tiefe", id: t.zielId, zurueck: "jahresplan" } : { art: "teil", id: t.id });

// Die Liste der Teile. Fertige haben einen Haken, der nächste ist markiert.
export function Teile({ daten, marke = false }) {
  const teile = alleTeile(daten);
  const dran = marke && teile.find((t) => !istFertig(t, daten));
  return html`<ol class="teile">${teile.map((t) => html`<li key=${t.id}><button type="button" onClick=${() => oeffneTeil(t)}><span>${t.titel}</span>${istFertig(t, daten) ? html`<${Symbol} name="haken" />` : t === dran ? html`<span class="marker">jetzt</span>` : ""}</button></li>`)}</ol>`;
}

export function Jahresplan({ daten }) {
  const teile = alleTeile(daten);
  const dran = teile.find((t) => !istFertig(t, daten));
  return html`<section class="ablauf" aria-label="Jahresplanung">
    <h1 class="titel">Dein Jahr 2027</h1>
    <p class="unter">${dran ? "Jeder Teil dauert 5 bis 10 Minuten. Mach einen oder alle, deine Antworten bleiben stehen." : "Alle Teile sind fertig. Tipp auf einen, um ihn zu lesen oder zu ändern."}</p>
    <${Teile} daten=${daten} marke=${true} />
    <div class="fuss"><button type="button" class="leise" onClick=${schliesse}>Zurück</button>
      ${dran && html`<button type="button" class="knopf" onClick=${() => oeffneTeil(dran)}>${dran === teile[0] ? "Anfangen" : "Weiter"}</button>`}</div>
  </section>`;
}

const DAUERN = [60, 120, 180, 240];

export function TeilAblauf({ id: teil, daten }) {
  const { titel, fragen } = JAHR[teil];
  const ziele = aktiveZiele(daten.ziele);
  const k = (name) => `${teil}_${name}`;
  const eigene = {
    noten: { hilfe: "1 heißt gar nicht, 10 heißt besser geht es nicht. Sei ehrlich.", zeigt: ({ a, setze }) => { const noten = a[k("noten")] ?? {};
      return html`<div class="noten">${LEBEN.map(([n, wort]) => html`<label key=${n}><span>${wort}</span><input type="range" min="1" max="10" value=${noten[n] ?? 5} onInput=${(e) => setze({ [k("noten")]: { ...noten, [n]: Number(e.target.value) } })} /><b>${noten[n] ?? "–"}</b></label>`)}</div>`; } },
    hebel: { zeigt: ({ a, setze }) => html`<div class="chips">${LEBEN.map(([n, wort]) => html`<${Chip} key=${n} an=${a[k("hebel")] === wort} tu=${() => setze({ [k("hebel")]: wort })}>${wort}<//>`)}</div>` },
    zeiten: { hilfe: "So viel plant der Kalender höchstens ein. Lieber wenig und jeden Tag.", zeigt: ({ a, setze }) => { const z = a[k("zeiten")] ?? daten.profil.zeiten; const s = (teilZ) => setze({ [k("zeiten")]: { ...z, ...teilZ } });
      return html`${[["schultag", "An Schultagen ab"], ["frei", "An freien Tagen ab"]].map(([n, wort]) => html`<div class="zeitblock" key=${n}><span>${wort}</span>
        <input class="feld uhrzeit" type="time" aria-label=${wort} value=${z[n].start} onInput=${(e) => e.target.value && s({ [n]: { ...z[n], start: e.target.value } })} />
        <div class="chips">${DAUERN.map((m) => html`<${Chip} key=${m} an=${z[n].min === m} tu=${() => s({ [n]: { ...z[n], min: m } })}>${m / 60} h<//>`)}</div></div>`)}`; } },
    gewohnheiten: { hilfe: "Höchstens drei, und so klein, dass sie auch an einem schlechten Tag gehen.", zeigt: ({ a, setze }) => { const da = Object.values(daten.gewohnheiten).map((g) => g.titel); const neu = a[k("gewohnheiten")] ?? [];
      return html`${da.map((t) => html`<p class="unter" key=${t}>${t}</p>`)}${Array.from({ length: Math.max(0, HOECHSTENS - da.length) }, (_, i) => html`<input key=${i} class="feld zeile" maxlength="60" autocomplete="off" aria-label=${`Gewohnheit ${i + 1}`} placeholder=${["10 Seiten lesen", "", ""][i]} value=${neu[i] ?? ""}
        onInput=${(e) => setze({ [k("gewohnheiten")]: [0, 1, 2].map((j) => (j === i ? e.target.value : neu[j] ?? "")) })} />`)}`; } },
    schritte: { hilfe: "So klein, dass du ihn in einem Block schaffst.", zeigt: ({ a, setze }) => { const s = a[k("schritte")] ?? {};
      return ziele.map((z) => html`<label key=${z.id}>${z.titel}<input class="feld" maxlength="120" autocomplete="off" value=${s[z.id] ?? ""} onInput=${(e) => setze({ [k("schritte")]: { ...s, [z.id]: e.target.value } })} /></label>`); } },
  };
  const schritte = () => Object.entries(fragen).map(([name, frage]) => ({ key: k(name), frage, ...eigene[name] }));
  const antworten = daten.rueckblicke["2027"]?.antworten ?? {};
  const fertig = daten.rueckblicke["2027"]?.teile?.[teil];
  const offen = schritte().findIndex((s) => antworten[s.key] == null || antworten[s.key] === "");
  // Nur die Antworten dieses Teils ändern sich, die übrigen bleiben, wie sie gerade gespeichert sind.
  const alle = (a) => ({ ...daten.rueckblicke["2027"]?.antworten, ...Object.fromEntries(Object.entries(a).filter(([x]) => x.startsWith(`${teil}_`))) });
  return html`<${Gefuehrt} kopf=${titel} schritte=${schritte} start=${fertig ? 0 : Math.max(0, offen)} antworten=${antworten}
    merke=${(a) => merke("2027", "jahr", alle(a))} fertig=${(a) => schliesseTeilAb(teil, alle(a), alleTeile(daten).filter((t) => !t.zielId).map((t) => t.id))} zu=${() => zeige({ art: "jahresplan" })} />`;
}

export function TiefeAblauf({ id, zurueck, schritt, daten, heute }) {
  const z = daten.ziele[id];
  const q = quartalAm(heute);
  const zitat = (text) => text && html`<p class="zitat">${text}</p>`;
  const frage = (key, davor) => ({ key, frage: TIEFE[key], ...(davor && { zeigt: ({ a, setze }) => html`${zitat(a[davor])}<${Textfeld} wert=${a[key]} name=${TIEFE[key]} tu=${(t) => setze({ [key]: t })} />` }) });
  const schritte = () => [
    { key: "passt", frage: "Ist das noch das richtige Ziel?", hilfe: "Es soll dich ein bisschen nervös machen, aber du musst daran glauben.", zeigt: ({ a, setze }) => html`
      <label>Was willst du erreichen?<input class="feld" maxlength="120" value=${a.titel} onInput=${(e) => setze({ titel: e.target.value })} /></label>
      <label class="zahlzeile"><span>Am 31.12.</span><input class="feld" inputmode="decimal" value=${a.zielwert} onInput=${(e) => setze({ zielwert: e.target.value })} /><span>${z.einheit}</span></label>` },
    frage("warum1"), frage("warum2", "warum1"), frage("anders"), frage("sonst"), frage("wer"),
    { key: "satz", frage: "Dein Warum in einem Satz.", hilfe: "Den siehst du, wenn du keinen Bock hast.", zeigt: ({ a, setze }) => html`${zitat(a.warum2)}${zitat(a.anders)}
      <input class="feld weit" maxlength="200" aria-label="Warum" value=${a.satz} onInput=${(e) => setze({ satz: e.target.value })} />` },
    { key: "wenn", frage: "Was wird dich am ehesten davon abhalten, und was machst du dann?", zeigt: ({ a, setze }) => html`
      <label>Wenn<input class="feld" maxlength="160" placeholder="ich nach der Schule zum Handy greife" value=${a.wenn} onInput=${(e) => setze({ wenn: e.target.value })} /></label>
      <label>dann<input class="feld" maxlength="160" placeholder="lege ich es in die Küche und öffne die Liste" value=${a.dann} onInput=${(e) => setze({ dann: e.target.value })} /></label>` },
    { key: "klein", frage: "Was davon schaffst du an einem schlechten Tag in 10 Minuten?", zeigt: ({ a, setze }) => html`<input class="feld weit" maxlength="120" aria-label="Kleine Version" value=${a.klein} onInput=${(e) => setze({ klein: e.target.value })} />` },
    { key: "quartal", frage: `Was muss bis ${q.kurz} passiert sein?`, hilfe: "Höchstens drei Meilensteine, die du abhaken kannst.", zeigt: ({ a, setze }) => html`<${Quartalsziel} ziel=${z} q=${q} wert=${a} tu=${setze} />` },
  ];
  const t = z.tiefe ?? {};
  const antworten = { titel: z.titel, zielwert: formatZahl(z.ziel), ...Object.fromEntries(Object.keys(TIEFE).map((k) => [k, t[k] ?? ""])),
    satz: z.warum ?? "", wenn: z.wenn ?? "", dann: z.dann ?? "", klein: z.klein ?? "", meilensteine: z.quartale?.[q.nr]?.meilensteine?.map((m) => m.text) ?? [] };
  // Angefangen, aber nicht fertig: bei der ersten leeren Frage weiter.
  const offen = z.tiefe && !t.fertig ? schritte().findIndex((s) => s.key in antworten && !antworten[s.key]) : 0;
  const zu = () => (zurueck ? zeige({ art: zurueck }) : (schliesse(), setzeUi({ ziel: id })));
  return html`<${Gefuehrt} kopf=${z.titel} schritte=${schritte} start=${schritt ?? (offen < 0 ? 9 : offen)} antworten=${antworten}
    merke=${(a) => merkeTiefe(id, a, q.nr)} fertig=${(a) => { const ok = merkeTiefe(id, a, q.nr, true); if (ok) zu(); return ok; }} zu=${zu} />`;
}
