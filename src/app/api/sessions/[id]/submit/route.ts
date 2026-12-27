import { after } from "next/server";
import { z } from "zod";
import { viewer } from "@/lib/auth";
import { body, route, uuid } from "@/lib/http";
import { runResearch } from "@/lib/research/runner";
import { submitSession } from "@/lib/services/intake";
export const maxDuration = 60;
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const { confirmed } = await body(req, z.object({ confirmed: z.boolean() }));
  const reportId = await submitSession(await viewer(), uuid.parse((await params).id), confirmed);
  after(() => runResearch(reportId));
  return Response.json({ reportId });
});
