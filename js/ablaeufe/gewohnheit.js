// Eine Gewohnheit: Streak, Eis, die letzten fünf Wochen zum Nachtragen, Name und Tage.
import { html, useState } from "../preact.js";
import { hakeGewohnheit, loescheGewohnheit, schliesse, sichereGewohnheit } from "../aktionen-mehr.js";
import { formatTag, nachbarWoche, tageDerWoche, wochenKey } from "../logik/datum.js";
import { EIS_JE, EIS_VORRAT, geschafft, streak, vorgesehen } from "../logik/gewohnheit.js";
import { Chip, Symbol, tageWort } from "../teile/teile.js";

const KURZTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export function Gewohnheit({ id, daten, heute }) {
  const g = daten.gewohnheiten[id];
  const [titel, setTitel] = useState(g?.titel ?? "");
  const [tage, setTage] = useState(g ? g.plan[g.plan.length - 1].tage : [1, 2, 3, 4, 5, 6, 7]);
  const [meldung, setMeldung] = useState("");
  const [sicher, setSicher] = useState(false);
  const s = g && streak(g, heute);
  const wochen = [-4, -3, -2, -1, 0].map((n) => nachbarWoche(wochenKey(heute), n));
  function sichere(e) {
    e.preventDefault();
    if (!titel.trim()) return setMeldung("Ein Name fehlt noch.");
    if (sichereGewohnheit(id, { titel: titel.trim(), tage })) schliesse();
    return undefined;
  }
  return html`<form class="ablauf" onSubmit=${sichere}>
    ${g ? html`<h1 class="gross">${tageWort(s.laenge)} am Stück</h1>
      <p class="unter">${s.eis ? `${s.eis} Eis auf Vorrat. ` : ""}Längster Streak: ${tageWort(s.laengster)}.</p>` : html`<h1 class="frage">Neue Gewohnheit</h1>`}
    <label>Was willst du tun?<input class="feld" maxlength="60" autocomplete="off" placeholder="10 Seiten lesen" value=${titel} onInput=${(e) => setTitel(e.target.value)} /></label>
    <div class="chips eng">${KURZTAGE.map((t, i) => { const an = tage.includes(i + 1); return html`<${Chip} key=${t} an=${an} tu=${() => (!an || tage.length > 1) && setTage(an ? tage.filter((x) => x !== i + 1) : [...tage, i + 1].sort())}>${t}<//>`; })}</div>
    ${g && html`<div class="nachtrag" role="group" aria-label="Die letzten fünf Wochen">${wochen.flatMap(tageDerWoche).map((d) => { const an = geschafft(g, d); const eis = s.eisTage.includes(d);
      return html`<button type="button" key=${d} disabled=${d > heute} class=${`${an ? "an" : ""} ${eis ? "eis" : ""} ${!an && !vorgesehen(g, d) ? "frei" : ""} ${d === heute ? "ist-heute" : ""}`} aria-pressed=${an ? "true" : "false"} aria-label=${`${formatTag(d)}${eis ? ", auf Eis" : ""}`} onClick=${() => hakeGewohnheit(id, d)}>${an ? html`<${Symbol} name="haken" />` : eis ? "Eis" : Number(d.slice(8))}</button>`; })}</div>`}
    <p class="meta abstand">Je ${EIS_JE} Tage am Stück bekommst du ein Eis, höchstens ${EIS_VORRAT} auf Vorrat. Verpasst du einen Tag, wird eins verbraucht und dein Streak bleibt.${g ? " Vergessene Tage kannst du hier antippen." : ""}</p>
    <p class="alarm" role="alert">${meldung}</p>
    <div class="fuss"><button type="button" class="leise" onClick=${schliesse}>Zurück</button>
      ${g && html`<button type="button" class=${sicher ? "leise alarm" : "leise"} onClick=${() => (sicher ? loescheGewohnheit(id) : setSicher(true))}>${sicher ? "Wirklich löschen" : "Löschen"}</button>`}
      <button class="knopf" type="submit">Speichern</button></div>
  </form>`;
}
