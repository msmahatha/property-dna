import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { hmac, safeEqual } from "./crypto";
import { env } from "./env";
import { AppError } from "./http";

/** Private file storage: a Supabase bucket when configured, a local folder otherwise. */
const supabase = () => { const e = env(); return e.SUPABASE_URL && e.SUPABASE_SERVICE_ROLE_KEY ? { url: `${e.SUPABASE_URL}/storage/v1/object/${e.SUPABASE_BUCKET}`, key: e.SUPABASE_SERVICE_ROLE_KEY } : null; };
const local = (key: string) => {
  if (!/^[\w/-]+\.(pdf|jpg|png)$/.test(key) || key.includes("..")) throw new Error("Bad storage key");
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), env().LOCAL_FILES_DIR, key);
};
const auth = (key: string) => ({ Authorization: `Bearer ${key}`, apikey: key });

function requireStore() {
  if (!supabase() && env().APP_MODE === "production") throw new AppError(503, "File uploads are not available right now.", "storage_unavailable");
}
export async function putFile(key: string, data: Buffer, mime: string) {
  requireStore();
  const s = supabase();
  if (s) {
    const r = await fetch(`${s.url}/${key}`, { method: "POST", headers: { ...auth(s.key), "Content-Type": mime }, body: new Uint8Array(data) });
    if (!r.ok) throw new Error(`Storage upload failed: ${r.status}`);
    return;
  }
  await mkdir(path.dirname(local(key)), { recursive: true });
  await writeFile(local(key), data);
}
export async function getFile(key: string): Promise<Buffer> {
  const s = supabase();
  if (!s) return readFile(local(key));
  const r = await fetch(`${s.url}/${key}`, { headers: auth(s.key) });
  if (!r.ok) throw new Error(`Storage read failed: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
export async function deleteFile(key: string) {
  const s = supabase();
  if (!s) return rm(local(key), { force: true });
  const r = await fetch(`${s.url}/${key}`, { method: "DELETE", headers: auth(s.key) });
  if (!r.ok && r.status !== 404) throw new Error(`Storage delete failed: ${r.status}`);
}

export const MAX_FILE = 10 * 1024 * 1024;
/** Trusts the file's own bytes, not its name or the browser's claim. */
export function sniff(b: Buffer): { mime: "application/pdf" | "image/jpeg" | "image/png"; ext: string } | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  return null;
}

/** Links expire after five minutes and are bound to one viewer. */
export function signFileUrl(docId: string, viewerId: string) {
  const exp = Math.floor(Date.now() / 1000) + 300;
  return `/api/files/${docId}?exp=${exp}&sig=${hmac(`${docId}|${viewerId}|${exp}`)}`;
}
export const checkFileUrl = (docId: string, viewerId: string, exp: string, sig: string) => Number(exp) > Date.now() / 1000 && safeEqual(sig, hmac(`${docId}|${viewerId}|${exp}`));
