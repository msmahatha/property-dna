import { randomUUID } from "node:crypto";
import { viewer } from "@/lib/auth";
import { sha256 } from "@/lib/crypto";
import { json, q } from "@/lib/db";
import { extractDocument } from "@/lib/ai/extract";
import { rateLimit } from "@/lib/guard";
import { AppError, route, uuid } from "@/lib/http";
import { intakeState, ownSession } from "@/lib/services/intake";
import { MAX_FILE, putFile, sniff } from "@/lib/storage";
export const maxDuration = 60;
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const id = uuid.parse((await params).id), v = await viewer(), s = await ownSession(v, id);
  if (s.stage === "submitted") throw new AppError(409, "This property has already been submitted.");
  await rateLimit(`upload:${id}`, 10, 3600);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE + 100_000) throw new AppError(413, "That file is over 10 MB. Upload a smaller one.");
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || !file.size) throw new AppError(400, "Choose a file to upload.");
  if (file.size > MAX_FILE) throw new AppError(413, "That file is over 10 MB. Upload a smaller one.");
  const data = Buffer.from(await file.arrayBuffer()), kind = sniff(data);
  if (!kind) throw new AppError(415, "Only PDF, JPG and PNG files work here.");
  const [n] = await q("select count(*)::int as n from uploaded_documents where session_id = $1", [id]);
  if (n.n >= 5) throw new AppError(409, "You can add up to 5 files.");
  const key = `${id}/${randomUUID()}.${kind.ext}`;
  await putFile(key, data, kind.mime);
  const x = await extractDocument(data, kind.mime);
  await q("insert into uploaded_documents (session_id, uploaded_by, purpose, file_name, mime_type, size_bytes, storage_key, sha256, extraction, extraction_status) values ($1,$2,'customer',$3,$4,$5,$6,$7,$8::text::jsonb,$9)",
    [id, v.userId, file.name.replace(/[^\p{L}\p{N}._ -]/gu, "").slice(-100) || `document.${kind.ext}`, kind.mime, data.length, key, sha256(data), json(x.fields), x.status]);
  return Response.json(await intakeState(v, id));
});
