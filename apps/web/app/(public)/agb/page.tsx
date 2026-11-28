import { Todo } from "@/components/todo";

export const metadata = { title: "Nutzungsbedingungen", robots: { index: true } };

export default function Page() {
  return (
    <>
      <h1>Nutzungsbedingungen</h1>
      <p><Todo>Nutzungsbedingungen einsetzen</Todo></p>
      <p>Die Anwendung wird ausschließlich von unserer Agentur und deren Kunden im Rahmen eines bestehenden Dienstleistungsvertrags genutzt. Kunden können verbundene Social-Media-Konten jederzeit trennen.</p>
    </>
  );
}
