import { Laptop } from "lucide-react";
import { Card, Input, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { approvePairing } from "./actions";

export const metadata = { title: "Mac verbinden" };

export default async function ConnectPage({ searchParams }: PageProps<"/verbinden">) {
  const sp = await searchParams;
  const code = typeof sp.code === "string" ? sp.code : "";
  return (
    <div className="max-w-lg">
      <PageHeader eyebrow="Mac-Sync" title="Mac verbinden" description="Bestätige nur Codes, die du gerade selbst auf deinem Mac gestartet hast." />
      <Card icon={Laptop} title="Weiss Cloud Sync">
        <ActionForm action={approvePairing} className="space-y-4">
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">Code vom Mac</span>
            <Input name="code" defaultValue={code} required placeholder="XXXX-XXXX" className="font-mono text-lg tracking-[0.2em]" />
          </label>
          <SubmitButton>Diesen Mac verbinden</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
