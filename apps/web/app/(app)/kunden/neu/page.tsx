import { Card, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/session";
import { ClientForm } from "../client-form";

export const metadata = { title: "Neuer Kunde" };

export default async function NewClientPage() {
  await requireStaff();
  return (
    <div className="max-w-2xl">
      <PageHeader title="Neuer Kunde" />
      <Card><ClientForm /></Card>
    </div>
  );
}
