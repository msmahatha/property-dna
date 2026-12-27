import { ActionForm } from "@/components/admin/form";
import { In, Title } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { decideTestimonial } from "../actions";
export default async function Page() {
  await requireAdmin(); const rows = await q("select * from testimonials order by (status = 'pending') desc, created_at desc limit 100");
  return <><Title note="Only testimonials from people who bought a report, with permission to publish, can be approved. A savings claim shows only after you record the evidence for it.">Testimonials</Title><ul className="space-y-4">{rows.map((t) => <li key={t.id} className="panel p-5"><p className="text-lg">“{t.body}”</p><p className="mt-2 font-semibold">{t.display_name}, {t.city}. {t.property_category}. <span className="capitalize">{t.status}</span>.</p>{t.financial_benefit && <p className="mt-1">Claimed benefit: {t.financial_benefit}{t.benefit_evidence ? ` (evidence: ${t.benefit_evidence})` : " (no evidence recorded)"}</p>}<ActionForm action={decideTestimonial} hidden={{ testimonial_id: t.id }} className="mt-3 flex flex-wrap items-center gap-2">{t.financial_benefit && !t.benefit_evidence && <In name="benefit_evidence" placeholder="Evidence for the benefit" aria-label="Evidence for the benefit" className="w-64" />}{t.status !== "approved" && <Button size="sm" name="decision" value="approved">Approve</Button>}{t.status !== "rejected" && <Button size="sm" variant="secondary" name="decision" value="rejected">Reject</Button>}</ActionForm></li>)}</ul>{!rows.length && <p className="panel p-5 text-muted">No testimonials yet. Customers can share one from My reports after delivery.</p>}</>;
}
