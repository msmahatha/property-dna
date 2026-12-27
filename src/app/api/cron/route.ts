import { safeEqual } from "@/lib/crypto";
import { q } from "@/lib/db";
import { env } from "@/lib/env";
import { notFound, route } from "@/lib/http";
import { runResearch } from "@/lib/research/runner";
import { applyRetention } from "@/lib/services/account";
export const maxDuration = 300;
/** Call daily, or more often, with Authorization: Bearer CRON_SECRET. Finishes stuck research and applies retention rules. */
export const GET = route(async (req) => {
  const s = env().CRON_SECRET;
  if (!s || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${s}`)) throw notFound();
  const stuck = await q("select distinct report_id from research_jobs where status in ('queued','running') and attempts < 3 limit 20");
  for (const r of stuck) await runResearch(r.report_id);
  return Response.json({ resumed: stuck.length, ...(await applyRetention()) });
});
