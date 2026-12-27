import { sha256 } from "@/lib/crypto";
import { AppError, route } from "@/lib/http";
import { webhookSignatureValid } from "@/lib/payments/provider";
import { handleWebhook } from "@/lib/services/payments";
export const POST = route(async (req) => {
  const raw = await req.text();
  if (!webhookSignatureValid(raw, req.headers.get("x-razorpay-signature") ?? "")) throw new AppError(400, "Invalid signature.");
  await handleWebhook(req.headers.get("x-razorpay-event-id") ?? sha256(raw), JSON.parse(raw));
  return Response.json({ ok: true });
}, { crossOrigin: true });
