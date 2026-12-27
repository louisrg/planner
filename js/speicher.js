// Eine kleine Schnittstelle, dahinter entweder der Browser (Vorschau) oder Firestore.
//
//   abonniere({ pfad, wo }, beiDaten, beiFehler) → beenden()
//   hole({ pfad, wo, limit }) → Promise<Liste>
//   setze(pfad, daten) · aendere(pfad, felder) · loesche(pfad) → Promise
//   stapel([{ art: "setze" | "aendere" | "loesche", pfad, daten }]) → Promise, ganz oder gar nicht
//   neueId()
//
// Pfade sind relativ: "profil", "timer", "ziele/<id>", "wochen/2027-W11".
// beiDaten bekommt { daten, bestaetigt }. daten ist bei "profil" und "timer" ein Objekt
// oder null, bei Sammlungen eine Liste, in der jeder Eintrag seine id trägt.

const EINZELN = ["profil", "timer", "google", "abgleich"];
const SCHLUESSEL = "planner.lokal.v1";

const PRUEFE = {
  "==": (a, b) => a === b,
  "in": (a, b) => b.includes(a),
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
};

// ---------- Vorschau: alles in localStorage ----------

// Firestore nimmt kein undefined und keine Liste in einer Liste. Die Vorschau soll das genauso merken.
function pruefeFelder(x, inListe = false) {
  if (x === undefined || (inListe && Array.isArray(x))) throw new Error("Das nimmt Firestore nicht an");
  if (x && typeof x === "object") Object.values(x).forEach((y) => pruefeFelder(y, Array.isArray(x)));
}

export function lokalerSpeicher() {
  const hoerer = new Set();
  let ersatz = "{}";                            // falls localStorage fehlt

  const lies = () => {
    try { return JSON.parse(localStorage.getItem(SCHLUESSEL) ?? "{}"); } catch { return JSON.parse(ersatz); }
  };
  const schreib = (alles) => {
    ersatz = JSON.stringify(alles);
    try { localStorage.setItem(SCHLUESSEL, ersatz); } catch { /* bleibt im Ersatz */ }
    hoerer.forEach((f) => f());
  };
  const liste = (pfad, wo = []) => Object.entries(lies())
    .filter(([p]) => p.startsWith(`${pfad}/`))
    .map(([p, d]) => ({ ...d, id: p.slice(pfad.length + 1) }))
    .filter((d) => wo.every(([feld, op, wert]) => PRUEFE[op](d[feld], wert)));

  // Ein zweites Fenster verhält sich wie ein zweites Gerät.
  addEventListener("storage", (e) => { if (e.key === SCHLUESSEL) hoerer.forEach((f) => f()); });

  return {
    abonniere({ pfad, wo }, beiDaten) {
      const melde = () => beiDaten({
        daten: EINZELN.includes(pfad) ? lies()[pfad] ?? null : liste(pfad, wo),
        bestaetigt: true,
      });
      hoerer.add(melde);
      queueMicrotask(() => { if (hoerer.has(melde)) melde(); });
      return () => hoerer.delete(melde);
    },
    async hole({ pfad, wo, limit = Infinity }) { return liste(pfad, wo).slice(0, limit); },
    async setze(pfad, daten) { schreib({ ...lies(), [pfad]: daten }); },
    async aendere(pfad, felder) {
      const alles = lies();
      if (!alles[pfad]) throw Object.assign(new Error(`Gibt es nicht: ${pfad}`), { code: "not-found" });
      schreib({ ...alles, [pfad]: { ...alles[pfad], ...felder } });
    },
    async loesche(pfad) {
      const { [pfad]: _, ...rest } = lies();
      schreib(rest);
    },
    async stapel(schritte) {
      pruefeFelder(schritte.map((s) => s.daten ?? null));
      const alles = { ...lies() };
      for (const { art, pfad, daten } of schritte) {
        if (art === "loesche") delete alles[pfad];
        else if (art === "setze") alles[pfad] = daten;
        else if (alles[pfad]) alles[pfad] = { ...alles[pfad], ...daten };
        else throw Object.assign(new Error(`Gibt es nicht: ${pfad}`), { code: "not-found" });
      }
      schreib(alles);
    },
    neueId: () => crypto.randomUUID(),
    ersetzeAlles: schreib,                      // nur für die Beispielwoche
  };
}

// ---------- Firestore ----------

// fs: das Firestore-Modul, db: die geöffnete Datenbank. Beides kommt aus firebase.js.
// Eine eigene Warteschlange ist nicht nötig: Firestore hält die Reihenfolge ein, zeigt
// eigene Änderungen sofort und schickt sie ohne Netz später hinaus.
export function firestoreSpeicher({ fs, db }, uid) {
  const pfadZu = (pfad) => `users/${uid}/${EINZELN.includes(pfad) ? `planner/${pfad}` : pfad}`;
  const dok = (pfad) => fs.doc(db, pfadZu(pfad));
  const abfrage = ({ pfad, wo = [], limit }) => fs.query(
    fs.collection(db, pfadZu(pfad)),
    ...wo.map(([feld, op, wert]) => fs.where(feld, op, wert)),
    ...(limit ? [fs.limit(limit)] : []),
  );
  const alsListe = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));

  return {
    abonniere({ pfad, wo }, beiDaten, beiFehler) {
      const einzeln = EINZELN.includes(pfad);
      return fs.onSnapshot(
        einzeln ? dok(pfad) : abfrage({ pfad, wo }),
        { includeMetadataChanges: true },       // sonst fehlt der Wechsel auf "bestätigt"
        (snap) => beiDaten({
          daten: einzeln ? (snap.exists() ? snap.data() : null) : alsListe(snap),
          bestaetigt: !snap.metadata.fromCache,
        }),
        beiFehler,
      );
    },
    hole: async (was) => alsListe(await fs.getDocs(abfrage(was))),
    setze: (pfad, daten) => fs.setDoc(dok(pfad), daten),
    aendere: (pfad, felder) => fs.updateDoc(dok(pfad), felder),
    loesche: (pfad) => fs.deleteDoc(dok(pfad)),
    stapel(schritte) {
      const b = fs.writeBatch(db);
      for (const { art, pfad, daten } of schritte) {
        if (art === "loesche") b.delete(dok(pfad));
        else if (art === "setze") b.set(dok(pfad), daten);
        else b.update(dok(pfad), daten);
      }
      return b.commit();
    },
    neueId: () => fs.doc(fs.collection(db, pfadZu("aufgaben"))).id,
  };
}
