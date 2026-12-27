import { z } from "zod";
import { requireUser, viewer } from "@/lib/auth";
import { q } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { track } from "@/lib/guard";
import { AppError, body, notFound, route, uuid } from "@/lib/http";
import { paidReport } from "@/lib/services/reports";
import { PROPERTY_TYPES } from "@/lib/domain/types";
const schema = z.object({ reportId: uuid, name: z.string().trim().min(2).max(80), city: z.string().trim().min(2).max(60), body: z.string().trim().min(20).max(800), benefit: z.string().trim().max(200).optional(), consent: z.literal(true) });
export const POST = route(async (req) => {
  const u = await requireUser(), b = await body(req, schema), r = await paidReport(await viewer(), b.reportId);
  if (!r) throw notFound();
  if ((await q("select 1 from testimonials where user_id = $1 and report_id = $2", [u.id, b.reportId])).length) throw new AppError(409, "You've already shared your experience of this report.");
  await q("insert into testimonials (user_id, report_id, display_name, city, property_category, body, financial_benefit, purchase_verified, consent_to_publish, is_demo) values ($1,$2,$3,$4,$5,$6,$7,true,true,$8)", [u.id, b.reportId, b.name, b.city, PROPERTY_TYPES[r.content.property.type], b.body, b.benefit || null, isDemo()]);
  await track("testimonial_submitted");
  return Response.json({ ok: true });
});
