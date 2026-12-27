import { rateLimit } from "@/lib/guard";
import { clientIp, route } from "@/lib/http";
import { sampleReport } from "@/lib/demo/fixtures";
import { renderReportPdf } from "@/lib/pdf/report-pdf";
export const GET = route(async (req) => {
  await rateLimit(`sample-pdf:${clientIp(req.headers)}`, 20, 3600);
  return new Response(new Uint8Array(await renderReportPdf(sampleReport(), { reference: "SAMPLE", version: 1 })), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="PropertyDNA sample report.pdf"' } });
});
