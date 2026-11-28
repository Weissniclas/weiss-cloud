import { Todo } from "@/components/todo";

export const metadata = { title: "Impressum", robots: { index: true } };

export default function Page() {
  return (
    <>
      <h1>Impressum</h1>
      <h2>Angaben gemäß § 5 DDG</h2>
      <p><Todo>Firmenname / Name</Todo><br /><Todo>Straße und Hausnummer</Todo><br /><Todo>PLZ Ort</Todo></p>
      <h2>Kontakt</h2>
      <p>Telefon: <Todo>Telefonnummer</Todo><br />E-Mail: <Todo>E-Mail-Adresse</Todo></p>
      <h2>Vertretungsberechtigt</h2>
      <p><Todo>Geschäftsführer/Inhaber</Todo></p>
      <h2>Registereintrag & Umsatzsteuer</h2>
      <p>Registergericht: <Todo>falls vorhanden</Todo> · Registernummer: <Todo>falls vorhanden</Todo><br />USt-IdNr.: <Todo>USt-IdNr.</Todo></p>
      <p className="text-xs text-neutral-500">Vorlage, bitte von Datenschutz-/Rechtsberatung prüfen lassen.</p>
    </>
  );
}
