import Link from "next/link";
import { ActionForm } from "@/components/admin/form";
import { In, Title } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { isAdmin, requireStaff } from "@/lib/auth";
import { q } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
import { resolveSupport } from "../actions";
const KIND: Record<string, string> = { support: "Question", correction: "Correction", deletion: "Account deletion", callback: "Call back" };
export default async function Page() {
  const u = await requireStaff(), rows = await q("select * from support_requests order by (status = 'open') desc, created_at desc limit 200");
  return <><Title note="Call or email the person, then record what you did.">Support</Title><ul className="space-y-4">{rows.map((s) => <li key={s.id} className="panel p-5"><p className="text-sm text-muted">{KIND[s.kind]}, {formatDateTime(s.created_at)}, {s.phone ? <a className="link" href={`tel:+91${s.phone}`}>+91 {s.phone}</a> : s.email}{s.phone && s.email ? `, ${s.email}` : ""}</p><h2 className="mt-1 text-lg">{s.subject}</h2><p className="mt-1 max-w-[70ch] whitespace-pre-line">{s.message}</p>{s.status === "resolved" ? <p className="mt-3 font-semibold text-good">Resolved{s.resolution ? `: ${s.resolution}` : ""}</p> : s.kind === "correction" ? <p className="mt-3"><Link className="link" href={`/admin/reports/${s.report_id}`}>Open the report</Link>. It resolves when you publish a new version.</p> : s.kind === "deletion" ? <p className="mt-3">{isAdmin(u) ? <><Link className="link" href="/admin/users">Go to Users</Link> to erase the account.</> : "An administrator needs to handle this."}</p> : <ActionForm action={resolveSupport} hidden={{ request_id: s.id }} className="mt-3 flex flex-wrap gap-2"><In name="resolution" placeholder="What did you do?" aria-label="What did you do?" className="max-w-md" /><Button size="sm">Mark resolved</Button></ActionForm>}</li>)}</ul>{!rows.length && <p className="panel p-5 text-muted">No requests.</p>}</>;
}
