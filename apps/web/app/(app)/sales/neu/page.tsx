import { Card, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/session";
import { todayBerlin } from "@/lib/format";
import type { Package } from "@/lib/types";
import { DealForm } from "../deal-form";

export const metadata = { title: "Neuer Lead" };

export default async function NewDealPage() {
  const s = await requireStaff();
  const { data } = await s.supabase.from("packages").select("*").eq("org_id", s.orgId).eq("active", true).order("monthly_price_cents");
  return (
    <div className="max-w-2xl">
      <PageHeader title="Neuer Lead" />
      <Card><DealForm packages={(data ?? []) as Package[]} defaultNextStepAt={todayBerlin()} /></Card>
    </div>
  );
}
