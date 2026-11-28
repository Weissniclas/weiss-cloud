"use client";

import { useState } from "react";
import { Textarea } from "@/components/ui";

const LIMIT = 2200; // Instagram / TikTok caption limit

export function CaptionField({ defaultValue }: { defaultValue: string }) {
  const [value, setValue] = useState(defaultValue);
  const hashtags = (value.match(/#[\p{L}\p{N}_]+/gu) ?? []).length;
  return (
    <div className="space-y-1">
      <Textarea name="caption" rows={9} value={value} onChange={(e) => setValue(e.target.value)} className="font-[450]" />
      <p className={`flex justify-between text-xs ${value.length > LIMIT || hashtags > 30 ? "text-pop-pink" : "text-zinc-400"}`}>
        <span>{hashtags} Hashtags{hashtags > 30 ? " (Instagram erlaubt max. 30)" : ""}</span>
        <span className="tabular-nums">{value.length} / {LIMIT}</span>
      </p>
    </div>
  );
}
