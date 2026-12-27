import { z } from "zod";
import { isStaff, verifyCode } from "@/lib/auth";
import { body, clientIp, route } from "@/lib/http";
const schema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()), code: z.string().trim().regex(/^\d{6}$/), acceptTerms: z.boolean().default(false) });
export const POST = route(async (req) => {
  const b = await body(req, schema), u = await verifyCode(b.email, b.code, b.acceptTerms, clientIp(req.headers));
  return Response.json({ ok: true, staff: isStaff(u) });
});
