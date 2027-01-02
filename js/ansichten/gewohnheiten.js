// Die Seite „Gewohnheiten": eine Liste zum Abhaken, daneben der Monat mit einem Kreis je Tag,
// der zeigt, wie viel von dem Vorgenommenen geschafft ist. Was zu einer einzelnen Gewohnheit gehört, steht erst nach dem Anklicken da.
import { html, useState } from "../preact.js";
import { hakeGewohnheit, zeige } from "../aktionen-mehr.js";
import { formatStunden, formatTag } from "../logik/datum.js";
import { geschafft, streak, vorgesehen } from "../logik/gewohnheit.js";
import { GEWOHNHEITEN, handyLimit, handyStreak, handyzeit, limitWort, monatsQuote, tagesQuoteMitHandy } from "../logik/planen.js";
import { Kaestchen, Monatsblatt, Tagesring, tageWort } from "../teile/teile.js";

export function Gewohnheiten({ daten, heute }) {
  const [gewaehlt, setGewaehlt] = useState(null);
  const monat = gewaehlt ?? heute.slice(0, 7);
  const alle = Object.values(daten.gewohnheiten).sort((a, b) => (a.erstellt < b.erstellt ? -1 : 1));
  const dran = alle.filter((g) => vorgesehen(g, heute) || geschafft(g, heute));
  const neu = () => zeige({ art: "gewohnheit", id: "neu" });
  // Die Handyzeit steht als eigene Zeile dabei, sobald das iPhone etwas gezählt hat: unter dem Limit geblieben oder nicht.
  const mitHandy = Object.keys(daten.profil.handy?.tage ?? {}).length > 0 || handyzeit(daten, heute, heute) != null;
  const handyAm = (tag) => (mitHandy && tag <= heute ? handyzeit(daten, tag, heute) : null);
  if (!alle.length && !mitHandy) return html`<section class="gewohnheitenseite" aria-label="Gewohnheiten">
    <h1 class="titel">Gewohnheiten</h1>
    <p class="unter">Noch keine Gewohnheit. Fang mit einer an, so klein, dass sie auch an einem schlechten Tag geht.</p>
    <div class="handlung"><button type="button" class="knopf" onClick=${neu}>Gewohnheit anlegen</button></div>
  </section>`;
  const quote = (tag) => tagesQuoteMitHandy(alle, tag, daten.profil, handyAm(tag));
  const summe = monatsQuote(alle, monat, heute, quote);
  const handy = handyAm(heute);
  const [limit, reihe] = [handyLimit(daten.profil, heute), handyStreak(daten.profil, heute, handyAm)];
  const ueber = handy != null && handy > limit;
  const [fertig, von] = [dran.filter((g) => geschafft(g, heute)).length + (handy != null && !ueber ? 1 : 0), dran.length + (handy != null ? 1 : 0)];
  return html`<section class="gewohnheitenseite" aria-label="Gewohnheiten">
    <h1 class="titel">Gewohnheiten</h1>
    <p class="meta untertitel">${von ? `Heute ${fertig} von ${von}` : "Heute ist nichts vorgesehen"}</p>
    <div class="zweispaltig"><div>
      <ul class="gewohnheiten">${alle.map((g) => {
        const [an, s] = [geschafft(g, heute), streak(g, heute)];
        return html`<li key=${g.id} class=${an ? "fertig" : ""}>${vorgesehen(g, heute) || an ? html`<${Kaestchen} an=${an} name=${g.titel} tu=${() => hakeGewohnheit(g.id, heute)} />` : html`<span />`}
          <button type="button" class="was" onClick=${() => zeige({ art: "gewohnheit", id: g.id })}>${g.titel}</button>
          <span class="streak">${s.laenge > 0 && html`<b>${tageWort(s.laenge)}</b>`}${s.eis ? ` ${s.eis} Eis` : ""}</span></li>`;
      })}
      ${mitHandy && html`<li key="handy" class=${`handyzeile ${ueber ? "ueber" : ""}`}><span class="zeichen" aria-hidden="true">${handy == null ? "" : ueber ? "✕" : "✓"}</span>
        <span class="was">Handyzeit unter ${limitWort(limit)}</span>
        <span class="streak">${handy != null && html`${formatStunden(handy)} `}${reihe > 0 && html`<b>${tageWort(reihe)}</b>`}</span></li>`}</ul>
      ${alle.length < GEWOHNHEITEN && html`<button type="button" class="leise dazu" onClick=${neu}>+ Gewohnheit</button>`}
    </div><div>
      <${Monatsblatt} monat=${monat} setMonat=${setGewaehlt} heute=${heute} kopf=${summe.von ? `${Math.round((summe.fertig / summe.von) * 100)} %` : ""} zelle=${(tag) => {
        const q = quote(tag);
        const ohne = tag > heute || q.von === 0;
        return html`<${Tagesring} key=${tag} tag=${tag} anteil=${ohne ? null : q.fertig / q.von} heute=${tag === heute} name=${ohne ? formatTag(tag) : `${formatTag(tag)}: ${q.fertig} von ${q.von}`} />`;
      }} />
      <p class="meta abstand">Ein voller gelber Kreis heißt: alles geschafft, was an dem Tag vorgesehen war.${mitHandy ? " Die Handyzeit zählt das iPhone, jeder Tag mit dem Limit, das an ihm galt." : ""}</p>
    </div></div>
  </section>`;
}
