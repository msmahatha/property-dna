import { z } from "zod";
import { requestCode } from "@/lib/auth";
import { body, clientIp, route } from "@/lib/http";
const schema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email().max(200)) });
export const POST = route(async (req) => Response.json({ ok: true, ...(await requestCode((await body(req, schema)).email, clientIp(req.headers))) }));
