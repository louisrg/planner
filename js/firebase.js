// Verbindung zu Firebase: Anmeldung und Datenbank.
// Die Projektangaben sind keine Geheimnisse. Den Schutz geben die Regeln der
// Datenbank (jeder liest nur seine eigenen Daten) und die Anmeldung.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword }
  from "https://www.gstatic.com/firebasejs/12.14.0/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc }
  from "https://www.gstatic.com/firebasejs/12.14.0/firebase-firestore.js";

const PROJEKT = {
  apiKey: "AIzaSyCK2KpqZbRxmlnjnWcXx-Bruf_wx4YJznw",
  authDomain: "planner-2027-25ce4.firebaseapp.com",
  projectId: "planner-2027-25ce4",
  storageBucket: "planner-2027-25ce4.firebasestorage.app",
  messagingSenderId: "993133057122",
  appId: "1:993133057122:web:73d87ec460cdeb7daaad3b",
};

export const eingerichtet = PROJEKT !== null;

const app = eingerichtet ? initializeApp(PROJEKT) : null;
const auth = app && getAuth(app);
const db = app && initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

// Meldet die Kennung des angemeldeten Nutzers oder null.
export function beobachteAnmeldung(melde) {
  return onAuthStateChanged(auth, (nutzer) => melde(nutzer ? nutzer.uid : null));
}

const FEHLER = {
  "auth/too-many-requests": "Zu viele Versuche. Warte ein paar Minuten.",
  "auth/network-request-failed": "Keine Verbindung.",
};

// Gibt null zurück, wenn es geklappt hat, sonst den Satz für die Anzeige.
export async function meldeAn(email, passwort) {
  try {
    await signInWithEmailAndPassword(auth, email, passwort);
    return null;
  } catch (e) {
    if (e?.code !== "auth/invalid-credential") console.error("Anmeldung:", e?.code || e);
    return FEHLER[e?.code] || "E-Mail oder Passwort stimmt nicht.";
  }
}

// Pfad unterhalb des eigenen Bereichs, zum Beispiel "planner/profil".
export const dokument = (uid, pfad) => doc(db, `users/${uid}/${pfad}`);
