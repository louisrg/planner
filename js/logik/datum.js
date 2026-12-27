// Datum und Uhrzeit. Rein: keine Uhr, kein Speicher, kein DOM.
// Ein Tag ist immer ein lokaler Kalendertag "YYYY-MM-DD", eine Woche "YYYY-Www" (ISO, Mo bis So).
// Nie toISOString() für Schlüssel: das rechnet in UTC und verschiebt abends den Tag.

const WOCHENTAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
  "August", "September", "Oktober", "November", "Dezember"];

const zwei = (n) => String(n).padStart(2, "0");

export function datumKey(date) {
  return `${date.getFullYear()}-${zwei(date.getMonth() + 1)}-${zwei(date.getDate())}`;
}

// Lokale Mitternacht des Tages.
export function ausKey(key) {
  const [j, m, t] = key.split("-").map(Number);
  return new Date(j, m - 1, t);
}

export function plusTage(key, n) {
  const d = ausKey(key);
  return datumKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

// Kalendertage von a bis b, unabhängig von der Sommerzeit.
export function tageZwischen(a, b) {
  const utc = (key) => {
    const [j, m, t] = key.split("-").map(Number);
    return Date.UTC(j, m - 1, t);
  };
  return Math.round((utc(b) - utc(a)) / 86400000);
}

// 1 = Montag … 7 = Sonntag
export function wochentag(key) {
  return ausKey(key).getDay() || 7;
}

// Das ISO-Jahr einer Woche ist das Jahr ihres Donnerstags.
export function wochenKey(key) {
  const donnerstag = plusTage(key, 4 - wochentag(key));
  const jahr = donnerstag.slice(0, 4);
  const nr = Math.floor(tageZwischen(`${jahr}-01-01`, donnerstag) / 7) + 1;
  return `${jahr}-W${zwei(nr)}`;
}

export function tageDerWoche(woche) {
  const [jahr, nr] = woche.split("-W");
  const vierter = `${jahr}-01-04`;                    // liegt immer in Woche 1
  const montag = plusTage(vierter, 1 - wochentag(vierter) + (Number(nr) - 1) * 7);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => plusTage(montag, i));
}

export function nachbarWoche(woche, schritt) {
  return wochenKey(plusTage(tageDerWoche(woche)[0], schritt * 7));
}

export function formatTag(key) {
  const d = ausKey(key);
  return `${WOCHENTAGE[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`;
}

export function formatKurz(key) {
  const d = ausKey(key);
  return `${WOCHENTAGE[d.getDay()]} ${d.getDate()}.`;
}

// 125 → "2:05"
export function formatStunden(min) {
  const m = Math.round(min);
  return `${Math.floor(m / 60)}:${zwei(m % 60)}`;
}

// 50 → "50 min", 100 → "1:40 h"
export function formatDauer(min) {
  const m = Math.round(min);
  return m < 60 ? `${m} min` : `${formatStunden(m)} h`;
}

// Minuten seit Mitternacht → "18:40". Nach Mitternacht geht es bei 00:00 weiter.
export function formatUhr(min) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${zwei(Math.floor(m / 60))}:${zwei(m % 60)}`;
}

export function minAusUhr(uhr) {
  const [h, m] = uhr.split(":").map(Number);
  return h * 60 + m;
}

// "15.–21. März", über den Monatswechsel "29. März–4. April"
export function formatSpanne(woche) {
  const tage = tageDerWoche(woche);
  const [a, b] = [ausKey(tage[0]), ausKey(tage[6])];
  const von = a.getMonth() === b.getMonth() ? `${a.getDate()}.` : `${a.getDate()}. ${MONATE[a.getMonth()]}`;
  return `${von}–${b.getDate()}. ${MONATE[b.getMonth()]}`;
}

export const wochenNummer = (woche) => Number(woche.split("-W")[1]);

const TAGE_LANG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
export function formatLang(key) {
  const d = ausKey(key);
  return `${TAGE_LANG[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`;
}

// "3:40", "3,5" und "3" sind Stunden, ganze Zahlen über 24 Minuten. Sonst null.
export function dauerAusText(text) {
  const t = text.trim().replace(",", ".");
  const uhr = /^(\d{1,2}):([0-5]\d)$/.exec(t);
  const min = uhr ? Number(uhr[1]) * 60 + Number(uhr[2])
    : /^\d+(\.\d+)?$/.test(t) ? (Number(t) > 24 && Number.isInteger(Number(t)) ? Number(t) : Math.round(Number(t) * 60)) : null;
  return min != null && min <= 1440 ? min : null;
}
