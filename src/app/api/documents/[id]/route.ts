import { z } from "zod";
import { viewer } from "@/lib/auth";
import { asCustomer, q } from "@/lib/db";
import { body, notFound, route, uuid } from "@/lib/http";
import { answer, intakeState } from "@/lib/services/intake";
import { EXTRACTABLE } from "@/lib/ai/extract";
import { deleteFile } from "@/lib/storage";
type C = { params: Promise<{ id: string }> };
async function own(id: string) {
  const v = await viewer();
  const [d] = await asCustomer(v, (t) => t("select d.id, d.session_id, d.storage_key, s.stage from uploaded_documents d join analysis_sessions s on s.id = d.session_id where d.id = $1", [uuid.parse(id)]));
  if (!d || d.stage === "submitted") throw notFound();
  return { v, d };
}
/** Applies only the extracted values the customer ticked, through the same validation as typed answers. */
export const POST = route<C>(async (req, { params }) => {
  const { v, d } = await own((await params).id), { accept } = await body(req, z.object({ accept: z.record(z.string(), z.string().max(200)) }));
  const problems: string[] = [];
  for (const [k, val] of Object.entries(accept)) if (k in EXTRACTABLE) {
    try { const r = await answer(v, d.session_id, k, val, "document"); if (r.error) problems.push(`${EXTRACTABLE[k as keyof typeof EXTRACTABLE]}: ${r.error}`); }
    catch { problems.push(`${EXTRACTABLE[k as keyof typeof EXTRACTABLE]} doesn't apply to this property.`); }
  }
  await q("update uploaded_documents set extraction_status = 'confirmed' where id = $1", [d.id]);
  return Response.json({ ...(await intakeState(v, d.session_id)), problems });
});
export const DELETE = route<C>(async (_r, { params }) => {
  const { v, d } = await own((await params).id);
  await deleteFile(d.storage_key); await q("delete from uploaded_documents where id = $1", [d.id]);
  return Response.json(await intakeState(v, d.session_id));
});
