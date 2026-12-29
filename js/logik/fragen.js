// Alle Fragen der geführten Abläufe an einer Stelle. Der Schlüssel ist der Name der gespeicherten Antwort.
export const BREMSEN = ["Handy", "Kein Plan", "Müde", "Schule", "Zu viel vorgenommen", "Nichts"];
export const LEBEN = [["schule", "Schule"], ["business", "Business"], ["geld", "Geld"], ["koerper", "Körper"], ["schlaf", "Schlaf"], ["menschen", "Familie und Freunde"], ["kopf", "Kopf"], ["spass", "Spaß"]];

export const WOCHE = {
  gut: "Was lief diese Woche gut?",
  bremse: "Was hat dich am meisten aufgehalten?",
  anders: "Was machst du nächste Woche anders?",
};
export const QUARTAL = {
  stolz: "Was kannst oder hast du jetzt, das du vor drei Monaten nicht hattest?",
  schwer: "Was hat nicht funktioniert, und woran lag es?",
  muster: "Was fällt dir auf, wenn du das liest?",
  aufhoeren: "Womit hörst du auf?",
  fokus: "Was ist die eine Sache, die in den nächsten drei Monaten zählt?",
};
export const WEGE = 5;
export const PLAN = {
  rueckJahr: "Was lief hier 2026 nicht gut, und wo wolltest du eigentlich hin?",
  rueck: "Was lief hier im letzten Quartal nicht gut?",
};
export const TIEFE = {
  warum1: "Warum willst du das?",
  warum2: "Und warum ist dir das wichtig?",
  anders: "Was ist an einem normalen Tag anders, wenn du es geschafft hast?",
  sonst: "Was passiert, wenn du es wieder nicht durchziehst?",
  wer: "Was tut jemand jeden Tag, der das schafft?",
};

// Die Jahresplanung in Teilen. Die Teile je Ziel kommen in ablaeufe/jahr.js dazu.
export const JAHR = {
  rueck: { titel: "2026 abschließen", fragen: {
    gut: "Was ist 2026 gut gelaufen?",
    kosten: "Was hat dich 2026 viel Zeit gekostet und nichts gebracht?",
    gelernt: "Was weißt du jetzt über dich, das du vor einem Jahr nicht wusstest?" } },
  bild: { titel: "Dein Bild von 2027", fragen: {
    tag: "Es ist Freitag, der 31. Dezember 2027. Wie sieht ein normaler Tag in deinem Leben aus?",
    stolz: "Worauf bist du an diesem Abend stolz?",
    mensch: "Was sagen Leute über dich, die dich gut kennen?" } },
  stand: { titel: "Wo du stehst", fragen: {
    noten: "Wie zufrieden bist du gerade?",
    hebel: "Welcher Bereich würde die anderen mitziehen?",
    hebelWas: "Woran würdest du dort in drei Monaten einen Punkt mehr merken?" } },
  nein: { titel: "Was du nicht machst", fragen: {
    aufhoeren: "Womit hörst du 2027 auf?",
    absagen: "Was klingt gut, lenkt dich aber von deinen Zielen ab?" } },
  alltag: { titel: "Dein Alltag", fragen: {
    zeiten: "Wann arbeitest du an deinen Zielen?",
    handy: "Wo liegt dein Handy, während du arbeitest, und wo in der Nacht?",
    gewohnheiten: "Was willst du jeden Tag tun?" } },
  anfang: { titel: "Der Anfang", fragen: {
    fokus: "Was ist die eine Sache, die bis 31. März zählt?",
    schritte: "Was ist je Ziel der allererste Schritt?" } },
};
