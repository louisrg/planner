// Der Quartalsplan für ein Ziel: ehrlich zurückschauen, Jahr, Quartal, fünf Wege, ein Weg.
import { html } from "../preact.js";
import { merkePlan, schliesse, zeige } from "../aktionen-mehr.js";
import { setzeUi, zeigeAnsicht } from "../store.js";
import { PLAN, WEGE } from "../logik/fragen.js";
import { aktiveZiele, etappenVorschlag } from "../logik/lage.js";
import { QUARTALE, planStand } from "../logik/rueckblick.js";
import { formatZahl, zahlAusText } from "../teile/teile.js";
import { Gefuehrt } from "./gefuehrt.js";
import { Quartalsziel } from "./quartal.js";

const wegeVon = (a) => [...new Set((a.wege ?? []).map((w) => (w ?? "").trim()).filter(Boolean))];

export function PlanAblauf({ id, nr, daten }) {
  const z = daten.ziele[id];
  const q = QUARTALE[nr - 1];
  const da = z.quartale?.[nr] ?? {};
  // „Weiter so" im Quartalsrückblick: Die Wege vom letzten Mal stehen schon da, der alte ist gewählt.
  const vorher = z.quartale?.[nr - 1] ?? {};
  const anders = daten.rueckblicke[QUARTALE[nr - 2]?.id]?.antworten?.ziele?.[id]?.was === "aendern";
  const mitJahr = (a) => { const wert = zahlAusText(a.zielwert ?? ""); return wert == null || wert === z.ziel || wert === z.start ? z : { ...z, ziel: wert, etappen: etappenVorschlag(z.start, wert) }; };

  const schritte = (a) => [
    { key: "rueck", frage: nr === 1 ? PLAN.rueckJahr : PLAN.rueck, hilfe: "Ehrlich und kurz. Das liest nur du." },
    { key: "zielwert", frage: "Wo willst du am 31. Dezember stehen?", zeigt: ({ setze }) => html`
      <label class="zahlzeile"><span>${z.titel}</span><input class="feld" inputmode="decimal" value=${a.zielwert} onInput=${(e) => setze({ zielwert: e.target.value, etappe: undefined })} /><span>${z.einheit}</span></label>` },
    { key: "quartal", frage: nr < 4 ? `Was heißt das bis ${q.kurz}?` : "Was muss bis dahin passiert sein?", hilfe: "Höchstens drei Meilensteine, die du abhaken kannst.",
      zeigt: ({ setze }) => html`<${Quartalsziel} ziel=${mitJahr(a)} q=${q} wert=${a} tu=${setze} />` },
    { key: "wege", frage: "Schreib fünf Wege auf, wie du dahin kommst.", hilfe: "Auch die, die dir komisch vorkommen. Der erste ist selten der beste.",
      zeigt: ({ setze }) => Array.from({ length: WEGE }, (_, i) => html`<input key=${i} class="feld zeile" maxlength="120" autocomplete="off" aria-label=${`Weg ${i + 1}`} placeholder=${`Weg ${i + 1}`} value=${a.wege?.[i] ?? ""}
        onInput=${(e) => setze({ wege: Array.from({ length: WEGE }, (__, j) => (j === i ? e.target.value : a.wege?.[j] ?? "")) })} />`),
      pruefe: () => (wegeVon(a).length ? null : "Schreib mindestens einen Weg auf.") },
    { key: "weg", frage: "Welchen Weg gehst du?", hilfe: `Nur einen. Bei dem bleibst du bis ${q.kurz}, auch wenn er langweilig wird.`,
      zeigt: ({ setze }) => html`<div class="auswahl">${wegeVon(a).map((w) => html`<button type="button" key=${w} aria-pressed=${a.weg === w ? "true" : "false"} onClick=${() => setze({ weg: w })}>${w}</button>`)}</div>`,
      pruefe: () => (wegeVon(a).includes(a.weg) ? null : "Entscheide dich für einen.") },
  ];
  const antworten = { rueck: da.rueck ?? "", zielwert: formatZahl(z.ziel), meilensteine: da.meilensteine?.map((m) => m.text) ?? [], wege: da.wege?.length ? da.wege : vorher.wege ?? [], weg: da.weg || (anders ? "" : vorher.weg ?? "") };
  const start = da.weg ? 0 : da.wege?.length ? 4 : da.rueck ? 1 : 0;

  // Danach geht es gleich mit dem nächsten Ziel weiter, das noch keinen Weg hat.
  const fertig = (a) => {
    if (merkePlan(id, nr, a) === false) return false;
    const naechstes = planStand(aktiveZiele(daten.ziele), nr).offen.find((x) => x.id !== id);
    if (naechstes) zeige({ art: "plan", id: naechstes.id, nr });
    else { schliesse(); zeigeAnsicht("ziele"); }
    return true;
  };
  const zu = () => { schliesse(); if (location.hash === "#ziele") setzeUi({ ziel: id }); };
  return html`<${Gefuehrt} kopf=${`${z.titel}, Quartal ${nr}`} schritte=${schritte} start=${start} antworten=${antworten} merke=${(a) => merkePlan(id, nr, a, true)} fertig=${fertig} zu=${zu} />`;
}
