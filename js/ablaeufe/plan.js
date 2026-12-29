// Die Ziele für ein Quartal: je Jahresziel eine Zahl und höchstens drei Ziele zum Abhaken.
import { html } from "../preact.js";
import { merkePlan, schliesse, zeige } from "../aktionen-mehr.js";
import { setzeUi, zeigeAnsicht } from "../store.js";
import { BEREICH_NAMEN, aktiveZiele } from "../logik/lage.js";
import { QUARTALE, planStand, quartalsziele } from "../logik/rueckblick.js";
import { Gefuehrt } from "./gefuehrt.js";
import { Quartalsziel } from "./quartal.js";

export function PlanAblauf({ id, nr, daten }) {
  const z = daten.ziele[id];
  const q = QUARTALE[nr - 1];
  const schritte = (a) => [{
    key: "quartal", frage: `Was willst du bis ${q.kurz} erreicht haben?`, hilfe: `${BEREICH_NAMEN[z.bereich]}: ${z.titel}. Höchstens drei Ziele, die du abhaken kannst.`,
    zeigt: ({ setze }) => html`<${Quartalsziel} ziel=${z} q=${q} wert=${a} tu=${setze} />`,
    pruefe: () => ((a.meilensteine ?? []).some((t) => (t ?? "").trim()) ? null : "Schreib mindestens ein Ziel auf."),
  }];
  // Danach geht es gleich mit dem nächsten Jahresziel weiter, das für dieses Quartal noch nichts hat.
  const fertig = (a) => {
    if (merkePlan(id, nr, a) === false) return false;
    const naechstes = planStand(aktiveZiele(daten.ziele), nr).offen.find((x) => x.id !== id);
    if (naechstes) zeige({ art: "plan", id: naechstes.id, nr });
    else { schliesse(); zeigeAnsicht("ziele"); }
    return true;
  };
  const zu = () => { schliesse(); if (location.hash === "#ziele") setzeUi({ ziel: id }); };
  return html`<${Gefuehrt} kopf=${`Quartal ${nr}`} schritte=${schritte} antworten=${{ meilensteine: quartalsziele(z, nr).map((m) => m.text) }} fertig=${fertig} zu=${zu} />`;
}
