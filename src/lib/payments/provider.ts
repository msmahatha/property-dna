import { hmac, safeEqual, token } from "../crypto";
import { env, isDemo } from "../env";
import { AppError } from "../http";

export type ProviderName = "razorpay" | "simulated";
const API = "https://api.razorpay.com/v1";
export const razorpayConfigured = () => !!(env().RAZORPAY_KEY_ID && env().RAZORPAY_KEY_SECRET);

/** Production without Razorpay keys has no way to take payment. There is no fallback. */
export function activeProvider(): ProviderName | null {
  if (razorpayConfigured()) return "razorpay";
  return isDemo() ? "simulated" : null;
}

async function rz<T>(path: string, init?: { method: string; body: unknown }): Promise<T> {
  const e = env();
  const r = await fetch(`${API}${path}`, {
    method: init?.method ?? "GET", signal: AbortSignal.timeout(15000), body: init ? JSON.stringify(init.body) : undefined,
    headers: { Authorization: `Basic ${Buffer.from(`${e.RAZORPAY_KEY_ID}:${e.RAZORPAY_KEY_SECRET}`).toString("base64")}`, "Content-Type": "application/json" },
  });
  if (!r.ok) { console.error("razorpay", path.split("/")[1], r.status); throw new AppError(502, "The payment service didn't respond. You have not been charged. Try again.", "provider"); }
  return r.json() as Promise<T>;
}
export interface RzPayment { id: string; order_id: string; amount: number; currency: string; status: "created" | "authorized" | "captured" | "refunded" | "failed"; method?: string; error_description?: string }

export async function createProviderOrder(provider: ProviderName, amountInr: number, receipt: string): Promise<string> {
  if (provider === "simulated") { if (!isDemo()) throw new AppError(403, "Not available."); return `sim_order_${token(12)}`; }
  return (await rz<{ id: string }>("/orders", { method: "POST", body: { amount: amountInr * 100, currency: "INR", receipt } })).id;
}
export const fetchPayment = (id: string) => rz<RzPayment>(`/payments/${encodeURIComponent(id)}`);
export const capturePayment = (p: RzPayment) => rz<RzPayment>(`/payments/${encodeURIComponent(p.id)}/capture`, { method: "POST", body: { amount: p.amount, currency: "INR" } });
export const orderPayments = (orderId: string) => rz<{ items: RzPayment[] }>(`/orders/${encodeURIComponent(orderId)}/payments`);
export const refundPayment = (id: string, amountInr: number) => rz<{ id: string; status: string }>(`/payments/${encodeURIComponent(id)}/refund`, { method: "POST", body: { amount: amountInr * 100 } });

export const checkoutSignatureValid = (orderId: string, paymentId: string, sig: string) => !!env().RAZORPAY_KEY_SECRET && safeEqual(hmac(`${orderId}|${paymentId}`, env().RAZORPAY_KEY_SECRET), sig);
export const webhookSignatureValid = (raw: string, sig: string) => !!env().RAZORPAY_WEBHOOK_SECRET && safeEqual(hmac(raw, env().RAZORPAY_WEBHOOK_SECRET), sig);
