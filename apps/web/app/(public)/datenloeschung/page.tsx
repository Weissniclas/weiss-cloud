import { Todo } from "@/components/todo";

export const metadata = { title: "Datenlöschung", robots: { index: true } };

export default function Page() {
  return (
    <>
      <h1>Anleitung zur Datenlöschung</h1>
      <p>So lässt du alle Daten löschen, die wir über dein verbundenes Social-Media-Konto gespeichert haben:</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Schreib eine E-Mail an <Todo>datenschutz@deine-agentur.de</Todo> mit dem Betreff „Datenlöschung“ und dem Namen des verbundenen Kontos.</li>
        <li>Wir widerrufen die Zugriffstoken sofort und löschen alle zugehörigen Daten innerhalb von 30 Tagen.</li>
        <li>Du erhältst eine Bestätigung per E-Mail.</li>
      </ol>
      <p>Alternativ kannst du den Zugriff auch direkt in den Einstellungen der Plattform entfernen (z. B. Facebook → Einstellungen → Apps und Websites). Wir werden darüber benachrichtigt und löschen die Daten automatisch.</p>
    </>
  );
}
