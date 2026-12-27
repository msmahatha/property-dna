import { z } from "zod";
import { rateLimit, track, visitorHash } from "@/lib/guard";
import { body, clientIp, route } from "@/lib/http";
export const POST = route(async (req) => {
  const { name } = await body(req, z.object({ name: z.enum(["landing_viewed", "sample_viewed", "pricing_viewed"]) }));
  const ip = clientIp(req.headers);
  await rateLimit(`event:${ip}`, 120, 3600);
  await track(name, { visitor: visitorHash(ip, req.headers.get("user-agent") ?? "") });
  return new Response(null, { status: 204 });
});
