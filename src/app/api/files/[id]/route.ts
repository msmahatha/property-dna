import { isStaff, viewer } from "@/lib/auth";
import { asCustomer, q } from "@/lib/db";
import { notFound, route, uuid } from "@/lib/http";
import { checkFileUrl, getFile } from "@/lib/storage";
/** A signed, short-lived link is needed as well as access, so a leaked link is no use to anyone else. */
export const GET = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const id = uuid.parse((await params).id), v = await viewer(), sp = new URL(req.url).searchParams;
  if (!checkFileUrl(id, v.userId ?? v.guestHash ?? "", sp.get("exp") ?? "", sp.get("sig") ?? "")) throw notFound();
  const sql = "select storage_key, mime_type, file_name from uploaded_documents where id = $1";
  const [d] = isStaff(v.user) ? await q(sql, [id]) : await asCustomer(v, (t) => t(sql, [id]));
  if (!d) throw notFound();
  return new Response(new Uint8Array(await getFile(d.storage_key)), { headers: { "Content-Type": d.mime_type, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(d.file_name)}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
});
