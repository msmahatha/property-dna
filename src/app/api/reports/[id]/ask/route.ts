import { z } from "zod";
import { requireUser, viewer } from "@/lib/auth";
import { answerQuestion } from "@/lib/ai/assistant";
import { json, q, tx } from "@/lib/db";
import { rateLimit, track } from "@/lib/guard";
import { body, notFound, route, uuid } from "@/lib/http";
import { paidReport, reportHead } from "@/lib/services/reports";
export const maxDuration = 60;
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const user = await requireUser(), v = await viewer(), id = uuid.parse((await params).id);
  const { question } = await body(req, z.object({ question: z.string().trim().min(2).max(500) }));
  const report = await paidReport(v, id);
  if (!report) throw notFound();
  await rateLimit(`ask:${user.id}`, 60, 3600);
  const { sessionId } = await reportHead(v, id);
  const history = (await q<{ sender: string; body: string }>("select sender, body from chat_messages where session_id = $1 and channel = 'report' order by seq desc limit 6", [sessionId])).reverse();
  const reply = await answerQuestion(report.content, question, history);
  await tx(async (t) => {
    await t("insert into chat_messages (session_id, channel, sender, body) values ($1,'report','user',$2)", [sessionId, question]);
    await t("insert into chat_messages (session_id, channel, sender, body, meta) values ($1,'report','assistant',$2,$3::text::jsonb)", [sessionId, reply.answer, json({ sections: reply.sections, mode: reply.mode })]);
  });
  await track("question_asked", { sessionId });
  return Response.json(reply);
});
