import { ActionForm } from "@/components/admin/form";
import { Table, Title } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { toggleSource } from "../actions";
const HOW: Record<string, string> = { api: "API", manual: "Analyst lookup", licensed: "Needs a licence", upload: "Customer files", internal: "Built in" };
export default async function Page() {
  await requireAdmin(); const rows = await q("select * from research_sources order by name");
  return <><Title note="No outside source is connected automatically yet. Turning one off removes it from the analyst's list for new properties.">Research sources</Title><Table head={["Source", "Access", "Notes", ""]} empty="No sources.">{rows.map((s) => <tr key={s.id}><td className="font-semibold">{s.portal_url ? <a className="link" href={s.portal_url} target="_blank" rel="noopener noreferrer">{s.name}</a> : s.name}</td><td>{HOW[s.access_method]}</td><td className="max-w-md text-muted">{s.notes}</td><td>{s.access_method !== "internal" && <ActionForm action={toggleSource} hidden={{ source_id: s.id }}><Button size="sm" variant="secondary">{s.enabled ? "Turn off" : "Turn on"}</Button></ActionForm>}</td></tr>)}</Table></>;
}
