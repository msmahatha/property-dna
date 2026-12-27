"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import type { Result } from "@/app/admin/actions";
import { cn } from "@/lib/utils";
/**
 * A form bound to a server action, with the result shown beside it.
 * Submits by hand because React clears a form after its action runs, which would lose an analyst's typing on an error.
 */
export function ActionForm({ action, children, className, hidden, clearOnSave }: { action: (p: Result, f: FormData) => Promise<Result>; children: React.ReactNode; className?: string; hidden?: Record<string, string>; clearOnSave?: boolean }) {
  const [s, run, busy] = useActionState(action, {}), form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (s.ok && clearOnSave) form.current?.reset(); }, [s, clearOnSave]);
  const submit = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter); startTransition(() => run(fd)); };
  return <form ref={form} onSubmit={submit} className={className}>{hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<fieldset disabled={busy} className="contents">{children}</fieldset>{(s.ok || s.error) && !busy && <p role={s.error ? "alert" : "status"} className={cn("col-span-full mt-2 w-full text-sm font-semibold", s.error ? "text-critical" : "text-good")}>{s.error ?? s.ok}</p>}</form>;
}
