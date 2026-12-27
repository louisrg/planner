// Vorschau auf dem eigenen Rechner: Daten im Browser, keine Anmeldung, stellbare Uhr.
// Mit ?firebase in der Adresse benutzt auch die Vorschau die echte Datenbank.
const aufDemRechner = ["localhost", "127.0.0.1"].includes(location.hostname);
export const LOKAL = aufDemRechner && !new URLSearchParams(location.search).has("firebase");
