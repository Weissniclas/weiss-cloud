import { accessibleClients, authenticateDevice, errorResponse, json } from "@/lib/sync/auth";

const EXT = /^(mp4|mov|m4v|webm|jpg)$/;

/** Signed upload URL so the Mac uploads straight to storage (Vercel limits request bodies to 4.5 MB). */
export async function POST(request: Request) {
  try {
    const ctx = await authenticateDevice(request);
    const { clientId, kind, ext, id } = (await request.json()) as { clientId: string; kind: "video" | "raw" | "frame"; ext: string; id: string };
    if (!EXT.test(ext ?? "") || !/^[A-Za-z0-9-]{8,80}$/.test(id ?? "") || !["video", "raw", "frame"].includes(kind)) {
      return json({ error: "Ungültige Anfrage." }, 400);
    }
    const clients = await accessibleClients(ctx);
    if (!clients.some((c) => c.id === clientId)) return json({ error: "Kein Zugriff auf diesen Kunden." }, 403);
    const path = `${ctx.orgId}/${clientId}/${kind === "video" ? "videos" : kind === "raw" ? "raw" : "frames"}/${id}.${ext}`;
    const { data, error } = await ctx.supabase.storage.from("media").createSignedUploadUrl(path);
    if (error) throw error;
    return json({ path, token: data.token, signedUrl: data.signedUrl });
  } catch (e) {
    return errorResponse(e);
  }
}
