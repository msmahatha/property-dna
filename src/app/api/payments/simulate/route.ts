import { z } from "zod";
import { requireUser, viewer } from "@/lib/auth";
import { isDemo } from "@/lib/env";
import { body, notFound, route, uuid } from "@/lib/http";
import { simulate } from "@/lib/services/payments";
/** Demo only. In production this returns 404, and the database also rejects simulated orders. */
export const POST = route(async (req) => {
  if (!isDemo()) throw notFound();
  await requireUser();
  const b = await body(req, z.object({ orderId: uuid, outcome: z.enum(["success", "failure"]) }));
  return Response.json(await simulate(await viewer(), b.orderId, b.outcome));
});
