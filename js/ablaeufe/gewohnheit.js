// Eine Gewohnheit: zuerst Streak, Eis und ihr Monat zum Nachtragen. Name, Tage und Löschen liegen hinter „Bearbeiten".
import { html, useState } from "../preact.js";
import { hakeGewohnheit, loescheGewohnheit, schliesse, sichereGewohnheit } from "../aktionen-mehr.js";
import { formatTag } from "../logik/datum.js";
import { EIS_JE, EIS_VORRAT, geschafft, streak, vorgesehen } from "../logik/gewohnheit.js";
import { tageImMonat } from "../logik/planen.js";
import { Chip, Monatsblatt, Symbol, tageWort } from "../teile/teile.js";

const KURZTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export function Gewohnheit({ id, daten, heute }) {
  const g = daten.gewohnheiten[id];
  const [titel, setTitel] = useState(g?.titel ?? "");
  const [tage, setTage] = useState(g ? g.plan[g.plan.length - 1].tage : [1, 2, 3, 4, 5, 6, 7]);
  const [meldung, setMeldung] = useState("");
  const [sicher, setSicher] = useState(false);
  const [bearbeitet, setBearbeitet] = useState(false);
  const [gewaehlt, setGewaehlt] = useState(null);
  const monat = gewaehlt ?? heute.slice(0, 7);
  const s = g && streak(g, heute);
  const formular = !g || bearbeitet;
  function sichere(e) {
    e.preventDefault();
    if (!formular) return undefined;
    if (!titel.trim()) return setMeldung("Ein Name fehlt noch.");
    if (sichereGewohnheit(id, { titel: titel.trim(), tage })) schliesse();
    return undefined;
  }
  // Der Monat dieser Gewohnheit. Dunkel: geschafft. Umrandet: auf Eis. Ein Klick trägt einen vergessenen Tag nach.
  const nachtrag = () => {
    const bis = tageImMonat(monat).tage.filter((d) => d <= heute);
    const fertig = bis.filter((d) => geschafft(g, d)).length;
    const von = bis.filter((d) => geschafft(g, d) || (vorgesehen(g, d) && d >= g.plan[0].ab)).length;
    return html`<${Monatsblatt} monat=${monat} setMonat=${setGewaehlt} heute=${heute} kopf=${von ? `${fertig} von ${von}` : ""} zelle=${(d) => {
      const [an, eis] = [geschafft(g, d), s.eisTage.includes(d)];
      return html`<button type="button" key=${d} disabled=${d > heute} class=${`nachtragstag ${an ? "an" : ""} ${eis ? "eis" : ""} ${!an && !(vorgesehen(g, d) && d <= heute) ? "frei" : ""} ${d === heute ? "ist-heute" : ""}`}
        aria-pressed=${an ? "true" : "false"} aria-label=${`${formatTag(d)}${eis ? ", auf Eis" : ""}`} onClick=${() => hakeGewohnheit(id, d)}>${an ? html`<${Symbol} name="haken" />` : Number(d.slice(8))}</button>`;
    }} />`;
  };
  return html`<form class="ablauf" onSubmit=${sichere}>
    ${g ? html`<p class="meta">${g.titel}</p><h1 class="gross">${tageWort(s.laenge)} am Stück</h1>
      <p class="unter">${s.eis ? `${s.eis} Eis auf Vorrat. ` : ""}Längster Streak: ${tageWort(s.laengster)}.</p>${nachtrag()}` : html`<h1 class="frage">Neue Gewohnheit</h1>`}
    ${formular && html`<label>Was willst du tun?<input class="feld" maxlength="60" autocomplete="off" placeholder="10 Seiten lesen" value=${titel} onInput=${(e) => setTitel(e.target.value)} /></label>
      <div class="chips eng">${KURZTAGE.map((t, i) => { const an = tage.includes(i + 1); return html`<${Chip} key=${t} an=${an} tu=${() => (!an || tage.length > 1) && setTage(an ? tage.filter((x) => x !== i + 1) : [...tage, i + 1].sort())}>${t}<//>`; })}</div>`}
    <p class="meta abstand">Je ${EIS_JE} Tage am Stück bekommst du ein Eis, höchstens ${EIS_VORRAT} auf Vorrat. Verpasst du einen Tag, wird eins verbraucht und dein Streak bleibt.${g ? " Vergessene Tage kannst du oben anklicken." : ""}</p>
    <p class="alarm" role="alert">${meldung}</p>
    <div class="fuss"><button type="button" class="leise" onClick=${schliesse}>Zurück</button>
      ${!formular && html`<button type="button" class="kontur" onClick=${() => setBearbeitet(true)}>Bearbeiten</button>`}
      ${formular && g && html`<button type="button" class=${sicher ? "leise alarm" : "leise"} onClick=${() => (sicher ? loescheGewohnheit(id) : setSicher(true))}>${sicher ? "Wirklich löschen" : "Löschen"}</button>`}
      ${formular && html`<button class="knopf" type="submit">Speichern</button>`}</div>
  </form>`;
}
