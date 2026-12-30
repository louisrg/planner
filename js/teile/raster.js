// Das Stundenraster: ein Tag (Handy, Heute) oder sieben (MacBook). Darüber stehen die To-dos, die noch keine Zeit haben.
// Mit der Maus: ziehen legt an, verschiebt und verlängert. Mit dem Finger: tippen, damit das Scrollen frei bleibt.
import { html, useLayoutEffect, useRef, useState } from "../preact.js";
import { oeffne, oeffneNeu, schliesseEntwurf, verschiebe } from "../aktionen.js";
import { starteBlock } from "../aktionen-planen.js";
import { setzeUi, zustand } from "../store.js";
import { ausKey, formatKurz, formatUhr } from "../logik/datum.js";
import { RASTER_MIN as R, bloeckeAm, spuren } from "../logik/kalender.js";
import { startbar } from "../logik/planen.js";
import { Symbol } from "./teile.js";

const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const rund = (m) => Math.round(m / R) * R;
const kurz = (m) => formatUhr(m).replace(/^0/, "");
const SPAET = 1435;

const Stift = ({ id, titel }) => html`<button type="button" class="stift" data-stift=${id} aria-label=${`${titel} bearbeiten`}><${Symbol} name="stift" /></button>`;

function Block({ block: b, spur, spuren: n, jetzt, aktiv, p, stift }) {
  const kl = ["block", b.art, b.fertig && "fertig", jetzt && "jetzt", b.dauer < 40 && "klein", b.dauer <= 60 && "kurz", aktiv && "aktiv", b.fremd && "fremd"].filter(Boolean).join(" ");
  const zeit = `${kurz(b.von)}–${kurz(b.von + b.dauer)}`;
  return html`<div class=${kl} data-id=${b.id} role="button" tabindex="0" aria-label=${`${b.titel || "Neu"}, ${zeit}`}
    style=${{ top: p(b.von), height: p(b.dauer, true), left: `${(spur / n) * 100}%`, width: `${100 / n}%` }}>
    <div><b>${b.titel || "Neu"}</b><span>${zeit}</span></div>${stift && html`<${Stift} id=${b.id} titel=${b.titel} />`}${!b.fremd && html`<i class="griff" />`}
  </div>`;
}

// beiTodo(a): ein kurzer Klick auf ein To-do ohne Zeit. fokus: Ein kurzer Klick auf einen offenen Block von heute startet den Fokus.
// gewaehlt, waehle(d): der gewählte Tag in der Wochenansicht.
export function Raster({ tage, daten, entwurf, heute, jetztMin, jetztId, kopf = true, ohneZeit = [], beiTodo, fokus = false, gewaehlt, waehle, children }) {
  const flaeche = useRef();
  const rolle = useRef();
  const lang = useRef(false);                   // eben lange gedrückt: Der Klick danach zählt nicht
  const [zug, setZug] = useState(null);         // der Block, der gerade gezogen wird, mit neuer Lage

  const ersatz = [zug, entwurf].filter((x) => x && x.von != null && x.datum);
  const bloecke = Object.fromEntries(tage.map((d) => [d, [
    ...bloeckeAm(d, daten).filter((b) => !ersatz.some((x) => x.id === b.id)),
    ...ersatz.filter((x) => x.datum === d && !(x === entwurf && zug?.id === x.id)),
  ]]));
  const alle = Object.values(bloecke).flat().filter((b) => !b.ganztags);
  const VON = Math.min(420, ...alle.map((b) => Math.floor(b.von / 60) * 60));
  const BIS = Math.max(1320, ...alle.map((b) => Math.min(1440, Math.ceil((b.von + b.dauer) / 60) * 60)));
  const p = (m, laenge) => `${((laenge ? m : m - VON) / (BIS - VON)) * 100}%`;
  const stunden = [];
  for (let h = VON; h <= BIS; h += 60) stunden.push(h);
  const einzeln = tage.length === 1;

  // Wo der Tag nicht ganz hineinpasst, geht der Kalender bei "jetzt" auf.
  useLayoutEffect(() => {
    const el = rolle.current;
    const ziel = tage.includes(heute) ? jetztMin - 75 : 14 * 60;
    if (el.scrollHeight > el.clientHeight + 1) el.scrollTop = ((ziel - VON) / (BIS - VON)) * el.scrollHeight;
  }, [tage[0]]);

  const ort = (e) => {
    const r = [...flaeche.current.querySelectorAll(".spalte")].map((s) => s.getBoundingClientRect());
    const i = klemme(r.findIndex((q) => e.clientX < q.right), 0, r.length - 1);
    const drin = e.clientX >= r[0].left && e.clientX <= r[r.length - 1].right && e.clientY >= r[0].top && e.clientY <= r[0].bottom;
    return { datum: tage[e.clientX > r[r.length - 1].right ? r.length - 1 : i], min: VON + ((e.clientY - r[0].top) / r[0].height) * (BIS - VON), drin };
  };
  const finde = (id) => alle.find((b) => b.id === id) ?? ohneZeit.find((a) => a.id === id);
  const bearbeite = (b) => oeffne(b.von == null ? { art: "aufgabe", id: b.id } : b);
  const kannStarten = (b) => fokus && b.von != null && startbar(b, heute, jetztMin);
  // Ein kurzer Klick: Ein To-do bekommt einen Platz, ein Block von heute startet (am Handy) den Fokus, alles andere geht zum Bearbeiten auf.
  const waehleAus = (b) => {
    if (b.von == null && beiTodo) return beiTodo(b);
    if (!kannStarten(b)) return bearbeite(b);
    // Läuft schon ein Fokus, startet kein zweiter: Der Klick holt den laufenden nach vorn.
    return zustand.timer?.laeuft ? setzeUi({ timerKlein: null }) : starteBlock(b);
  };

  // Mit dem Finger: Langes Drücken auf einen Block, den ein Tipp starten würde, öffnet das Bearbeiten.
  function druecke(e) {
    const el = e.target.closest(".block[data-id]");
    const b = el && finde(el.dataset.id);
    if (!b || !kannStarten(b)) return;
    const [x0, y0] = [e.clientX, e.clientY];
    let frist = null;
    const ab = () => { clearTimeout(frist); removeEventListener("pointermove", bewegt); removeEventListener("pointerup", ab); removeEventListener("pointercancel", ab); };
    const bewegt = (ev) => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) ab(); };
    frist = setTimeout(() => { ab(); lang.current = true; setTimeout(() => { lang.current = false; }, 800); bearbeite(b); }, 450);
    addEventListener("pointermove", bewegt);
    addEventListener("pointerup", ab);
    addEventListener("pointercancel", ab);
  }

  function runter(e) {
    if (e.target.closest("[data-stift]")) return;
    if (e.pointerType === "touch") { druecke(e); return; }
    const el = e.target.closest("[data-id]");
    if (e.button !== 0 || (!el && !e.target.closest(".spalte"))) return;
    e.preventDefault();
    const offen = zustand.ui.entwurf;
    const o = ort(e);
    let alt = el && finde(el.dataset.id);
    if (offen) {
      schliesseEntwurf();
      if (!el || offen.neu) return;
      alt = finde(el.dataset.id);
    }
    if (el && !alt) return;
    const lose = alt && alt.von == null;
    const start = Math.floor(o.min / R) * R;
    const greif = alt && !lose ? o.min - alt.von : 10;
    const laenge = e.target.closest(".griff");
    const [x0, y0] = [e.clientX, e.clientY];
    let neu = null;
    const zieh = (ev) => {
      if (!neu && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (alt?.fremd) return;
      document.body.classList.add("zieht");
      const z = ort(ev);
      const dauer = alt ? alt.dauer ?? alt.dauerMin : R;
      if (!alt) neu = { datum: o.datum, von: start, dauer: klemme(rund(z.min) - start, R, SPAET - start) };
      else if (laenge) neu = { datum: alt.datum, von: alt.von, dauer: klemme(rund(z.min) - alt.von, R, SPAET - alt.von) };
      else neu = z.drin || !lose ? { datum: z.datum, von: klemme(rund(z.min - greif), 0, SPAET - dauer), dauer } : { weg: true };
      setZug(neu.weg ? null : { id: "neu", art: "aufgabe", titel: "", ...alt, ...neu });
    };
    const los = (ev) => {
      removeEventListener("pointermove", zieh);
      removeEventListener("pointerup", los);
      removeEventListener("pointercancel", los);
      document.body.classList.remove("zieht");
      setZug(null);
      if (ev.type === "pointercancel") return;
      if (!alt) oeffneNeu(neu ?? { datum: o.datum, von: klemme(start, 0, SPAET - 50) });
      else if (!neu) waehleAus(alt);
      else if (!neu.weg) verschiebe(lose ? { art: "aufgabe", quelleId: alt.id } : alt, neu);
    };
    addEventListener("pointermove", zieh);
    addEventListener("pointerup", los);
    addEventListener("pointercancel", los);
  }
  function tipp(e) {
    const stift = e.target.closest("[data-stift]");
    if (stift) { const b = finde(stift.dataset.stift); if (b) { schliesseEntwurf(); bearbeite(b); } return; }
    if (e.pointerType !== "touch") return;
    if (lang.current) { lang.current = false; return; }
    const el = e.target.closest("[data-id]");
    if (el) { const b = finde(el.dataset.id); if (b) waehleAus(b); return; }
    if (!e.target.closest(".spalte")) return;
    const o = ort(e);
    oeffneNeu({ datum: o.datum, von: klemme(Math.floor(o.min / R) * R, 0, SPAET - 50) });
  }
  function taste(e) {
    const el = e.target.closest("[data-id]");
    if (!el || e.key !== "Enter" || e.target.closest("[data-stift]")) return;
    const b = finde(el.dataset.id);
    if (b) { e.preventDefault(); waehleAus(b); }
  }

  const ganztags = tage.map((d) => bloecke[d].filter((b) => b.ganztags));
  return html`<div class=${`raster ${einzeln ? "einzeln" : ""}`} ref=${flaeche} onPointerDown=${runter} onClick=${tipp} onKeyDown=${taste}>
    ${(ohneZeit.length > 0 || children) && html`<div class="ablage">
      ${ohneZeit.map((a) => html`<div class="lose" key=${a.id} data-id=${a.id}><button type="button" aria-label=${`${a.titel} einplanen`}>${a.wichtig ? html`<span class="marker">${a.titel}</span>` : a.titel}</button><${Stift} id=${a.id} titel=${a.titel} /></div>`)}
      ${children}
    </div>`}
    ${kopf && !einzeln && html`<div class="tageskopf">${tage.map((d) => html`<button type="button" key=${d} class=${d === heute ? "ist-heute" : ""} aria-pressed=${gewaehlt ? String(d === gewaehlt) : null} onClick=${() => waehle?.(d)}>${formatKurz(d).slice(0, 2)} <b>${ausKey(d).getDate()}</b></button>`)}</div>`}
    ${ganztags.some((g) => g.length) && html`<div class="ganztags">${ganztags.map((g, i) => html`<div key=${tage[i]}>${g.map((b) => html`<span key=${b.id}>${b.titel}</span>`)}</div>`)}</div>`}
    <div class="rolle" ref=${rolle}><div class="gitter" style=${{ "--stunden": (BIS - VON) / 60 }}>
      <div class="stunden">${stunden.map((h) => html`<span key=${h} style=${{ top: p(h) }}>${h / 60}</span>`)}</div>
      ${stunden.map((h) => html`<i class="stunde" key=${h} style=${{ top: p(h) }} />`)}
      ${tage.map((d) => html`<div class="spalte" key=${d}>
        ${spuren(bloecke[d].filter((b) => !b.ganztags)).map((s) => html`<${Block} key=${s.block.id} ...${s} p=${p}
          jetzt=${s.block.id === jetztId} aktiv=${s.block.id === entwurf?.id || s.block.id === zug?.id} stift=${kannStarten(s.block)} />`)}
        ${d === heute && jetztMin >= VON && jetztMin <= BIS && html`<i class="jetztlinie" style=${{ top: p(jetztMin) }} />`}
      </div>`)}
    </div></div>
  </div>`;
}
