import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "./env";

export class AppError extends Error { constructor(public status: number, message: string, public code = "error") { super(message); } }
export const notFound = () => new AppError(404, "We couldn't find that.", "not_found");

/** Wraps a route handler: same-origin check for writes, consistent errors, no internals leaked. */
export function route<C>(fn: (req: Request, ctx: C) => Promise<Response>, o: { crossOrigin?: boolean } = {}) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      if (!o.crossOrigin && !["GET", "HEAD"].includes(req.method)) {
        const origin = req.headers.get("origin"), host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
        if (origin && new URL(origin).host !== host && origin !== env().APP_URL) throw new AppError(403, "Request blocked.");
      }
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof AppError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
      if (e instanceof z.ZodError) return NextResponse.json({ error: "Some details are missing or not valid.", code: "invalid" }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong on our side. Try again.", code: "server" }, { status: 500 });
    }
  };
}
export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try { raw = await req.json(); } catch { throw new AppError(400, "The request could not be read."); }
  return schema.parse(raw);
}
export const uuid = z.string().uuid();
/** Vercel sets x-real-ip itself, so a visitor cannot forge it there. */
export const clientIp = (h: Headers) => h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";
