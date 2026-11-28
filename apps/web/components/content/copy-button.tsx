"use client";

import { useState } from "react";
import { Copy, CopyCheck } from "lucide-react";
import { Button } from "@/components/ui";

export function CopyButton({ text, label = "Caption kopieren" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <CopyCheck size={15} className="text-lime-600" /> : <Copy size={15} />} {done ? "Kopiert" : label}
    </Button>
  );
}
