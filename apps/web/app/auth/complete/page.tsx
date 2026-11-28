import { Suspense } from "react";
import { CompleteLogin } from "./complete";

export default function CompletePage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Suspense>
        <CompleteLogin />
      </Suspense>
    </main>
  );
}
