import { z } from "zod";
import { viewer } from "@/lib/auth";
import { asCustomer, tx } from "@/lib/db";
import { audit, rateLimit } from "@/lib/guard";
import { AppError, body, clientIp, notFound, route, uuid } from "@/lib/http";
import { setStatus } from "@/lib/research/runner";
const schema = z.object({ kind: z.enum(["support", "correction", "deletion"]), email: z.string().trim().toLowerCase().pipe(z.email()).optional(), subject: z.string().trim().min(3).max(150), message: z.string().trim().min(10).max(3000), reportId: uuid.optional() });
export const POST = route(async (req) => {
  const b = await body(req, schema), v = await viewer(), email = v.user?.email ?? b.email;
  await rateLimit(`support:${clientIp(req.headers)}`, 10, 3600);
  if (!email) throw new AppError(400, "Enter your email so we can reply.");
  if (b.kind !== "support" && !v.user) throw new AppError(401, "Sign in to continue.", "sign_in");
  if (b.reportId) {
    const [r] = await asCustomer(v, (t) => t("select r.id, r.status from reports r where r.id = $1", [b.reportId]));
    if (!r) throw notFound();
    if (b.kind === "correction" && r.status !== "delivered") throw new AppError(409, "You can ask for a correction once the report has been delivered.");
  } else if (b.kind === "correction") throw new AppError(400, "Choose the report to correct.");
  await tx(async (t) => {
    const [s] = await t("insert into support_requests (user_id, report_id, kind, email, subject, message) values ($1,$2,$3,$4,$5,$6) returning id", [v.userId, b.reportId ?? null, b.kind, email, b.subject, b.message]);
    if (b.kind === "correction") await setStatus(t, b.reportId!, "correction_requested", v.userId);
    if (b.kind === "deletion") await t("update profiles set deletion_requested_at = now() where id = $1", [v.userId]);
    await audit(v.userId, `${b.kind}_requested`, "support_request", s.id, {}, t);
  });
  return Response.json({ ok: true });
});
