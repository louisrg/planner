// Der Wochenrückblick: Zahlen, drei Fragen, und am Ende steht die neue Woche im Kalender.
import { html } from "../preact.js";
import { artDerWoche, merke, offeneDerWoche, schliesse, schliesseWocheAb, zahlenDerWoche } from "../aktionen-mehr.js";
import { formatDauer, formatKurz, formatSpanne, nachbarWoche, tageDerWoche } from "../logik/datum.js";
import { BREMSEN, WOCHE } from "../logik/fragen.js";
import { aktiveZiele } from "../logik/lage.js";
import { wochenStand } from "../logik/gewohnheit.js";
import { etappeVon, freieBloecke, quartalAm, wegVon } from "../logik/rueckblick.js";
import { Chip, Textfeld, formatZahl } from "../teile/teile.js";
import { Gefuehrt, Zahlen, standSchritt } from "./gefuehrt.js";

export const wochenZeilen = (b, gewohnheiten, woche) => [
  ["Fokus", formatDauer(b?.fokusMin ?? 0), `von ${formatDauer(b?.sollMin ?? 0)}`],
  ["Aufgaben erledigt", b?.erledigt ?? 0, `von ${b?.geplant ?? 0}`],
  ["Tage, an denen du dran warst", b?.aktiveTage ?? 0],
  b?.handyMinSchnitt != null && ["Handy am Tag", formatDauer(b.handyMinSchnitt)],
  b?.keinBock?.gedrueckt > 0 && ["Kein Bock", b.keinBock.gedrueckt, `davon ${b.keinBock.gestartet} trotzdem angefangen`],
  ...Object.values(gewohnheiten).map((g) => { const s = wochenStand(g, woche); return s.von > 0 && [g.titel, s.fertig, `von ${s.von}`]; }),
];

const ARTEN = [["normal", "Normale Woche"], ["klausur", "Klausurwoche"], ["ferien", "Ferien"]];

export function WocheAblauf({ id: woche, daten, heute }) {
  const da = daten.rueckblicke[woche];
  const ziele = aktiveZiele(daten.ziele);
  const neu = nachbarWoche(woche, 1);
  const offene = offeneDerWoche(woche);
  const w = daten.wochen[neu];
  const q = quartalAm(tageDerWoche(neu)[3]);     // das Quartal der neuen Woche

  const planSchritt = (z) => ({
    key: `plan-${z.id}`, frage: `Was schaffst du nächste Woche für „${z.titel}“?`,
    hilfe: `${wegVon(z, q.nr) ? `Dein Weg: ${wegVon(z, q.nr)}. ` : ""}Ziel bis ${q.kurz}: ${formatZahl(etappeVon(z, q.nr))} ${z.einheit}.`,
    zeigt: ({ a, setze }) => {
      const mein = { text: "", bloecke: 2, ...a.plan?.[z.id] };
      const setzeMein = (teil) => setze({ plan: { ...a.plan, [z.id]: { ...mein, ...teil } } });
      const vorschlaege = [...new Set([
        ...(z.quartale?.[q.nr]?.meilensteine ?? []).filter((m) => !m.erledigt).map((m) => m.text),
        ...Object.values(daten.aufgaben).filter((x) => x.status === "offen" && !x.datum && x.zielId === z.id).map((x) => x.titel),
        daten.wochen[woche]?.ziele?.find((x) => x.zielId === z.id)?.text,
      ].filter(Boolean))].slice(0, 4);
      const art = artDerWoche(a);
      const stand = { ...daten, wochen: { ...daten.wochen, [neu]: { ...w, ferien: art === "ferien", klausur: art === "klausur" } } };
      const mitgenommen = offene.filter((x) => a.offen?.[x.id] !== "weg").length;
      const verplant = Object.values(a.plan ?? {}).reduce((n, p) => n + (p.text?.trim() ? p.bloecke ?? 0 : 0), 0);
      const frei = freieBloecke(neu, { heute, daten: stand }) - mitgenommen - verplant;
      return html`<${Textfeld} wert=${mein.text} name="Wochenziel" zeilen=${1} tu=${(text) => setzeMein({ text: text.replace(/\n/g, " ").slice(0, 120) })} />
        ${vorschlaege.length > 0 && html`<div class="chips">${vorschlaege.map((v) => html`<${Chip} key=${v} an=${mein.text === v} tu=${() => setzeMein({ text: v.slice(0, 120) })}>${v}<//>`)}</div>`}
        <p class="unter">Wie viele Blöcke zu 50 Minuten brauchst du dafür?</p>
        <div class="chips">${[0, 1, 2, 3, 4, 5].map((n) => html`<${Chip} key=${n} an=${mein.bloecke === n} tu=${() => setzeMein({ bloecke: n })}>${n}<//>`)}</div>
        <p class="meta abstand" role="status">${frei >= 0 ? `Platz ist noch für ${frei} ${frei === 1 ? "Block" : "Blöcke"}.` : `${-frei} ${frei === -1 ? "Block passt" : "Blöcke passen"} nicht mehr in die Woche.`}</p>`;
    },
  });

  const schritte = () => [
    { key: "zahlen", frage: "Deine Woche", hilfe: formatSpanne(woche), zeigt: () => html`<${Zahlen} zeilen=${wochenZeilen(zahlenDerWoche(woche, daten), daten.gewohnheiten, woche)} />` },
    standSchritt(ziele, formatZahl),
    { key: "gut", frage: WOCHE.gut },
    { key: "bremse", frage: WOCHE.bremse, zeigt: ({ a, setze }) => html`<div class="chips">${BREMSEN.map((b) => html`<${Chip} key=${b} an=${a.bremse === b} tu=${() => setze({ bremse: a.bremse === b ? "" : b })}>${b}<//>`)}</div>
      <${Textfeld} wert=${a.bremseText} name="Genauer" zeilen=${2} platzhalter="Was genau?" tu=${(bremseText) => setze({ bremseText })} />` },
    { key: "anders", frage: WOCHE.anders, hilfe: "Eine Sache genügt." },
    offene.length > 0 && { key: "offen", frage: offene.length === 1 ? "Eine Aufgabe ist offen geblieben." : `${offene.length} Aufgaben sind offen geblieben.`,
      zeigt: ({ a, setze }) => html`<ul class="wahlliste">${offene.map((x) => { const weg = a.offen?.[x.id] === "weg"; const nimm = (v) => setze({ offen: { ...a.offen, [x.id]: v } });
        return html`<li key=${x.id}><span>${x.titel} <small>${formatKurz(x.datum)}</small></span><span class="chips"><${Chip} an=${!weg} tu=${() => nimm("mit")}>Mitnehmen<//><${Chip} an=${weg} tu=${() => nimm("weg")}>Streichen<//></span></li>`; })}</ul>` },
    { key: "artWoche", frage: "Was für eine Woche kommt?", hilfe: `${formatSpanne(neu)}. In einer Klausurwoche plant der Kalender nur die Hälfte ein.`,
      zeigt: ({ a, setze }) => html`<div class="chips">${ARTEN.map(([k, wort]) => html`<${Chip} key=${k} an=${(a.artWoche ?? "normal") === k} tu=${() => setze({ artWoche: k })}>${wort}<//>`)}</div>` },
    ...ziele.map(planSchritt),
  ].filter(Boolean);

  const anfang = { artWoche: w?.ferien ? "ferien" : w?.klausur ? "klausur" : "normal",
    plan: Object.fromEntries((w?.ziele ?? []).map((x) => [x.zielId, { text: x.text, bloecke: 0 }])), ...da?.antworten };
  return html`<${Gefuehrt} kopf="Wochenrückblick" schritte=${schritte} start=${da?.schritt ?? 0} antworten=${anfang} ende="In den Kalender"
    merke=${(a, n) => merke(woche, "woche", a, n)} fertig=${(a) => schliesseWocheAb(woche, a)} zu=${schliesse} />`;
}
