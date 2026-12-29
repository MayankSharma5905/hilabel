import { dropInvented, inventedAdditives } from "@/lib/claims";
import { CONDITION_IDS, sortHealthIssues } from "@/lib/healthRules";
import { readJson, route } from "@/lib/http";
import { dropWrongNumbers, numbersMatch } from "@/lib/numbers";
import { EXTRACT_HEALTH, healthRequest, REACTION_REQUEST, assistantPrompt, neededShares, summaryRequest } from "@/lib/prompts";
import { realContent } from "@/lib/realContent";
import { AppError, converse, extractJson } from "@/lib/sarvam";
import { toTable } from "@/lib/labelTable";
import { ChatRequest, HealthExtract, type ChatResponse, type Turn } from "@/lib/schemas";

const SHAPE = {
  type: "object",
  properties: {
    // Restating the message first makes the model far more reliable at filling the lists.
    statement: { type: "string" },
    conditions: { type: "array", items: { type: "string", enum: CONDITION_IDS } },
    other: { type: "array", items: { type: "string" } },
    foods: {
      type: "array",
      items: {
        type: "object", required: ["name", "trouble", "words"], additionalProperties: false,
        properties: { name: { type: "string" }, trouble: { type: "string" }, words: { type: "array", items: { type: "string" } } },
      },
    },
    noIssue: { type: "boolean" },
    reactionNow: { type: "boolean" },
  },
  required: ["statement", "conditions", "other", "foods", "noIssue", "reactionNow"],
  additionalProperties: false,
};

export const POST = route(async (req) => {
  const body = await readJson(req, ChatRequest);
  let reactionNow = false;
  if (body.message) {
    // Two different models, combined: a missed allergy is worse than an extra chip, which the user can remove.
    const { message } = body;
    const settled = await Promise.allSettled(
      (["gemma4", "sarvam-105b-conversations"] as const).map((model) => extractJson(model, HealthExtract, SHAPE, EXTRACT_HEALTH, message)));
    const answers = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
    if (!answers.length) throw (settled[0] as PromiseRejectedResult).reason;
    Object.assign(body, sortHealthIssues(
      [...body.conditions, ...answers.flatMap((a) => a.conditions)],
      [...body.other, ...answers.flatMap((a) => a.other)],
      answers.flatMap((a) => a.foods), body.foods));
    // Any issue, or doubt from either model, means "no issue" was not said.
    const none = body.conditions.length + body.other.length + body.foods.length === 0;
    body.noIssue = none && (body.noIssue || answers.every((a) => a.noIssue));
    reactionNow = answers.some((a) => a.reactionNow);
  }
  if (!body.message) {
    const { conditions, other, foods } = body;
    const hasIssue = conditions.length + other.length + foods.length > 0;
    const request = healthRequest(body);
    const [warning, explanation] = await Promise.all([
      hasIssue ? converse(assistantPrompt({ ...body, message: request }, false), [{ role: "user", content: request }]) : "",
      explain({ ...body, conditions: [], other: [], foods: [] }, !hasIssue),
    ]);
    // Code sets the order, so what matters for this user's health always comes first.
    return Response.json({ reply: [warning, explanation].filter(Boolean).join("\n\n"), conditions, other, foods, noIssue: body.noIssue, reactionNow } satisfies ChatResponse);
  }
  const question = body.message + (reactionNow ? REACTION_REQUEST : "");
  // The app adds its own health question after our summary. The model needs the two as one turn.
  const history = body.history.slice(-12).reduce<Turn[]>((list, turn) => {
    const last = list.at(-1);
    if (last?.role === turn.role) last.content += `\n${turn.content}`;
    else list.push({ ...turn });
    return list;
  }, []);
  const system = assistantPrompt(body, reactionNow);
  const messages: Turn[] = [
    // Chat history must open with the user, and the app's history opens with our summary.
    ...(history[0]?.role === "assistant" ? [{ role: "user" as const, content: summaryRequest(body.label) }] : []),
    ...history,
    { role: "user", content: question },
  ];
  const reply = await converse(system, messages);
  return Response.json({ reply, conditions: body.conditions, other: body.other, foods: body.foods, noIssue: body.noIssue, reactionNow } satisfies ChatResponse);
});

/** Explains the packet itself. Its numbers and additives are checked, because a wrong amount or an invented preservative misleads. */
async function explain(body: ChatRequest, withResult: boolean): Promise<string> {
  const system = assistantPrompt(body, false);
  const question = summaryRequest(body.label, withResult);
  // Only the packet and the facts count as sources: the model has copied numbers out of its own instructions.
  const sources = `${body.label.text}\n${question}`;
  const { added } = realContent(body.label);
  // Not the whole packet: "store in a cool place to keep it fresh" does not mean that it has a preservative.
  const listed = `${toTable(body.label.text).ingredients.map((i) => i.value).join("\n")}\n${question}`;
  const reply = await converse(system, [{ role: "user", content: question }]);
  const numbersOk = numbersMatch(reply, neededShares(body.label), sources);
  const invented = inventedAdditives(reply, added, listed);
  if (numbersOk && !invented.length) return reply;
  const wrong = [
    !numbersOk && "Some numbers in that are missing, in words or wrong.",
    invented.length > 0 && `The packet does not have ${invented.join(" or ")}: leave that out and do not mention it at all.`,
  ].filter(Boolean).join(" ");
  const again = dropInvented(dropWrongNumbers(await converse(system, [
    { role: "user", content: question }, { role: "assistant", content: reply },
    { role: "user", content: `${wrong} Write the whole explanation again, copying every number in digits exactly from my first message.` },
  ]), sources), added, listed);
  if (!again) throw new AppError(502, "The explanation could not be checked. Please try again.");
  return again;
}
