import { Table, Title } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
export default async function Page() {
  await requireAdmin(); const rows = await q("select a.*, p.email from audit_logs a left join profiles p on p.id = a.actor_id order by a.created_at desc limit 300");
  return <><Title note="The latest 300 entries. Entries can't be edited.">Audit log</Title><Table head={["When", "Who", "Action", "Record", "Detail"]} empty="Nothing yet.">{rows.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{formatDateTime(a.created_at)}</td><td className="break-all">{a.email ?? "System"}</td><td>{a.action.replace(/_/g, " ")}</td><td>{a.entity.replace(/_/g, " ")} {a.entity_id?.slice(0, 8)}</td><td className="max-w-sm break-words text-sm text-muted">{Object.entries(a.detail as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v)}`).join(", ")}</td></tr>)}</Table></>;
}
