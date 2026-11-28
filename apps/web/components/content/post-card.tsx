import { Download, RefreshCw, Send, Sparkles, Trash } from "lucide-react";
import { Badge, Field, Input } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { berlinDateInfo } from "@/lib/berlin-time";
import type { Platform } from "@/lib/slots";
import { approvePost, deletePost, markPublished, regenerateCaption, reopenPost, savePost } from "@/app/(app)/content/actions";
import { CaptionField } from "./caption-field";
import { CopyButton } from "./copy-button";
import { PlatformCheckboxes, PlatformChips } from "./platforms";

export type PostView = {
  id: string;
  client_id: string;
  clientName: string;
  title: string | null;
  caption: string | null;
  first_comment: string | null;
  status: string;
  platforms: Platform[];
  scheduled_at: string | null;
  videoUrl: string | null;
  fileName: string | null;
  aiNote: string | null;
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function Video({ url }: { url: string | null }) {
  return url ? (
    <video src={url} controls playsInline preload="metadata" className="aspect-[9/16] w-full rounded-xl bg-zinc-900 object-contain" />
  ) : (
    <div className="flex aspect-[9/16] w-full items-center justify-center rounded-xl bg-zinc-100 text-xs text-zinc-400">Kein Video</div>
  );
}

/** Editable card for posts waiting for the internal check. */
export function ReviewCard({ post }: { post: PostView }) {
  const when = post.scheduled_at ? berlinDateInfo(new Date(post.scheduled_at)) : null;
  return (
    <article className="grid gap-5 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] md:grid-cols-[200px_1fr]">
      <Video url={post.videoUrl} />
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">{post.clientName}</Badge>
          {post.scheduled_at ? <span className="text-xs text-zinc-500">geplant für {fmt(post.scheduled_at)}</span> : <Badge tone="amber">ohne Termin</Badge>}
        </div>
        {post.aiNote && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{post.aiNote}</p>}
        <ActionForm action={savePost} className="space-y-3">
          <input type="hidden" name="post_id" value={post.id} />
          <CaptionField defaultValue={post.caption ?? ""} />
          <Field label="Erster Kommentar (optional)"><Input name="first_comment" defaultValue={post.first_comment ?? ""} /></Field>
          <div className="flex flex-wrap gap-3">
            <Field label="Datum"><Input name="date" type="date" defaultValue={when?.date ?? ""} /></Field>
            <Field label="Uhrzeit"><Input name="time" type="time" defaultValue={when?.time ?? "18:00"} /></Field>
          </div>
          <PlatformCheckboxes selected={post.platforms} />
          <div className="flex flex-wrap gap-2"><SubmitButton variant="secondary">Änderungen speichern</SubmitButton></div>
        </ActionForm>
        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
          <form action={approvePost}><input type="hidden" name="post_id" value={post.id} /><SubmitButton><Send size={15} /> Freigeben</SubmitButton></form>
          <form action={regenerateCaption}><input type="hidden" name="post_id" value={post.id} /><SubmitButton variant="ghost"><Sparkles size={15} /> Neue Caption</SubmitButton></form>
          <form action={deletePost} className="ml-auto"><input type="hidden" name="post_id" value={post.id} /><ConfirmSubmit message="Post und Video löschen?" variant="ghost"><Trash size={15} /></ConfirmSubmit></form>
        </div>
        <p className="text-xs text-zinc-400">Tipp: Erst „Änderungen speichern“, dann „Freigeben“.</p>
      </div>
    </article>
  );
}

/** Due post: until the platform APIs are approved, it is posted by hand. */
export function DueCard({ post }: { post: PostView }) {
  const text = [post.caption ?? "", post.first_comment ? `\n\nErster Kommentar: ${post.first_comment}` : ""].join("");
  return (
    <article className="grid gap-4 rounded-2xl border border-orange-200 bg-orange-50/40 p-4 md:grid-cols-[140px_1fr]">
      <Video url={post.videoUrl} />
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="amber">jetzt posten</Badge>
          <span className="text-sm font-semibold">{post.clientName}</span>
          <PlatformChips platforms={post.platforms} />
          {post.scheduled_at && <span className="text-xs text-zinc-500">{fmt(post.scheduled_at)}</span>}
        </div>
        <p className="line-clamp-4 whitespace-pre-wrap text-sm text-zinc-700">{post.caption}</p>
        <div className="flex flex-wrap gap-2">
          {post.videoUrl && <a href={post.videoUrl} download={post.fileName ?? "video.mp4"} className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium shadow-xs hover:bg-zinc-50"><Download size={15} /> Video laden</a>}
          <CopyButton text={text} />
          <form action={markPublished}><input type="hidden" name="post_id" value={post.id} /><SubmitButton>Als gepostet markieren</SubmitButton></form>
        </div>
      </div>
    </article>
  );
}

export function PlannedRow({ post }: { post: PostView }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
      <span className="w-14 tabular-nums font-semibold text-zinc-900">{post.scheduled_at ? berlinDateInfo(new Date(post.scheduled_at)).time : "–"}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{post.title || post.fileName || "Post"}</span>
        <span className="text-xs text-zinc-500">{post.clientName}</span>
      </span>
      <PlatformChips platforms={post.platforms} />
      <form action={reopenPost}><input type="hidden" name="post_id" value={post.id} /><SubmitButton variant="ghost"><RefreshCw size={14} /> Bearbeiten</SubmitButton></form>
    </li>
  );
}
