import { accessibleClients, authenticateDevice, errorResponse, json } from "@/lib/sync/auth";
import { registerAndPlan, type RegisterVideoInput } from "@/lib/content/plan";
import { registerRaw } from "@/lib/video/raw";

export async function POST(request: Request) {
  try {
    const ctx = await authenticateDevice(request);
    const input = (await request.json()) as RegisterVideoInput & { raw?: boolean };
    const clients = await accessibleClients(ctx);
    if (!clients.some((c) => c.id === input.clientId)) return json({ error: "Kein Zugriff auf diesen Kunden." }, 403);
    // raw: footage from the "Rohmaterial" folder goes to the video studio instead of the planner
    const result = input.raw === true ? await registerRaw(ctx, input.clientId, input) : await registerAndPlan(ctx, { ...input, scheduledAt: null });
    return json(result, result.error ? 400 : 200);
  } catch (e) {
    return errorResponse(e);
  }
}
