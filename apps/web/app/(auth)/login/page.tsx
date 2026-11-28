import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "./login-form";

export const metadata = { title: "Login" };

export default function LoginPage() {
  return (
    <AuthShell title="Willkommen zurück" subtitle="Melde dich mit deinem Team-Zugang an.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
