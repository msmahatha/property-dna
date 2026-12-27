import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { body, route } from "@/lib/http";
const schema = z.object({ fullName: z.string().trim().max(100), city: z.string().trim().max(60), marketing: z.boolean() });
export const POST = route(async (req) => {
  const u = await requireUser(), b = await body(req, schema);
  await q("update profiles set full_name = $2, city = $3, marketing_consent = $4 where id = $1", [u.id, b.fullName || null, b.city || null, b.marketing]);
  return Response.json({ ok: true });
});
