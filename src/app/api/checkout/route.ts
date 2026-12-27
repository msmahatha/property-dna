import { z } from "zod";
import { requireUser, viewer } from "@/lib/auth";
import { rateLimit } from "@/lib/guard";
import { body, route, uuid } from "@/lib/http";
import { startCheckout } from "@/lib/services/payments";
export const POST = route(async (req) => {
  const u = await requireUser(), { reportId } = await body(req, z.object({ reportId: uuid }));
  await rateLimit(`checkout:${u.id}`, 20, 3600);
  return Response.json(await startCheckout(u, await viewer(), reportId));
});
