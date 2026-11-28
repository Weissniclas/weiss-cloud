export type ActionResult = { ok?: boolean; error?: string; message?: string };

export const str = (fd: FormData, key: string) => {
  const v = String(fd.get(key) ?? "").trim();
  return v === "" ? null : v;
};

export const int = (fd: FormData, key: string) => {
  const v = str(fd, key);
  if (v == null) return null;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
};

export const list = (fd: FormData, key: string) =>
  (str(fd, key) ?? "")
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);

export function fail(error: unknown): ActionResult {
  const message =
    typeof error === "object" && error && "message" in error ? String((error as { message: string }).message) : String(error);
  if (message.includes("row-level security")) return { error: "Dafür fehlen dir die Rechte." };
  return { error: message };
}
