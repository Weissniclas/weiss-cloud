import { requireMembership } from "@/lib/session";

export async function UserBar() {
  const { user, membership } = await requireMembership();
  const org = membership.organizations as unknown as { name: string } | null;
  return (
    <div className="flex items-center justify-between gap-3 text-sm md:flex-col md:items-start">
      <div className="min-w-0">
        <p className="truncate font-medium">{org?.name ?? "Organisation"}</p>
        <p className="truncate text-neutral-500">{user.email}</p>
      </div>
      <form action="/auth/signout" method="post">
        <button className="text-neutral-500 underline-offset-4 hover:underline">Abmelden</button>
      </form>
    </div>
  );
}

export async function MembershipGate({ children }: { children: React.ReactNode }) {
  await requireMembership();
  return <>{children}</>;
}
