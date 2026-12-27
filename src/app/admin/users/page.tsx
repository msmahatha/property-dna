import { ActionForm } from "@/components/admin/form";
import { In, Table, Title } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { eraseUser, setRole } from "../actions";
export default async function Page() {
  await requireAdmin();
  const users = await q("select p.id, p.email, p.full_name, p.created_at, p.deletion_requested_at, p.erased_at, (select array_agg(role) from user_roles r where r.user_id = p.id) as roles, (select count(*) from analysis_sessions s where s.user_id = p.id)::int as n from profiles p order by (p.deletion_requested_at is not null and p.erased_at is null) desc, p.created_at desc limit 300");
  return <><Title>Users</Title><Table head={["User", "Joined", "Analyses", "Staff roles", "Deletion"]} empty="No users.">{users.map((u) => <tr key={u.id}><td className="break-all font-semibold">{u.erased_at ? "Erased account" : u.email}{u.full_name && <span className="block font-normal text-muted">{u.full_name}</span>}</td><td className="whitespace-nowrap">{formatDate(u.created_at)}</td><td>{u.n}</td><td>{!u.erased_at && <div className="flex flex-wrap gap-2">{(["analyst", "administrator"] as const).map((r) => <ActionForm key={r} action={setRole} hidden={{ user_id: u.id, role: r }}><Button size="sm" variant="secondary">{u.roles?.includes(r) ? "Remove" : "Make"} {r}</Button></ActionForm>)}</div>}</td><td>{u.erased_at ? "Done" : u.deletion_requested_at ? <ActionForm action={eraseUser} hidden={{ user_id: u.id }} className="flex flex-wrap gap-2"><In name="confirm" placeholder="Type ERASE" aria-label="Type ERASE to confirm" className="w-32" /><Button size="sm" variant="danger">Erase account</Button></ActionForm> : "Not requested"}</td></tr>)}</Table></>;
}
