import { z } from "zod";
import { viewer } from "@/lib/auth";
import { asCustomer, tx } from "@/lib/db";
import { audit, rateLimit } from "@/lib/guard";
import { AppError, body, clientIp, notFound, route, uuid } from "@/lib/http";
import { CALL_TIMES, indianMobile } from "@/lib/intake/callback";
const schema = z.object({ name: z.string().trim().min(2).max(80), phone: z.string().max(20), when: z.enum(CALL_TIMES) });
/** Saves a request for a call about the property in this conversation. Asking again replaces the earlier request. */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const b = await body(req, schema), id = uuid.parse((await params).id), v = await viewer(), phone = indianMobile(b.phone);
  if (!phone) throw new AppError(400, "Enter a 10-digit Indian mobile number.", "phone");
  await rateLimit(`callback:${clientIp(req.headers)}`, 6, 3600);
  // Row level security: someone else's conversation doesn't exist here.
  const [s] = await asCustomer(v, (t) => t("select s.id, r.id as report_id from analysis_sessions s join reports r on r.session_id = s.id where s.id = $1", [id]));
  if (!s) throw notFound();
  const facts = await asCustomer(v, (t) => t("select question_key, display from property_answers where session_id = $1 and question_key in ('project','location','price')", [id]));
  const of = (k: string) => (facts.find((f) => f.question_key === k)?.display as string | undefined) ?? "Not given";
  await tx(async (t) => {
    await t("delete from support_requests where report_id = $1 and kind = 'callback' and status = 'open'", [s.report_id]);
    const [r] = await t("insert into support_requests (user_id, report_id, kind, email, phone, subject, message) values ($1,$2,'callback',$3,$4,$5,$6) returning id", [v.userId, s.report_id, v.user?.email ?? null, phone, `Call ${b.name} about ${of("project")}`.slice(0, 150), `Best time: ${b.when}\nProperty: ${of("project")}\nLocation: ${of("location")}\nOffered price: ${of("price")}`]);
    await audit(v.userId, "callback_requested", "support_request", r.id, {}, t);
  });
  return Response.json({ phone });
});
