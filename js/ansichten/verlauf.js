// Der Verlauf: je Zahl eine große Angabe für diese Woche und breite Säulen für die letzten Wochen, mit der Zahl darüber.
import { html, useState } from "../preact.js";
import { zahlenDerWoche } from "../aktionen-mehr.js";
import { formatDauer, formatStunden, nachbarWoche, tageDerWoche, wochenKey, wochenNummer } from "../logik/datum.js";
import { aktiveZiele, jahresStand, leiste } from "../logik/lage.js";
import { verfuegbar } from "../logik/rechnen.js";
import { Chip } from "../teile/teile.js";
import { Zahlen } from "../ablaeufe/gefuehrt.js";

// werte: [{ woche, wert, soll, text }]. Die letzte Säule ist die laufende Woche und als einzige gelb. Der Strich ist das Soll.
function Saeulen({ werte, name }) {
  const hoechstens = Math.max(1, ...werte.flatMap((s) => [s.wert, s.soll ?? 0]));
  const h = (m) => `${Math.min(100, (m / hoechstens) * 100)}%`;
  return html`<div class="saeulen" role="img" aria-label=${`${name}: ${werte.map((s) => `Woche ${wochenNummer(s.woche)} ${s.text || "nichts"}`).join(", ")}`}>${werte.map((s, i) => html`<div key=${s.woche} class=${i === werte.length - 1 ? "laufend" : ""}>
    <small>${s.text}</small><span><i style=${{ height: s.wert > 0 ? `max(4px, ${h(s.wert)})` : 0 }} />${s.soll > 0 && html`<u style=${{ bottom: h(s.soll) }} />`}</span><small>${wochenNummer(s.woche)}</small></div>`)}</div>`;
}

const Kopf = ({ titel, zahl, dazu }) => html`<p class="wort">${titel}</p><p class="kennzahl"><b>${zahl}</b> <span>${dazu}</span></p>`;

export function Verlauf({ daten, schmal, heute }) {
  const [was, setWas] = useState("alle");
  const laufend = wochenKey(heute);
  const vorige = nachbarWoche(laufend, -1);
  const wochen = Array.from({ length: schmal ? 8 : 12 }, (_, i) => nachbarWoche(laufend, i - (schmal ? 7 : 11)));
  const b = (w) => (w <= laufend ? zahlenDerWoche(w, daten) : null);
  const ziele = aktiveZiele(daten.ziele);
  const ziel = ziele.find((z) => z.id === was);
  const fokus = (w) => (ziel ? b(w)?.zielMin?.[ziel.id] : b(w)?.fokusMin) ?? 0;
  const soll = (w) => (ziel ? null : b(w)?.sollMin ?? null);
  const handy = (w) => b(w)?.handyMinSchnitt ?? null;
  const limit = daten.profil.handy?.zielMin ?? null;
  const mitHandy = wochen.some((w) => handy(w) != null);
  const dieseWoche = b(laufend);

  // Das ganze Jahr. Für kommende Wochen zählt, was er sich vorgenommen hat.
  const alle = leiste(daten.profil.eingerichtetAm, heute).map((x) => x.woche);
  const summe = (wert) => alle.reduce((s, w) => s + (wert(w) ?? 0), 0);
  const geplant = (w) => (w > laufend ? tageDerWoche(w).reduce((s, d) => s + verfuegbar(d, daten.profil, daten.wochen[w]), 0) : b(w)?.sollMin ?? 0);
  const handyWochen = alle.map(handy).filter((m) => m != null);
  const jahr = [["Fokus", Math.round(summe((w) => b(w)?.fokusMin) / 60), `von ${Math.round(summe(geplant) / 60)} Stunden`], ["Aufgaben erledigt", summe((w) => b(w)?.erledigt)], ["Tage, an denen du dran warst", summe((w) => b(w)?.aktiveTage)],
    handyWochen.length > 0 && ["Handy am Tag", formatDauer(handyWochen.reduce((s, m) => s + m, 0) / handyWochen.length)]];

  // Am MacBook steht das Jahr links unter dem Fokus, am Handy als Letztes.
  const ganzesJahr = html`<div class="kasten"><p class="wort">Ganzes Jahr, bis 31. Dezember</p><${Zahlen} zeilen=${jahr} /></div>`;

  return html`<section class="verlauf" aria-label="Verlauf">
    <h1 class="titel">${jahresStand(heute) === "Vorlauf" ? "Das Jahr beginnt am 4. Januar" : jahresStand(heute)}</h1>
    <div class="zweispaltig"><div>
      <div class="kasten">
        <${Kopf} titel="Fokus" zahl=${formatDauer(fokus(laufend))} dazu=${soll(laufend) != null ? `von ${formatDauer(soll(laufend))} diese Woche` : "diese Woche"} />
        <div class="chips"><${Chip} an=${!ziel} tu=${() => setWas("alle")}>Alles<//>${ziele.map((z) => html`<${Chip} key=${z.id} an=${was === z.id} tu=${() => setWas(z.id)}>${z.titel}<//>`)}</div>
        <${Saeulen} name="Fokus" werte=${wochen.map((w) => ({ woche: w, wert: fokus(w), soll: soll(w), text: fokus(w) > 0 ? formatStunden(fokus(w)) : "" }))} />
        <p class="meta">Letzte Woche ${formatDauer(fokus(vorige))}${ziel ? "." : ". Der Strich ist dein Soll."}</p>
      </div>
      ${!schmal && ganzesJahr}
    </div><div>
      <div class="kasten">
        <${Kopf} titel="Handy am Tag" zahl=${handy(laufend) != null ? formatDauer(handy(laufend)) : "–"} dazu="im Schnitt diese Woche" />
        ${mitHandy ? html`<${Saeulen} name="Handy am Tag" werte=${wochen.map((w) => ({ woche: w, wert: handy(w) ?? 0, soll: limit, text: handy(w) != null ? formatStunden(handy(w)) : "" }))} />
          <p class="meta">${handy(vorige) != null ? `Letzte Woche ${formatDauer(handy(vorige))} am Tag. ` : ""}${limit ? "Der Strich ist dein Limit." : ""}</p>`
          : html`<p class="meta">Noch keine Angabe. Das iPhone zählt mit, wenn dort „Mitzählen“ an ist.</p>`}
      </div>
      <div class="kasten">
        <${Kopf} titel="Aufgaben" zahl=${dieseWoche?.erledigt ?? 0} dazu=${`von ${dieseWoche?.geplant ?? 0} diese Woche erledigt`} />
        <${Saeulen} name="Aufgaben" werte=${wochen.map((w) => { const x = b(w); return { woche: w, wert: x?.erledigt ?? 0, soll: x?.geplant ?? 0, text: x?.geplant > 0 ? `${x.erledigt}/${x.geplant}` : "" }; })} />
        <p class="meta">Der Strich ist, was geplant war.</p>
      </div>
      ${schmal && ganzesJahr}
    </div></div>
  </section>`;
}
