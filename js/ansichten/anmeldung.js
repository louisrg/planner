import { html, useState } from "../preact.js";

// melde(email, passwort) gibt null zurück oder den Satz, was nicht stimmt.
export function Anmeldung({ melde }) {
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);

  async function absenden(e) {
    e.preventDefault();
    if (laeuft) return;
    const f = new FormData(e.currentTarget);
    setLaeuft(true);
    setMeldung("");
    const satz = await melde(String(f.get("email")).trim(), String(f.get("passwort")));
    setLaeuft(false);
    if (satz) setMeldung(satz);
  }

  return html`<section class="ansicht">
    <h1 class="titel">Life Planner 2027</h1>
    <form class="anmeldung" onSubmit=${absenden}>
      <label>E-Mail
        <input class="feld" name="email" type="email" autocomplete="username" autocapitalize="none" required />
      </label>
      <label>Passwort
        <input class="feld" name="passwort" type="password" autocomplete="current-password" required />
      </label>
      <button class="knopf" type="submit" disabled=${laeuft}>Anmelden</button>
      <p class="alarm" role="alert">${meldung}</p>
    </form>
  </section>`;
}
