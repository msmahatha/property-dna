import type { Metadata } from "next";
import Link from "next/link";
import { Beacon } from "@/components/beacon";
import { ReportView } from "@/components/report/report-view";
import { Button } from "@/components/ui/button";
import { sampleReport } from "@/lib/demo/fixtures";
export const metadata: Metadata = { title: "Sample report" };
export default function SampleReport() {
  return <><Beacon name="sample_viewed" /><ReportView report={sampleReport()} reviewed={false} actions={<><Button asChild variant="outline"><a href="/api/sample-report/pdf">Download sample PDF</a></Button><Button asChild variant="mint"><Link href="/analyse">Analyse my property</Link></Button></>}
    note={<p className="mb-5 text-[0.95rem] font-medium text-attention">This is a sample. The property, developer, records and prices are all fictional.</p>} /></>;
}
