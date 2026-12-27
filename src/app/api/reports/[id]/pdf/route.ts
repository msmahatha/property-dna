import { viewer } from "@/lib/auth";
import { rateLimit, track } from "@/lib/guard";
import { notFound, route, uuid } from "@/lib/http";
import { renderReportPdf } from "@/lib/pdf/report-pdf";
import { paidReport, reportHead } from "@/lib/services/reports";
export const maxDuration = 60;
export const GET = route<{ params: Promise<{ id: string }> }>(async (_r, { params }) => {
  const v = await viewer(), id = uuid.parse((await params).id), r = await paidReport(v, id);
  if (!r) throw notFound();
  await rateLimit(`pdf:${v.userId}`, 30, 3600);
  const pdf = await renderReportPdf(r.content, { reference: id.slice(0, 8).toUpperCase(), version: r.version });
  await track("report_downloaded", { sessionId: (await reportHead(v, id)).sessionId });
  const name = `PropertyDNA ${r.content.property.projectName}`.replace(/[^A-Za-z0-9 _-]/g, "").trim();
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}.pdf"`, "Cache-Control": "private, no-store" } });
});
