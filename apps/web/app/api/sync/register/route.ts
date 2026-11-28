import { accessibleClients, authenticateDevice, errorResponse, json } from "@/lib/sync/auth";
import { registerAndPlan, type RegisterVideoInput } from "@/lib/content/plan";

export async function POST(request: Request) {
  try {
    const ctx = await authenticateDevice(request);
    const input = (await request.json()) as RegisterVideoInput;
    const clients = await accessibleClients(ctx);
    if (!clients.some((c) => c.id === input.clientId)) return json({ error: "Kein Zugriff auf diesen Kunden." }, 403);
    const result = await registerAndPlan(ctx, { ...input, scheduledAt: null });
    return json(result, result.error ? 400 : 200);
  } catch (e) {
    return errorResponse(e);
  }
}
