import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Login" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-neutral-200 p-6 dark:border-neutral-800">
        <h1 className="mb-1 text-xl font-semibold">Weiss Cloud</h1>
        <p className="mb-6 text-sm text-neutral-500">Melde dich mit deiner E-Mail an. Du bekommst einen Login-Link.</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
