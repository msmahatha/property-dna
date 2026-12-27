import { asCustomer, json, q, tx, type Viewer } from "../db";
import { demoByName, demoByKey, demoAnswers } from "../demo/fixtures";
import { isDemo } from "../env";
import { track } from "../guard";
import { AppError, notFound } from "../http";
import { extractHints, nextQuestion, parseAnswer, progress, QUESTIONS, SKIPPED, staleKeys, toPropertyInput, WELCOME, type Answers, type Option } from "../intake/flow";

export interface IntakeState {
  id: string; stage: "intake" | "confirming" | "submitted"; answers: Answers; messages: { id: string; sender: "assistant" | "user"; body: string; key?: string }[];
  next: { key: string; prompt: string; help?: string; kind: string; options: Option[]; optional: boolean; placeholder?: string; suggestion?: Option; initial?: unknown } | null;
  progress: { done: number; total: number; pct: number }; isDemo: boolean; sample: string | null; documents: { id: string; name: string; status: string; extraction: Record<string, string> | null }[];
}

export async function startSession(v: Viewer): Promise<string> {
  const id = await tx(async (t) => {
    const [s] = await t("insert into analysis_sessions (user_id, guest_token_hash, is_demo) values ($1, $2, $3) returning id", [v.userId, v.userId ? null : v.guestHash, isDemo()]);
    await t("insert into reports (session_id, is_demo) values ($1, $2)", [s.id, isDemo()]);
    await t("insert into chat_messages (session_id, sender, body) values ($1, 'assistant', $2)", [s.id, WELCOME]);
    return s.id as string;
  });
  await track("analysis_started", { sessionId: id });
  return id;
}

/** Ownership check. Row level security hides sessions that belong to someone else. */
export async function ownSession(v: Viewer, id: string) {
  const [s] = await asCustomer(v, (t) => t("select id, stage, demo_key, user_id from analysis_sessions where id = $1", [id]));
  if (!s) throw notFound();
  return s as { id: string; stage: IntakeState["stage"]; demo_key: string | null; user_id: string | null };
}

export async function loadAnswers(id: string): Promise<Answers> {
  const rows = await q("select question_key, value, display from property_answers where session_id = $1", [id]);
  return Object.fromEntries(rows.map((r) => [r.question_key, { value: r.value, display: r.display }]));
}

export async function intakeState(v: Viewer, id: string, edit?: string): Promise<IntakeState> {
  const s = await ownSession(v, id);
  const answers = await loadAnswers(id);
  const messages = await q("select id, sender, body, meta from chat_messages where session_id = $1 and channel = 'intake' order by seq", [id]);
  const docs = await q("select id, file_name, extraction, extraction_status from uploaded_documents where session_id = $1 and purpose = 'customer' order by created_at", [id]);
  const question = edit ? QUESTIONS.find((x) => x.key === edit) ?? null : nextQuestion(answers);
  const first = messages.find((m) => m.sender === "user" && m.meta.key === "project")?.body as string | undefined;
  const hints = first ? extractHints(first) : {};
  let suggestion: Option | undefined, initial: unknown;
  if (question) {
    const demo = demoByKey(s.demo_key), raw = demo?.raw[question.key];
    if (edit) initial = answers[edit]?.value === SKIPPED ? undefined : answers[edit];
    else if (demo && raw !== undefined && raw !== SKIPPED && question.kind !== "upload") {
      const p = parseAnswer(question, raw, answers);
      if (p.ok) suggestion = { value: typeof raw === "string" ? raw : json(raw), label: p.display };
    } else {
      const hint = ({ price: hints.price, type: hints.type, size: hints.size, bhk: hints.bhk, status: hints.status } as Record<string, string | undefined>)[question.key];
      const p = hint ? parseAnswer(question, hint, answers) : null;
      if (hint && p?.ok) suggestion = { value: hint, label: p.display };
      if (question.key === "location" && hints.location) initial = { value: hints.location };
    }
  }
  return {
    id, stage: s.stage, answers, isDemo: isDemo(), sample: s.demo_key,
    messages: messages.map((m) => ({ id: m.id, sender: m.sender, body: m.body, key: m.meta.key })),
    next: question && { key: question.key, prompt: question.prompt(answers), help: question.help?.(answers), kind: question.kind, options: question.options?.(answers) ?? [], optional: !!question.optional, placeholder: question.placeholder, suggestion, initial },
    progress: progress(answers),
    documents: docs.map((d) => ({ id: d.id, name: d.file_name, status: d.extraction_status, extraction: d.extraction })),
  };
}

export async function answer(v: Viewer, id: string, key: string, raw: unknown, origin: "typed" | "document" = "typed"): Promise<{ error?: string }> {
  const s = await ownSession(v, id);
  if (s.stage === "submitted") throw new AppError(409, "This property has already been submitted. Start a new analysis to change it.");
  const answers = await loadAnswers(id), question = QUESTIONS.find((x) => x.key === key);
  if (!question || (question.when && !question.when(answers))) throw new AppError(400, "That question doesn't apply here.");
  const p = parseAnswer(question, raw, answers);
  if (!p.ok) return { error: p.error };
  const isEdit = key in answers;
  const demo = key === "project" && isDemo() ? demoByName(String(p.value)) : null;
  if (demo) p.value = p.display = String(demo.raw.project);
  const next: Answers = { ...answers, [key]: { value: p.value, display: p.display } };
  const stale = staleKeys(next);
  // Two answers depend on another answer's value rather than its presence, so re-check them.
  if (key === "size" || key === "area_basis") stale.push(...["unit_factor", "carpet_area"].filter((k) => k in next));
  if (key === "price" && "price_basis" in next) stale.push("price_basis");
  if (key === "type" && next.status && !stale.includes("status")) {
    const st = QUESTIONS.find((x) => x.key === "status")!;
    if (!st.parse(next.status.value, next).ok) stale.push("status");
  }
  await tx(async (t) => {
    // Serialise writes for one conversation, so a double tap cannot store an answer twice.
    await t("select id from analysis_sessions where id = $1 for update", [id]);
    await t(`insert into property_answers (session_id, question_key, value, display, origin) values ($1,$2,$3::text::jsonb,$4,$5)
      on conflict (session_id, question_key) do update set value = excluded.value, display = excluded.display, origin = excluded.origin`, [id, key, json(p.value), p.display, origin]);
    if (stale.length) {
      await t("delete from property_answers where session_id = $1 and question_key = any(string_to_array($2, ','))", [id, stale.join(",")]);
      await t("delete from chat_messages where session_id = $1 and meta->>'key' = any(string_to_array($2, ','))", [id, stale.join(",")]);
    }
    const shown = key === "project" && !demo && typeof raw === "string" ? raw.trim() : p.display;
    const updated = isEdit ? await t("update chat_messages set body = $3 where session_id = $1 and sender = 'user' and channel = 'intake' and meta->>'key' = $2 returning id", [id, key, shown]) : [];
    if (!updated.length) {
      await t("insert into chat_messages (session_id, sender, body, meta) values ($1,'assistant',$2,$3::text::jsonb)", [id, question.prompt(answers), json({ key })]);
      await t("insert into chat_messages (session_id, sender, body, meta) values ($1,'user',$2,$3::text::jsonb)", [id, shown, json({ key })]);
    }
    for (const k of stale) delete next[k];
    if (key === "project") await t("update analysis_sessions set demo_key = $2 where id = $1", [id, demo?.key ?? null]);
    await t("update analysis_sessions set stage = $2, last_active_at = now() where id = $1", [id, nextQuestion(next) ? "intake" : "confirming"]);
  });
  return {};
}

/** Demo only: fills in every answer for a sample property. */
export async function fillSample(v: Viewer, id: string) {
  const s = await ownSession(v, id), demo = demoByKey(s.demo_key);
  if (!isDemo() || !demo) throw new AppError(400, "Sample answers are only available for demo properties.");
  const have = await loadAnswers(id), all = demoAnswers(demo);
  for (const k of Object.keys(all)) if (!(k in have)) {
    const r = await answer(v, id, k, demo.raw[k]);
    if (r.error) throw new AppError(500, r.error);
  }
}

/** Freezes the answers into a property record and queues research. Returns the report id. */
export async function submitSession(v: Viewer, id: string, confirmed: boolean): Promise<string> {
  const s = await ownSession(v, id);
  const [r] = await q("select id from reports where session_id = $1", [id]);
  if (s.stage === "submitted") return r.id;
  if (!confirmed) throw new AppError(400, "Confirm that this is the exact project and phase.");
  const input = toPropertyInput(await loadAnswers(id));
  if ("missing" in input) throw new AppError(400, `Answer this first: ${input.missing}.`);
  const { queueResearch } = await import("../research/runner");
  await tx(async (t) => {
    const [lock] = await t("select stage from analysis_sessions where id = $1 for update", [id]);
    if (lock.stage === "submitted") return;
    const [p] = await t(`insert into properties (session_id, input, project_name, state, city, locality, property_type, identity_confirmed_by_customer, is_demo)
      values ($1,$2::text::jsonb,$3,$4,$5,$6,$7,true,$8) returning id`, [id, json(input), input.projectName, input.location.state, input.location.city, input.location.locality, input.type, isDemo()]);
    const demo = demoByKey(s.demo_key);
    if (demo) await t("update properties set project_id = (select id from property_projects where name = $2 limit 1), identity_status = 'verified' where id = $1", [p.id, demo.raw.project]);
    await t("update analysis_sessions set stage = 'submitted', submitted_at = now(), last_active_at = now() where id = $1", [id]);
    await t("update reports set property_id = $2, status = 'submitted', submitted_at = now(), assumptions = $3::text::jsonb where id = $1", [r.id, p.id, json(demo?.assumptions ?? {})]);
    await queueResearch(t, r.id);
  });
  await track("details_submitted", { sessionId: id, props: { state: input.location.state, city: input.location.city, property_type: input.type } });
  return r.id;
}
