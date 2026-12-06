import { notFound } from "next/navigation";
import { Editor } from "@/components/video/editor";
import type { StudioAsset } from "@/components/video/types";
import { requireSession } from "@/lib/session";
import { sanitizeTimeline } from "@/lib/video/timeline";

export const metadata = { title: "Schnitt · Video-Studio" };

const URL_TTL = 60 * 60 * 12;

export default async function EditPage({ params }: PageProps<"/video/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await requireSession();
  const { data: edit } = await s.supabase.from("video_edits").select("*").eq("id", id).maybeSingle();
  if (!edit) notFound();

  const [{ data: client }, { data: kit }, { data: assets }] = await Promise.all([
    s.supabase.from("clients").select("id, name").eq("id", edit.client_id).single(),
    s.supabase.from("brand_kits").select("colors").eq("client_id", edit.client_id).maybeSingle(),
    s.supabase
      .from("media_assets")
      .select("id, kind, storage_path, frame_paths, file_name, duration_sec, width, height, created_at")
      .eq("client_id", edit.client_id)
      .like("mime_type", "video/%")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const rows = assets ?? [];
  const paths = rows.flatMap((a) => [a.storage_path, ...(a.frame_paths[0] ? [a.frame_paths[0]] : [])]);
  const { data: signed } = paths.length ? await s.supabase.storage.from("media").createSignedUrls(paths, URL_TTL) : { data: [] };
  const url = new Map((signed ?? []).map((x) => [x.path, x.signedUrl]));

  const studioAssets: StudioAsset[] = rows.flatMap((a) => {
    const videoUrl = url.get(a.storage_path);
    if (!videoUrl) return [];
    return [{
      id: a.id,
      kind: a.kind,
      name: a.file_name,
      storagePath: a.storage_path,
      url: videoUrl,
      thumbUrl: a.frame_paths[0] ? url.get(a.frame_paths[0]) ?? null : null,
      duration: a.duration_sec != null ? Number(a.duration_sec) : null,
      width: a.width,
      height: a.height,
      createdAt: a.created_at,
    }];
  });

  const brandColors = (kit?.colors ?? []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toLowerCase());

  return (
    <Editor
      key={edit.id}
      orgId={s.orgId}
      edit={{
        id: edit.id,
        clientId: edit.client_id,
        clientName: client?.name ?? "Kunde",
        title: edit.title,
        format: edit.format,
        timeline: sanitizeTimeline(edit.timeline),
        exportedAt: edit.exported_at,
        postId: edit.post_id,
      }}
      assets={studioAssets}
      brandColors={brandColors}
    />
  );
}
