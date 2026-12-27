// Verbindung zu Firebase: Anmeldung und Datenbank.
// Die Projektangaben sind keine Geheimnisse. Den Schutz geben die Regeln der
// Datenbank (jeder liest nur seine eigenen Daten) und die Anmeldung.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut }
  from "https://www.gstatic.com/firebasejs/12.14.0/firebase-auth.js";
import * as fs from "https://www.gstatic.com/firebasejs/12.14.0/firebase-firestore.js";

const PROJEKT = {
  apiKey: "AIzaSyCK2KpqZbRxmlnjnWcXx-Bruf_wx4YJznw",
  authDomain: "planner-2027-25ce4.firebaseapp.com",
  projectId: "planner-2027-25ce4",
  storageBucket: "planner-2027-25ce4.firebasestorage.app",
  messagingSenderId: "993133057122",
  appId: "1:993133057122:web:73d87ec460cdeb7daaad3b",
};

const app = initializeApp(PROJEKT);
const auth = getAuth(app);
const db = fs.initializeFirestore(app, {
  // Zeigt beim Öffnen sofort den zuletzt gesehenen Stand und hält Änderungen ohne Netz fest.
  localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
});
export const verbindung = { fs, db };

// Meldet die Kennung des angemeldeten Nutzers oder null.
export function beobachteAnmeldung(melde) {
  return onAuthStateChanged(auth, (nutzer) => melde(nutzer ? nutzer.uid : null));
}

export const meldeAb = () => signOut(auth);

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
