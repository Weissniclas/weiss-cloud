import Link from "next/link";
import { Todo } from "@/components/todo";

export const metadata = { title: "Datenschutzerklärung", robots: { index: true } };

export default function Page() {
  return (
    <>
      <h1>Datenschutzerklärung</h1>
      <p><Todo>Vollständige Datenschutzerklärung von Datenschutzbeauftragtem/Anwalt einsetzen. Die folgenden Punkte sind die Inhalte, die Meta, TikTok, LinkedIn und Google im App-Review sehen wollen.</Todo></p>
      <h2>1. Verantwortlicher</h2>
      <p><Todo>Name, Anschrift, E-Mail des Verantwortlichen</Todo></p>
      <h2>2. Welche Daten wir verarbeiten</h2>
      <p>Diese Anwendung ist ein internes Werkzeug unserer Agentur. Wir verarbeiten Login-Daten des Teams (E-Mail), Stammdaten unserer Kunden sowie – nach ausdrücklicher Verbindung durch den Kunden per OAuth – Zugriffstoken und Inhalte/Kennzahlen der verbundenen Social-Media-Konten (Instagram, Facebook, TikTok, LinkedIn, YouTube), um in deren Auftrag Beiträge zu veröffentlichen und Statistiken auszuwerten.</p>
      <h2>3. Zweck und Rechtsgrundlage</h2>
      <p>Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO) gegenüber unseren Kunden. <Todo>ergänzen</Todo></p>
      <h2>4. Empfänger / Auftragsverarbeiter</h2>
      <p>Hosting: Vercel Inc. (Region Frankfurt), Datenbank: Supabase (Region Frankfurt). <Todo>weitere Dienste: E-Mail, KI, Monitoring</Todo></p>
      <h2>5. Speicherdauer</h2>
      <p>Zugriffstoken werden bei Trennung des Kontos oder Vertragsende sofort widerrufen und gelöscht. <Todo>Fristen ergänzen</Todo></p>
      <h2>6. Deine Rechte</h2>
      <p>Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch und Beschwerde bei einer Aufsichtsbehörde. Zur Löschung siehe <Link href="/datenloeschung" className="underline">Datenlöschung</Link>.</p>
    </>
  );
}
