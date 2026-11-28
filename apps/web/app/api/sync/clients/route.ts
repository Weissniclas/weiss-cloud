import { accessibleClients, authenticateDevice, errorResponse, json } from "@/lib/sync/auth";

export async function GET(request: Request) {
  try {
    const ctx = await authenticateDevice(request);
    const clients = await accessibleClients(ctx);
    return json({ orgId: ctx.orgId, clients: clients.map((c) => ({ id: c.id, name: c.name })) });
  } catch (e) {
    return errorResponse(e);
  }
}
