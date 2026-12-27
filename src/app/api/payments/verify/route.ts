import { z } from "zod";
import { requireUser, viewer } from "@/lib/auth";
import { body, route, uuid } from "@/lib/http";
import { verifyCheckout } from "@/lib/services/payments";
const schema = z.object({ orderId: uuid, paymentId: z.string().max(80), signature: z.string().max(200) });
export const POST = route(async (req) => { await requireUser(); return Response.json(await verifyCheckout(await viewer(), await body(req, schema))); });
