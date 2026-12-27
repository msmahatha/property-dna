import { z } from "zod";
import { viewer } from "@/lib/auth";
import { rateLimit } from "@/lib/guard";
import { body, route, uuid } from "@/lib/http";
import { answer, fillSample, intakeState } from "@/lib/services/intake";
type C = { params: Promise<{ id: string }> };
export const GET = route<C>(async (req, { params }) => Response.json(await intakeState(await viewer(), uuid.parse((await params).id), new URL(req.url).searchParams.get("edit") ?? undefined)));
const schema = z.union([z.object({ action: z.literal("sample") }), z.object({ key: z.string().max(40), value: z.unknown() })]);
export const POST = route<C>(async (req, { params }) => {
  const id = uuid.parse((await params).id), v = await viewer(), b = await body(req, schema);
  await rateLimit(`answer:${id}`, 240, 3600);
  if ("action" in b) await fillSample(v, id);
  else { const r = await answer(v, id, b.key, b.value); if (r.error) return Response.json({ error: r.error, code: "answer" }, { status: 422 }); }
  return Response.json(await intakeState(v, id));
});
