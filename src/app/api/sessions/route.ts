import { z } from "zod";
import { ensureGuest, viewer } from "@/lib/auth";
import { rateLimit } from "@/lib/guard";
import { body, clientIp, route } from "@/lib/http";
import { answer, intakeState, startSession } from "@/lib/services/intake";
const schema = z.object({ project: z.string().max(200).optional() });
export const POST = route(async (req) => {
  await rateLimit(`start:${clientIp(req.headers)}`, 30, 3600);
  const { project } = await body(req, schema), v = await viewer();
  if (!v.userId) v.guestHash = await ensureGuest();
  const id = await startSession(v);
  if (project?.trim()) await answer(v, id, "project", project);
  return Response.json(await intakeState(v, id));
});
