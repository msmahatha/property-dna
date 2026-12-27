import { z } from "zod";
import { requireUser, viewer } from "@/lib/auth";
import { body, route, uuid } from "@/lib/http";
import { requestRefund } from "@/lib/services/payments";
export const POST = route(async (req) => {
  const u = await requireUser(), b = await body(req, z.object({ orderId: uuid, reason: z.string().trim().min(5).max(1000) }));
  await requestRefund(await viewer(), u.id, b.orderId, b.reason);
  return Response.json({ ok: true });
});
