import { after } from "next/server";
import { viewer } from "@/lib/auth";
import { route, uuid } from "@/lib/http";
import { runResearch } from "@/lib/research/runner";
import { reportHead } from "@/lib/services/reports";
export const maxDuration = 60;
export const GET = route<{ params: Promise<{ id: string }> }>(async (_r, { params }) => {
  const h = await reportHead(await viewer(), uuid.parse((await params).id));
  // Picks up a run that was cut short. Steps are claimed in the database, so this can't double up.
  if (h.jobs.some((j) => j.status === "queued" || j.status === "running")) after(() => runResearch(h.id));
  return Response.json({ status: h.status, jobs: h.jobs, ready: !!h.preliminary, failed: h.jobs.some((j) => j.step === "preliminary" && j.status === "failed") }, { headers: { "Cache-Control": "no-store" } });
});
