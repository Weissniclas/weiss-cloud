"use client";

import { Download, Send, Sparkles, Trash, X } from "lucide-react";
import { Badge, Field, Input } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { CaptionField } from "@/components/content/caption-field";
import { CopyButton } from "@/components/content/copy-button";
import { PlatformCheckboxes } from "@/components/content/platforms";
import { berlinDateInfo } from "@/lib/berlin-time";
import type { ClientColor } from "@/lib/client-colors";
import { approvePost, deletePost, markPublished, regenerateCaption, reopenPost, savePost } from "@/app/(app)/content/actions";
import { STATUS_META, type PlannerPost } from "./types";

export function PostDrawer({ post, color, onClose }: { post: PlannerPost; color: ClientColor; onClose: () => void }) {
  const when = post.scheduledAt ? berlinDateInfo(new Date(post.scheduledAt)) : null;
  const meta = STATUS_META[post.status] ?? STATUS_META.idea;
  const inReview = post.status === "internal_review" || post.status === "client_review" || post.status === "idea" || post.status === "in_progress";
  const isPlanned = post.status === "approved" || post.status === "scheduled";

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal>
      <button aria-label="Schließen" onClick={onClose} className="absolute inset-0 bg-zinc-950/20 backdrop-blur-[2px]" />
      <aside className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-2xl">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-zinc-100 bg-white/95 px-5 py-4 backdrop-blur">
          <div className="min-w-0">
            <p className={`text-xs font-semibold ${color.text}`}>{post.clientName}</p>
            <h2 className="truncate text-lg font-semibold">{post.title || post.fileName || "Post"}</h2>
          </div>
          <span className="flex items-center gap-2">
            <Badge><span className={`h-2 w-2 rounded-full ${meta.dot}`} />{meta.label}</Badge>
            <button onClick={onClose} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100" aria-label="Schließen"><X size={18} /></button>
          </span>
        </header>

        <div className="grid gap-5 p-5 sm:grid-cols-[220px_1fr]">
          <div className="space-y-3">
            {post.videoUrl ? (
              <video key={post.videoUrl} src={post.videoUrl} controls playsInline preload="metadata" className="aspect-[9/16] w-full rounded-2xl bg-zinc-900 object-contain" />
            ) : (
              <div className="flex aspect-[9/16] items-center justify-center rounded-2xl bg-zinc-100 text-xs text-zinc-400">Kein Video</div>
            )}
            {post.videoUrl && (
              <a href={post.videoUrl} download={post.fileName ?? "video.mp4"} className="flex items-center justify-center gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-sm font-medium hover:bg-zinc-50">
                <Download size={15} /> Video laden
              </a>
            )}
          </div>

          <div className="min-w-0 space-y-4">
            {post.aiNote && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{post.aiNote}</p>}
            <ActionForm key={`${post.id}-${post.scheduledAt}`} action={savePost} className="space-y-3">
              <input type="hidden" name="post_id" value={post.id} />
              <CaptionField key={post.caption ?? ""} defaultValue={post.caption ?? ""} />
              <Field label="Erster Kommentar (optional)"><Input name="first_comment" defaultValue={post.firstComment ?? ""} /></Field>
              <div className="flex flex-wrap gap-3">
                <Field label="Datum"><Input name="date" type="date" defaultValue={when?.date ?? ""} /></Field>
                <Field label="Uhrzeit"><Input name="time" type="time" defaultValue={when?.time ?? "18:00"} /></Field>
              </div>
              <PlatformCheckboxes selected={post.platforms} />
              <SubmitButton variant="secondary">Speichern</SubmitButton>
            </ActionForm>

            <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-4">
              {inReview && (
                <form action={approvePost}><input type="hidden" name="post_id" value={post.id} /><SubmitButton><Send size={15} /> Freigeben</SubmitButton></form>
              )}
              {isPlanned && (
                <>
                  <CopyButton text={[post.caption ?? "", post.firstComment ? `\n\nErster Kommentar: ${post.firstComment}` : ""].join("")} />
                  <form action={markPublished}><input type="hidden" name="post_id" value={post.id} /><SubmitButton>Als gepostet markieren</SubmitButton></form>
                  <form action={reopenPost}><input type="hidden" name="post_id" value={post.id} /><SubmitButton variant="ghost">Zurück in Freigabe</SubmitButton></form>
                </>
              )}
              <form action={regenerateCaption}><input type="hidden" name="post_id" value={post.id} /><SubmitButton variant="ghost"><Sparkles size={15} /> Neue Caption</SubmitButton></form>
              <form action={async (fd) => { await deletePost(fd); onClose(); }} className="ml-auto">
                <input type="hidden" name="post_id" value={post.id} />
                <ConfirmSubmit message="Post und Video löschen?" variant="ghost"><Trash size={15} /></ConfirmSubmit>
              </form>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
